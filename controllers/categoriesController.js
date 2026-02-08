const pool = require('../config/database');

// Get all categories with subcategories
exports.getAllCategories = async (req, res) => {
  try {
    const categories = await pool.query(`
      SELECT c.*,
             json_agg(
               json_build_object(
                 'subcategory_id', s.subcategory_id,
                 'name', s.name,
                 'slug', s.slug,
                 'icon', s.icon,
                 'display_order', s.display_order
               ) ORDER BY s.display_order
             ) FILTER (WHERE s.subcategory_id IS NOT NULL) as subcategories,
             (SELECT COUNT(*) FROM products_epoxy p 
              LEFT JOIN subcategories_epoxy sub ON p.subcategory_id = sub.subcategory_id
              WHERE sub.category_id = c.category_id) as product_count
      FROM categories_epoxy c
      LEFT JOIN subcategories_epoxy s ON c.category_id = s.category_id AND s.is_active = true
      WHERE c.is_active = true
      GROUP BY c.category_id
      ORDER BY c.display_order
    `);

    res.json(categories.rows);
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Get single category by slug with subcategories
exports.getCategoryBySlug = async (req, res) => {
  const { slug } = req.params;

  try {
    const category = await pool.query(`
      SELECT * FROM categories_epoxy WHERE slug = $1 AND is_active = true
    `, [slug]);

    if (category.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }

    const subcategories = await pool.query(`
      SELECT s.*,
             (SELECT COUNT(*) FROM products_epoxy WHERE subcategory_id = s.subcategory_id) as product_count
      FROM subcategories_epoxy s
      WHERE s.category_id = $1 AND s.is_active = true
      ORDER BY s.display_order
    `, [category.rows[0].category_id]);

    res.json({
      ...category.rows[0],
      subcategories: subcategories.rows
    });
  } catch (error) {
    console.error('Get category error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Get subcategory by slug
exports.getSubcategoryBySlug = async (req, res) => {
  const { slug } = req.params;

  try {
    const subcategory = await pool.query(`
      SELECT s.*, c.name as category_name, c.slug as category_slug
      FROM subcategories_epoxy s
      LEFT JOIN categories_epoxy c ON s.category_id = c.category_id
      WHERE s.slug = $1 AND s.is_active = true
    `, [slug]);

    if (subcategory.rows.length === 0) {
      return res.status(404).json({ error: 'Subcategory not found' });
    }

    res.json(subcategory.rows[0]);
  } catch (error) {
    console.error('Get subcategory error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};
