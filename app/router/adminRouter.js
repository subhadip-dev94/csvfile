const express = require('express');
const router = express.Router();
const upload = require('../helper/productImage');
const AdminController = require('../controller/AdminController');

router.get('/products', AdminController.productsPage.bind(AdminController));
router.get('/products/new', AdminController.newProductPage.bind(AdminController));
router.post('/products', upload.array('images', 6), AdminController.createProduct.bind(AdminController));
router.get('/products/:id/edit', AdminController.editProductPage.bind(AdminController));
router.post('/products/:id', upload.array('images', 6), AdminController.updateProduct.bind(AdminController));
router.post('/products/:id/delete', AdminController.deleteProduct.bind(AdminController));
router.post('/products/:id/toggle', AdminController.toggleActive.bind(AdminController));

module.exports = router;
