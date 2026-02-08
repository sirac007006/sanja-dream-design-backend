const pool = require('../config/database');

// Get user's wishlist
exports.getWishlist = async (req, res) => {
  try {
    const wishlist = await pool.query(`
      SELECT w.*, p.name, p.slug, p.price, p.sale_price, p.stock_quantity,
             (SELECT image_url FROM product_images_epoxy WHERE product_id = p.product_id AND is_primary = true LIMIT 1) as image
      FROM wishlist_epoxy w
      JOIN products_epoxy p ON w.product_id = p.product_id
      WHERE w.user_id = $1
      ORDER BY w.created_at DESC
    `, [req.user.userId]);

    res.json(wishlist.rows);
  } catch (error) {
    console.error('Get wishlist error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Add to wishlist
exports.addToWishlist = async (req, res) => {
  const { productId } = req.body;

  try {
    // Check if product exists
    const product = await pool.query(
      'SELECT * FROM products_epoxy WHERE product_id = $1',
      [productId]
    );

    if (product.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Check if already in wishlist
    const existing = await pool.query(
      'SELECT * FROM wishlist_epoxy WHERE user_id = $1 AND product_id = $2',
      [req.user.userId, productId]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Product already in wishlist' });
    }

    // Add to wishlist
    const newItem = await pool.query(
      'INSERT INTO wishlist_epoxy (user_id, product_id) VALUES ($1, $2) RETURNING *',
      [req.user.userId, productId]
    );

    res.status(201).json(newItem.rows[0]);
  } catch (error) {
    console.error('Add to wishlist error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Remove from wishlist
exports.removeFromWishlist = async (req, res) => {
  const { wishlistId } = req.params;

  try {
    const result = await pool.query(
      'DELETE FROM wishlist_epoxy WHERE wishlist_id = $1 AND user_id = $2 RETURNING *',
      [wishlistId, req.user.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Wishlist item not found' });
    }

    res.json({ message: 'Removed from wishlist' });
  } catch (error) {
    console.error('Remove from wishlist error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Check if product is in wishlist
exports.checkWishlist = async (req, res) => {
  const { productId } = req.params;

  try {
    const result = await pool.query(
      'SELECT * FROM wishlist_epoxy WHERE user_id = $1 AND product_id = $2',
      [req.user.userId, productId]
    );

    res.json({ inWishlist: result.rows.length > 0 });
  } catch (error) {
    console.error('Check wishlist error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};
