const pool = require('../config/database');

// Get all products with filters
exports.getAllProducts = async (req, res) => {
  const { 
    category, 
    subcategory, 
    featured, 
    onSale, 
    newProducts,
    minPrice,
    maxPrice,
    search,
    sortBy = 'created_at',
    order = 'DESC',
    page = 1,
    limit = 12
  } = req.query;

  try {
    let query = `
      SELECT p.*, 
             s.name as subcategory_name, s.slug as subcategory_slug,
             c.name as category_name, c.slug as category_slug,
             (SELECT image_url FROM product_images_epoxy WHERE product_id = p.product_id AND is_primary = true LIMIT 1) as primary_image
      FROM products_epoxy p
      LEFT JOIN subcategories_epoxy s ON p.subcategory_id = s.subcategory_id
      LEFT JOIN categories_epoxy c ON s.category_id = c.category_id
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 1;

    if (category) {
      query += ` AND c.slug = $${paramCount}`;
      params.push(category);
      paramCount++;
    }

    if (subcategory) {
      query += ` AND s.slug = $${paramCount}`;
      params.push(subcategory);
      paramCount++;
    }

    if (featured === 'true') {
      query += ` AND p.is_featured = true`;
    }

    if (onSale === 'true') {
      query += ` AND p.is_on_sale = true`;
    }

    if (newProducts === 'true') {
      query += ` AND p.is_new = true`;
    }

    if (minPrice) {
      query += ` AND p.price >= $${paramCount}`;
      params.push(minPrice);
      paramCount++;
    }

    if (maxPrice) {
      query += ` AND p.price <= $${paramCount}`;
      params.push(maxPrice);
      paramCount++;
    }

    if (search) {
      query += ` AND (p.name ILIKE $${paramCount} OR p.description ILIKE $${paramCount})`;
      params.push(`%${search}%`);
      paramCount++;
    }

    // Add sorting
    const validSortFields = ['created_at', 'price', 'name', 'views_count', 'rating'];
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'created_at';
    const sortOrder = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    query += ` ORDER BY p.${sortField} ${sortOrder}`;

    // Add pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    params.push(limit, offset);

    const products = await pool.query(query, params);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) FROM products_epoxy p
      LEFT JOIN subcategories_epoxy s ON p.subcategory_id = s.subcategory_id
      LEFT JOIN categories_epoxy c ON s.category_id = c.category_id
      WHERE 1=1
    `;
    const countParams = params.slice(0, -2); // Remove limit and offset
    
    if (category) countQuery += ` AND c.slug = $1`;
    if (subcategory) countQuery += ` AND s.slug = $${countParams.length}`;
    if (featured === 'true') countQuery += ` AND p.is_featured = true`;
    if (onSale === 'true') countQuery += ` AND p.is_on_sale = true`;
    if (newProducts === 'true') countQuery += ` AND p.is_new = true`;
    if (minPrice) countQuery += ` AND p.price >= $${countParams.findIndex(p => p === minPrice) + 1}`;
    if (maxPrice) countQuery += ` AND p.price <= $${countParams.findIndex(p => p === maxPrice) + 1}`;
    if (search) countQuery += ` AND (p.name ILIKE $${countParams.length})`;

    const countResult = await pool.query(countQuery, countParams);
    const totalProducts = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalProducts / limit);

    res.json({
      products: products.rows,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalProducts,
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Get single product by slug
exports.getProductBySlug = async (req, res) => {
  const { slug } = req.params;

  try {
    // Increment view count
    await pool.query(
      'UPDATE products_epoxy SET views_count = views_count + 1 WHERE slug = $1',
      [slug]
    );

    const product = await pool.query(`
      SELECT p.*, 
             s.name as subcategory_name, s.slug as subcategory_slug,
             c.name as category_name, c.slug as category_slug
      FROM products_epoxy p
      LEFT JOIN subcategories_epoxy s ON p.subcategory_id = s.subcategory_id
      LEFT JOIN categories_epoxy c ON s.category_id = c.category_id
      WHERE p.slug = $1
    `, [slug]);

    if (product.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Get all images for this product
    const images = await pool.query(
      'SELECT * FROM product_images_epoxy WHERE product_id = $1 ORDER BY display_order',
      [product.rows[0].product_id]
    );

    res.json({
      ...product.rows[0],
      images: images.rows
    });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Get featured products
exports.getFeaturedProducts = async (req, res) => {
  try {
    const products = await pool.query(`
      SELECT p.*, 
             s.name as subcategory_name,
             c.name as category_name,
             (SELECT image_url FROM product_images_epoxy WHERE product_id = p.product_id AND is_primary = true LIMIT 1) as primary_image
      FROM products_epoxy p
      LEFT JOIN subcategories_epoxy s ON p.subcategory_id = s.subcategory_id
      LEFT JOIN categories_epoxy c ON s.category_id = c.category_id
      WHERE p.is_featured = true
      ORDER BY p.created_at DESC
      LIMIT 8
    `);

    res.json(products.rows);
  } catch (error) {
    console.error('Get featured products error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Admin: Create product
exports.createProduct = async (req, res) => {
  const {
    subcategoryId,
    name,
    slug,
    description,
    price,
    salePrice,
    stockQuantity,
    isFeatured,
    isNew,
    isOnSale
  } = req.body;

  try {
    const newProduct = await pool.query(
      `INSERT INTO products_epoxy (
        subcategory_id, name, slug, description, price, sale_price, 
        stock_quantity, is_featured, is_new, is_on_sale
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [subcategoryId, name, slug, description, price, salePrice, stockQuantity, isFeatured, isNew, isOnSale]
    );

    res.status(201).json(newProduct.rows[0]);
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Admin: Update product
exports.updateProduct = async (req, res) => {
  const { id } = req.params;
  const {
    subcategoryId,
    name,
    description,
    price,
    salePrice,
    stockQuantity,
    isFeatured,
    isNew,
    isOnSale
  } = req.body;

  try {
    const updatedProduct = await pool.query(
      `UPDATE products_epoxy SET
        subcategory_id = $1, name = $2, description = $3, price = $4, 
        sale_price = $5, stock_quantity = $6, is_featured = $7, is_new = $8, 
        is_on_sale = $9, updated_at = CURRENT_TIMESTAMP
      WHERE product_id = $10
      RETURNING *`,
      [subcategoryId, name, description, price, salePrice, stockQuantity, isFeatured, isNew, isOnSale, id]
    );

    if (updatedProduct.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json(updatedProduct.rows[0]);
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Admin: Delete product
exports.deleteProduct = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      'DELETE FROM products_epoxy WHERE product_id = $1 RETURNING *',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};
