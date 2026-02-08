const pool = require('../config/database');

// Get user's cart
exports.getCart = async (req, res) => {
  try {
    const cart = await pool.query(`
      SELECT c.*, p.name, p.slug, p.price, p.sale_price, p.stock_quantity,
             (SELECT image_url FROM product_images_epoxy WHERE product_id = p.product_id AND is_primary = true LIMIT 1) as image
      FROM cart_items_epoxy c
      JOIN products_epoxy p ON c.product_id = p.product_id
      WHERE c.user_id = $1
      ORDER BY c.created_at DESC
    `, [req.user.userId]);

    // Calculate totals
    const subtotal = cart.rows.reduce((sum, item) => {
      const price = item.sale_price || item.price;
      return sum + (price * item.quantity);
    }, 0);

    res.json({
      items: cart.rows,
      subtotal: subtotal.toFixed(2),
      itemCount: cart.rows.reduce((sum, item) => sum + item.quantity, 0)
    });
  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Add item to cart
exports.addToCart = async (req, res) => {
  const { productId, quantity = 1 } = req.body;

  try {
    // Check if product exists and has stock
    const product = await pool.query(
      'SELECT * FROM products_epoxy WHERE product_id = $1',
      [productId]
    );

    if (product.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    if (product.rows[0].stock_quantity < quantity) {
      return res.status(400).json({ error: 'Insufficient stock' });
    }

    // Check if item already in cart
    const existingItem = await pool.query(
      'SELECT * FROM cart_items_epoxy WHERE user_id = $1 AND product_id = $2',
      [req.user.userId, productId]
    );

    if (existingItem.rows.length > 0) {
      // Update quantity
      const newQuantity = existingItem.rows[0].quantity + quantity;
      
      if (product.rows[0].stock_quantity < newQuantity) {
        return res.status(400).json({ error: 'Insufficient stock' });
      }

      const updated = await pool.query(
        `UPDATE cart_items_epoxy SET quantity = $1, updated_at = CURRENT_TIMESTAMP 
         WHERE user_id = $2 AND product_id = $3 RETURNING *`,
        [newQuantity, req.user.userId, productId]
      );

      return res.json(updated.rows[0]);
    }

    // Add new item
    const newItem = await pool.query(
      `INSERT INTO cart_items_epoxy (user_id, product_id, quantity)
       VALUES ($1, $2, $3) RETURNING *`,
      [req.user.userId, productId, quantity]
    );

    res.status(201).json(newItem.rows[0]);
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Update cart item quantity
exports.updateCartItem = async (req, res) => {
  const { cartId } = req.params;
  const { quantity } = req.body;

  try {
    // Get cart item with product info
    const cartItem = await pool.query(`
      SELECT c.*, p.stock_quantity 
      FROM cart_items_epoxy c
      JOIN products_epoxy p ON c.product_id = p.product_id
      WHERE c.cart_id = $1 AND c.user_id = $2
    `, [cartId, req.user.userId]);

    if (cartItem.rows.length === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    if (quantity > cartItem.rows[0].stock_quantity) {
      return res.status(400).json({ error: 'Insufficient stock' });
    }

    if (quantity <= 0) {
      return res.status(400).json({ error: 'Quantity must be greater than 0' });
    }

    const updated = await pool.query(
      `UPDATE cart_items_epoxy SET quantity = $1, updated_at = CURRENT_TIMESTAMP 
       WHERE cart_id = $2 AND user_id = $3 RETURNING *`,
      [quantity, cartId, req.user.userId]
    );

    res.json(updated.rows[0]);
  } catch (error) {
    console.error('Update cart item error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Remove item from cart
exports.removeFromCart = async (req, res) => {
  const { cartId } = req.params;

  try {
    const result = await pool.query(
      'DELETE FROM cart_items_epoxy WHERE cart_id = $1 AND user_id = $2 RETURNING *',
      [cartId, req.user.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    res.json({ message: 'Item removed from cart' });
  } catch (error) {
    console.error('Remove from cart error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Clear cart
exports.clearCart = async (req, res) => {
  try {
    await pool.query('DELETE FROM cart_items_epoxy WHERE user_id = $1', [req.user.userId]);
    res.json({ message: 'Cart cleared successfully' });
  } catch (error) {
    console.error('Clear cart error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};