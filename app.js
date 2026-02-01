require('dotenv').config();
const express = require('express');
const ejs = require('ejs');
const dbCon = require('./app/config/dbCon');
const cors = require('cors');
const path = require('path');

const app = express();
dbCon();

app.use(cors());

// setup ejs as the template engine
app.set("view engine", "ejs");

app.set('views', path.join(__dirname, 'views'));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// static folders
app.use(express.static('public'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const HomeRouter = require('./app/router/homeRouter');

app.use('/', HomeRouter);

const ApiRouter = require('./app/router/apiRouter');
app.use('/api', ApiRouter);

const AdminRouter = require('./app/router/adminRouter');

app.use('/admin', AdminRouter);
app.get('/admin', (req, res) => res.redirect('/admin/products/'));

// Multer error handler - returns clearer JSON messages for upload errors
app.use((err, req, res, next) => {
  if (err && err.name === 'MulterError') {
    // Unexpected field -> client used wrong form field name
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ message: 'Unexpected file field. Check the form field name used for file uploads (e.g. "images" or "csv").' });
    }
    return res.status(400).json({ message: err.message });
  }
  next(err);
});

const PORT = process.env.PORT || 9999;
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});