const express = require('express');
const router = express.Router();
const wishlistController = require('../controllers/wishlistController');
const { authMiddleware } = require('../middleware/auth');

// All wishlist routes require authentication
router.get('/', authMiddleware, wishlistController.getWishlist);
router.post('/add', authMiddleware, wishlistController.addToWishlist);
router.delete('/:wishlistId', authMiddleware, wishlistController.removeFromWishlist);
router.get('/check/:productId', authMiddleware, wishlistController.checkWishlist);

module.exports = router;
