const pool = require('../config/database');

// Generate unique order number
function generateOrderNumber() {
  const timestamp = Date.now().toString();
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `SD${timestamp.slice(-8)}${random}`;
}

// Create new order
exports.createOrder = async (req, res) => {
  const {
    shippingFirstName,
    shippingLastName,
    shippingAddress,
    shippingCity,
    shippingPostalCode,
    shippingPhone,
    shippingEmail,
    notes,
    paymentMethod = 'cash_on_delivery',
    usePoints = 0
  } = req.body;

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Get cart items
    const cartItems = await client.query(`
      SELECT c.*, p.name, p.price, p.sale_price, p.stock_quantity
      FROM cart_items_epoxy c
      JOIN products_epoxy p ON c.product_id = p.product_id
      WHERE c.user_id = $1
    `, [req.user.userId]);

    if (cartItems.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Cart is empty' });
    }

    // Check stock availability
    for (const item of cartItems.rows) {
      if (item.stock_quantity < item.quantity) {
        await client.query('ROLLBACK');
        return res.status(400).json({ 
          error: `Insufficient stock for ${item.name}` 
        });
      }
    }

    // Calculate total
    const subtotal = cartItems.rows.reduce((sum, item) => {
      const price = item.sale_price || item.price;
      return sum + (price * item.quantity);
    }, 0);

    // Get user's loyalty points
    const userPoints = await client.query(
      'SELECT loyalty_points FROM users_epoxy WHERE user_id = $1',
      [req.user.userId]
    );

    const availablePoints = userPoints.rows[0].loyalty_points;
    
    // FIXED: Max 30% discount in POINTS (not euros)
    // subtotal * 0.3 = max discount in EUR
    // * 100 = convert to points (1 EUR = 100 points)
    const maxPointsAllowed = Math.floor(subtotal * 0.3 * 100);
    const pointsToUse = Math.min(usePoints, availablePoints, maxPointsAllowed);
    const pointsDiscount = pointsToUse * 0.01; // 1 poen = 0.01 EUR

    const totalAmount = subtotal - pointsDiscount;
    
    // FIXED: 10% back in points from SUBTOTAL (not total)
    // subtotal * 0.10 = 10% cashback in EUR
    // * 100 = convert to points
    const pointsEarned = Math.floor(subtotal * 0.10 * 100);

    // Create order
    const orderNumber = generateOrderNumber();
    const newOrder = await client.query(`
      INSERT INTO orders_epoxy (
        user_id, order_number, status, total_amount, discount_amount,
        points_used, points_earned,
        shipping_first_name, shipping_last_name, shipping_address,
        shipping_city, shipping_postal_code, shipping_phone, shipping_email,
        notes, payment_method
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING *
    `, [
      req.user.userId, orderNumber, 'pending', totalAmount, pointsDiscount,
      pointsToUse, pointsEarned,
      shippingFirstName, shippingLastName, shippingAddress,
      shippingCity, shippingPostalCode, shippingPhone, shippingEmail,
      notes, paymentMethod
    ]);

    const orderId = newOrder.rows[0].order_id;

    // Add order items
    for (const item of cartItems.rows) {
      const price = item.sale_price || item.price;
      await client.query(`
        INSERT INTO order_items_epoxy (order_id, product_id, product_name, quantity, price)
        VALUES ($1, $2, $3, $4, $5)
      `, [orderId, item.product_id, item.name, item.quantity, price]);

      // Update stock
      await client.query(
        'UPDATE products_epoxy SET stock_quantity = stock_quantity - $1 WHERE product_id = $2',
        [item.quantity, item.product_id]
      );
    }

    // Update loyalty points - SUBTRACT used points FIRST
    if (pointsToUse > 0) {
      await client.query(
        'UPDATE users_epoxy SET loyalty_points = loyalty_points - $1 WHERE user_id = $2',
        [pointsToUse, req.user.userId]
      );

      // FIXED: Include BOTH points_earned and points_spent columns
      await client.query(`
        INSERT INTO loyalty_points_epoxy (user_id, points_earned, points_spent, reason, order_id)
        VALUES ($1, $2, $3, $4, $5)
      `, [req.user.userId, 0, pointsToUse, 'Iskorišćeni poeni na porudžbinu', orderId]);
    }

    // Add earned points
    await client.query(
      'UPDATE users_epoxy SET loyalty_points = loyalty_points + $1 WHERE user_id = $2',
      [pointsEarned, req.user.userId]
    );

    // FIXED: Include BOTH points_earned and points_spent columns
    await client.query(`
      INSERT INTO loyalty_points_epoxy (user_id, points_earned, points_spent, reason, order_id)
      VALUES ($1, $2, $3, $4, $5)
    `, [req.user.userId, pointsEarned, 0, 'Porudžbina', orderId]);

    // Add initial tracking entry
    await client.query(`
      INSERT INTO order_tracking_epoxy (order_id, status, description)
      VALUES ($1, $2, $3)
    `, [orderId, 'pending', 'Porudžbina je kreirana i čeka potvrdu']);

    // Clear cart
    await client.query('DELETE FROM cart_items_epoxy WHERE user_id = $1', [req.user.userId]);

    await client.query('COMMIT');

    // Emit socket event for real-time tracking (will be handled in server.js)
    if (req.io) {
      req.io.to(`user_${req.user.userId}`).emit('orderCreated', {
        orderId,
        orderNumber,
        status: 'pending'
      });
    }

    res.status(201).json({
      message: 'Order created successfully',
      order: newOrder.rows[0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create order error:', error);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
};

// Get user's orders - UPDATED with primary_image
exports.getUserOrders = async (req, res) => {
  try {
    const orders = await pool.query(`
      SELECT o.*,
             json_agg(
               json_build_object(
                 'order_item_id', oi.order_item_id,
                 'product_id', oi.product_id,
                 'product_name', oi.product_name,
                 'quantity', oi.quantity,
                 'price', oi.price,
                 'image', (SELECT image_url FROM product_images_epoxy WHERE product_id = oi.product_id AND is_primary = true LIMIT 1)
               )
             ) as items
      FROM orders_epoxy o
      LEFT JOIN order_items_epoxy oi ON o.order_id = oi.order_id
      WHERE o.user_id = $1
      GROUP BY o.order_id
      ORDER BY o.created_at DESC
    `, [req.user.userId]);

    res.json(orders.rows);
  } catch (error) {
    console.error('Get user orders error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Get single order with tracking - UPDATED with primary_image
exports.getOrderById = async (req, res) => {
  const { orderId } = req.params;

  try {
    const order = await pool.query(`
      SELECT o.*
      FROM orders_epoxy o
      WHERE o.order_id = $1 AND o.user_id = $2
    `, [orderId, req.user.userId]);

    if (order.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Get order items with images
    const items = await pool.query(`
      SELECT oi.*,
             (SELECT image_url FROM product_images_epoxy WHERE product_id = oi.product_id AND is_primary = true LIMIT 1) as image
      FROM order_items_epoxy oi
      WHERE oi.order_id = $1
    `, [orderId]);

    // Get tracking history
    const tracking = await pool.query(`
      SELECT * FROM order_tracking_epoxy 
      WHERE order_id = $1 
      ORDER BY created_at DESC
    `, [orderId]);

    res.json({
      ...order.rows[0],
      items: items.rows,
      tracking: tracking.rows
    });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Get order tracking by order number (public)
exports.trackOrder = async (req, res) => {
  const { orderNumber } = req.params;

  try {
    const order = await pool.query(`
      SELECT order_id, order_number, status, created_at, tracking_number
      FROM orders_epoxy
      WHERE order_number = $1
    `, [orderNumber]);

    if (order.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const tracking = await pool.query(`
      SELECT * FROM order_tracking_epoxy 
      WHERE order_id = $1 
      ORDER BY created_at ASC
    `, [order.rows[0].order_id]);

    res.json({
      order: order.rows[0],
      tracking: tracking.rows
    });
  } catch (error) {
    console.error('Track order error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Admin: Get all orders
exports.getAllOrders = async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;

  try {
    let query = `
      SELECT o.*, u.email, u.first_name, u.last_name,
             (SELECT COUNT(*) FROM order_items_epoxy WHERE order_id = o.order_id) as items_count
      FROM orders_epoxy o
      LEFT JOIN users_epoxy u ON o.user_id = u.user_id
      WHERE 1=1
    `;

    const params = [];
    if (status) {
      query += ` AND o.status = $1`;
      params.push(status);
    }

    query += ` ORDER BY o.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    const offset = (page - 1) * limit;
    params.push(limit, offset);

    const orders = await pool.query(query, params);

    res.json(orders.rows);
  } catch (error) {
    console.error('Get all orders error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Admin: Update order status with tracking
exports.updateOrderStatus = async (req, res) => {
  const { orderId } = req.params;
  const { status, location, description, trackingNumber } = req.body;

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Update order status
    const updateQuery = trackingNumber 
      ? 'UPDATE orders_epoxy SET status = $1, tracking_number = $2, updated_at = CURRENT_TIMESTAMP WHERE order_id = $3 RETURNING *'
      : 'UPDATE orders_epoxy SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE order_id = $2 RETURNING *';
    
    const params = trackingNumber ? [status, trackingNumber, orderId] : [status, orderId];
    const updatedOrder = await client.query(updateQuery, params);

    if (updatedOrder.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found' });
    }

    // Add tracking entry
    await client.query(`
      INSERT INTO order_tracking_epoxy (order_id, status, location, description)
      VALUES ($1, $2, $3, $4)
    `, [orderId, status, location, description]);

    await client.query('COMMIT');

    // Emit socket event for real-time updates
    if (req.io) {
      const order = updatedOrder.rows[0];
      req.io.to(`user_${order.user_id}`).emit('orderStatusUpdated', {
        orderId,
        status,
        location,
        description,
        timestamp: new Date()
      });
    }

    res.json(updatedOrder.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update order status error:', error);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
};

// Admin: Cancel order
exports.cancelOrder = async (req, res) => {
  const { orderId } = req.params;
  const { reason } = req.body;

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Get order details
    const order = await client.query(
      'SELECT * FROM orders_epoxy WHERE order_id = $1',
      [orderId]
    );

    if (order.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found' });
    }

    // Get order items
    const items = await client.query(
      'SELECT * FROM order_items_epoxy WHERE order_id = $1',
      [orderId]
    );

    // Restore stock
    for (const item of items.rows) {
      await client.query(
        'UPDATE products_epoxy SET stock_quantity = stock_quantity + $1 WHERE product_id = $2',
        [item.quantity, item.product_id]
      );
    }

    // Restore points
    if (order.rows[0].points_used > 0) {
      await client.query(
        'UPDATE users_epoxy SET loyalty_points = loyalty_points + $1 WHERE user_id = $2',
        [order.rows[0].points_used, order.rows[0].user_id]
      );
    }

    if (order.rows[0].points_earned > 0) {
      await client.query(
        'UPDATE users_epoxy SET loyalty_points = loyalty_points - $1 WHERE user_id = $2',
        [order.rows[0].points_earned, order.rows[0].user_id]
      );
    }

    // Update order status
    await client.query(
      'UPDATE orders_epoxy SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE order_id = $2',
      ['cancelled', orderId]
    );

    // Add tracking entry
    await client.query(`
      INSERT INTO order_tracking_epoxy (order_id, status, description)
      VALUES ($1, $2, $3)
    `, [orderId, 'cancelled', reason || 'Porudžbina je otkazana']);

    await client.query('COMMIT');

    // Emit socket event
    if (req.io) {
      req.io.to(`user_${order.rows[0].user_id}`).emit('orderCancelled', {
        orderId,
        reason
      });
    }

    res.json({ message: 'Order cancelled successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Cancel order error:', error);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
};