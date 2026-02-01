const Product = require('../model/product');

class HomeController {
  // redirect root to /products
  async homePage(req, res) {
    try {
      return res.redirect('/products');
    } catch (error) {
      console.error(error);
      res.status(500).send('Server error');
    }
  }

  // GET /products (HTML list with filters)
  async productsList(req, res) {
    try {
      const {
        search,
        q,
        minPrice,
        maxPrice,
        sizes,
        size,
        colors,
        color,
        category,
        inStock,
        sort,
        page
      } = req.query;

      const filter = { isActive: true };

      const term = search || q;
      if (term) {
        const re = new RegExp(term, 'i');
        filter.$or = [{ name: re }, { description: re }];
      }

      if (minPrice || maxPrice) {
        filter.price = {};
        if (minPrice) filter.price.$gte = Number(minPrice);
        if (maxPrice) filter.price.$lte = Number(maxPrice);
      }

      // sizes (OR)
      let sizeValues = [];
      if (sizes) {
        sizeValues = Array.isArray(sizes)
          ? sizes
          : String(sizes).split(',').map(s => s.trim()).filter(Boolean);
      } else if (size) {
        sizeValues = Array.isArray(size)
          ? size
          : String(size).split(',').map(s => s.trim()).filter(Boolean);
      }
      if (sizeValues.length) {
        filter.size = { $in: sizeValues };
      }

      // colors (OR)
      let colorValues = [];
      if (colors) {
        colorValues = Array.isArray(colors)
          ? colors
          : String(colors).split(',').map(c => c.trim()).filter(Boolean);
      } else if (color) {
        colorValues = Array.isArray(color)
          ? color
          : String(color).split(',').map(c => c.trim()).filter(Boolean);
      }
      if (colorValues.length) {
        filter.colors = { $in: colorValues };
      }

      if (category) {
        filter.category = category;
      }

      if (typeof inStock !== 'undefined') {
        if (inStock === 'true' || inStock === '1') {
          filter.inStock = true;
        } else if (inStock === 'false' || inStock === '0') {
          filter.inStock = false;
        }
      }

      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = 12; // fixed for frontend
      const skip = (pageNum - 1) * limitNum;

      let sortOption = { createdAt: -1 };
      if (sort) {
        const [field, dir] = String(sort).split(':');
        if (field) {
          const direction = dir === 'asc' ? 1 : -1;
          sortOption = { [field]: direction };
        }
      }

      const [totalCount, products] = await Promise.all([
        Product.countDocuments(filter),
        Product.find(filter).sort(sortOption).skip(skip).limit(limitNum).lean()
      ]);

      const totalPages = Math.ceil(totalCount / limitNum) || 1;

      res.render('frontend/products', {
        products,
        filters: req.query || {},
        pagination: {
          page: pageNum,
          totalPages,
          totalCount,
          limit: limitNum
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).send('Server error');
    }
  }

  // GET /products/:id
  async productDetail(req, res) {
    try {
      const p = await Product.findById(req.params.id).lean();
      if (!p) return res.status(404).send('Product not found');
      res.render('frontend/product-detail', { product: p });
    } catch (error) {
      console.error(error);
      res.status(500).send('Server error');
    }
  }
}

module.exports = new HomeController();
