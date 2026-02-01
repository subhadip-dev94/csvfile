const express = require('express');
const router = express.Router();
const upload = require('../helper/productImage');
const ApiController = require('../controller/ApiController');
const csvUpload = require("../helper/csvUpload");
const CsvController = require("../controller/CsvController");


router.post('/products', upload.array('images', 6), ApiController.create.bind(ApiController));
router.get('/products', ApiController.list.bind(ApiController));
router.get('/products/:id', ApiController.getById.bind(ApiController));
router.put('/products/:id', upload.array('images', 6), ApiController.update.bind(ApiController));
router.delete('/products/:id', ApiController.delete.bind(ApiController));
router.post(
  '/upload-csv',
  csvUpload.any(),
  (req, res, next) => {
    const csvFile = (req.files || []).find(f => f && f.originalname && f.originalname.toLowerCase().endsWith('.csv'));
    if (!csvFile) return res.status(400).json({ message: 'CSV file is required' });
    req.file = csvFile;
    next();
  },
  CsvController.uploadProductCSV
);
router.get('/products/search', ApiController.search.bind(ApiController));
router.get(
  '/products/category/:categoryName',
  ApiController.getByCategory.bind(ApiController)
);


module.exports = router;
