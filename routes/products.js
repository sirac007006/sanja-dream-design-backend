const express = require('express');
const router = express.Router();
const productsController = require('../controllers/productsController');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

// Public routes
router.get('/', productsController.getAllProducts);
router.get('/featured', productsController.getFeaturedProducts);
router.get('/:slug', productsController.getProductBySlug);

// Admin routes
router.post('/', authMiddleware, adminMiddleware, productsController.createProduct);
router.put('/:id', authMiddleware, adminMiddleware, productsController.updateProduct);
router.delete('/:id', authMiddleware, adminMiddleware, productsController.deleteProduct);

module.exports = router;
