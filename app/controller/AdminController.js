const Product = require('../model/product');
const cloudinary = require('../helper/cloudinary');
const streamifier = require('streamifier');

class AdminController {
    async productsPage(req, res) {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = 10; // items per page in admin
      const skip = (page - 1) * limit;

      const [totalCount, products] = await Promise.all([
        Product.countDocuments({}), // all products
        Product.find()
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean()
      ]);

      const totalPages = Math.ceil(totalCount / limit) || 1;

      res.render('admin/products', {
        products,
        pagination: {
          page,
          totalPages,
          totalCount,
          limit
        }
      });
    } catch (err) {
      console.error(err);
      res.redirect('/admin');
    }
  }

  async newProductPage(req, res) {
    res.render('admin/product-form', { product: null });
  }

  // helper: upload buffer to cloudinary, returns { url, public_id }
  async uploadBufferToCloud(buffer, filename) {
    return new Promise((resolve, reject) => {
      const upload_stream = cloudinary.uploader.upload_stream(
        {
          folder: process.env.CLOUDINARY_FOLDER || 'ecommerce',
          use_filename: true,
          unique_filename: true
        },
        (error, result) => {
          if (error) return reject(error);
          resolve({ url: result.secure_url, public_id: result.public_id });
        }
      );
      streamifier.createReadStream(buffer).pipe(upload_stream);
    });
  }

  // POST /admin/products
  async createProduct(req, res) {
    try {
      const { name, description, category, price, stock } = req.body;

      // sizes: checkboxes named size or sizes
      let sizes = [];
      if (req.body.size) {
        sizes = Array.isArray(req.body.size)
          ? req.body.size
          : String(req.body.size).split(',').map(s => s.trim()).filter(Boolean);
      } else if (req.body.sizes) {
        sizes = Array.isArray(req.body.sizes)
          ? req.body.sizes
          : String(req.body.sizes).split(',').map(s => s.trim()).filter(Boolean);
      }

      // colors: checkboxes named colors
      let colors = [];
      if (req.body.colors) {
        colors = Array.isArray(req.body.colors)
          ? req.body.colors
          : String(req.body.colors).split(',').map(c => c.trim()).filter(Boolean);
      }

      const images = [];
      if (req.files && req.files.length) {
        for (const f of req.files) {
          const uploaded = await this.uploadBufferToCloud(f.buffer, f.originalname);
          images.push({ url: uploaded.url, public_id: uploaded.public_id, provider: 'cloudinary' });
        }
      }

      const product = new Product({
        name,
        description,
        category,
        size: sizes,
        colors,
        price: Number(price || 0),
        stock: Number(stock || 0),
        images
      });

      await product.save();
      res.redirect('/admin/products');
    } catch (err) {
      console.error(err);
      res.redirect('/admin/products');
    }
  }

  async editProductPage(req, res) {
    try {
      const product = await Product.findById(req.params.id).lean();
      if (!product) return res.redirect('/admin/products');
      res.render('admin/product-form', { product });
    } catch (err) {
      console.error(err);
      res.redirect('/admin/products');
    }
  }

    // POST /admin/products/:id
  async updateProduct(req, res) {
    try {
      const { name, description, category, price, stock } = req.body;

      // sizes
      let sizes = [];
      if (req.body.size) {
        sizes = Array.isArray(req.body.size)
          ? req.body.size
          : String(req.body.size).split(',').map(s => s.trim()).filter(Boolean);
      } else if (req.body.sizes) {
        sizes = Array.isArray(req.body.sizes)
          ? req.body.sizes
          : String(req.body.sizes).split(',').map(s => s.trim()).filter(Boolean);
      }

      // colors
      let colors = [];
      if (req.body.colors) {
        colors = Array.isArray(req.body.colors)
          ? req.body.colors
          : String(req.body.colors).split(',').map(c => c.trim()).filter(Boolean);
      }

      const p = await Product.findById(req.params.id);
      if (!p) return res.redirect('/admin/products');

      // --- DELETE SELECTED IMAGES ---
      let deleteImages = req.body.deleteImages || [];
      if (deleteImages && !Array.isArray(deleteImages)) {
        deleteImages = [deleteImages]; // when only one checkbox checked
      }

      if (deleteImages.length && p.images && p.images.length) {
        const toDeleteSet = new Set(deleteImages);
        const remaining = [];

        for (const img of p.images) {
          const key = (img && img.public_id) ? img.public_id : (img && img.url ? img.url : '');
          if (key && toDeleteSet.has(key)) {
            // delete from Cloudinary if needed
            try {
              if (img.provider === 'cloudinary' && img.public_id) {
                await cloudinary.uploader.destroy(img.public_id);
              }
            } catch (e) {
              console.warn('cloud delete error', e);
            }
          } else {
            remaining.push(img);
          }
        }

        p.images = remaining;
      }

      // --- UPLOAD ANY NEW IMAGES ---
      if (req.files && req.files.length) {
        for (const f of req.files) {
          const uploaded = await this.uploadBufferToCloud(f.buffer, f.originalname);
          p.images.push({
            url: uploaded.url,
            public_id: uploaded.public_id,
            provider: 'cloudinary'
          });
        }
      }

      // update basic fields
      p.name = name;
      p.description = description;
      p.category = category;
      p.size = sizes;
      p.colors = colors;
      p.price = Number(price || 0);
      p.stock = Number(stock || 0);

      await p.save();
      res.redirect('/admin/products');
    } catch (err) {
      console.error(err);
      res.redirect('/admin/products');
    }
  }


  async deleteProduct(req, res) {
    try {
      const p = await Product.findById(req.params.id);
      if (!p) return res.redirect('/admin/products');

      // delete from cloudinary
      for (const img of p.images || []) {
        try {
          if (img.provider === 'cloudinary' && img.public_id) {
            await cloudinary.uploader.destroy(img.public_id);
          }
        } catch (e) {
          console.warn('cloud delete error', e);
        }
      }

      await Product.deleteOne({ _id: p._id });
      res.redirect('/admin/products');
    } catch (err) {
      console.error(err);
      res.redirect('/admin/products');
    }
  }

  async toggleActive(req, res) {
    try {
      const p = await Product.findById(req.params.id);
      if (!p) return res.redirect('/admin/products');
      p.isActive = !p.isActive;
      await p.save();
      res.redirect('/admin/products');
    } catch (err) {
      console.error(err);
      res.redirect('/admin/products');
    }
  }
}

module.exports = new AdminController();
