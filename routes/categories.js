const express = require('express');
const router = express.Router();
const categoriesController = require('../controllers/categoriesController');

// All routes are public
router.get('/', categoriesController.getAllCategories);
router.get('/:slug', categoriesController.getCategoryBySlug);
router.get('/subcategory/:slug', categoriesController.getSubcategoryBySlug);

module.exports = router;
