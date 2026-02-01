const express = require('express');
const HomeController = require('../controller/HomeController');
const router = express.Router();

// root redirect to product listing (optional)
router.get('/', HomeController.homePage);

// products list & filters
router.get('/products', HomeController.productsList);

// product detail
router.get('/products/:id', HomeController.productDetail);

module.exports = router;
