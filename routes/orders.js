const express = require('express');
const router = express.Router();
const ordersController = require('../controllers/ordersController');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

// Customer routes
router.post('/', authMiddleware, ordersController.createOrder);
router.get('/my-orders', authMiddleware, ordersController.getUserOrders);
router.get('/:orderId', authMiddleware, ordersController.getOrderById);

// Public tracking
router.get('/track/:orderNumber', ordersController.trackOrder);

// Admin routes
router.get('/admin/all', authMiddleware, adminMiddleware, ordersController.getAllOrders);
router.put('/admin/:orderId/status', authMiddleware, adminMiddleware, ordersController.updateOrderStatus);
router.post('/admin/:orderId/cancel', authMiddleware, adminMiddleware, ordersController.cancelOrder);

module.exports = router;
