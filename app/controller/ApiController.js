const Product = require('../model/product');
const cloudinary = require('../helper/cloudinary');
const streamifier = require('streamifier');

class ApiController {
  // POST /api/products
  async create(req, res) {
    try {
      const { name, description, category, price, stock } = req.body;

      // basic validation
      const errors = {};
      if (!name) errors.name = 'Name is required';
      if (price === undefined || price === null || price === '') {
        errors.price = 'Price is required';
      } else if (isNaN(Number(price))) {
        errors.price = 'Price must be a number';
      }

      if (Object.keys(errors).length) {
        return res.status(400).json({
          error: true,
          message: 'Validation failed',
          fields: errors
        });
      }

      // sizes: accept size[] or sizes / comma-separated
      let sizes = [];
      if (req.body.sizes) {
        sizes = Array.isArray(req.body.sizes)
          ? req.body.sizes
          : String(req.body.sizes).split(',').map(s => s.trim()).filter(Boolean);
      } else if (req.body.size) {
        sizes = Array.isArray(req.body.size)
          ? req.body.size
          : String(req.body.size).split(',').map(s => s.trim()).filter(Boolean);
      }

      // colors: accept colors[] or comma-separated
      let colors = [];
      if (req.body.colors) {
        colors = Array.isArray(req.body.colors)
          ? req.body.colors
          : String(req.body.colors).split(',').map(c => c.trim()).filter(Boolean);
      }

      // handle multi image upload (Cloudinary)
      const images = [];
      if (req.files && req.files.length) {
        for (const f of req.files) {
          const uploaded = await new Promise((resolve, reject) => {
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
            streamifier.createReadStream(f.buffer).pipe(upload_stream);
          });
          images.push({ url: uploaded.url, public_id: uploaded.public_id, provider: 'cloudinary' });
        }
      }

      const numericPrice = Number(price || 0);
      const numericStock = Number(stock || 0);

      const product = await Product.create({
        name,
        description,
        category,
        size: sizes,
        colors,
        price: numericPrice,
        stock: numericStock,
        images
      });

      res.status(201).json({ error: false, product });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: true, message: err.message });
    }
  }

  // GET /api/products
  // supports:
  // search, minPrice, maxPrice, sizes, colors, category, inStock, sort, page, limit
  async list(req, res) {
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
        page,
        limit
      } = req.query;

      const filter = { isActive: true };

      // text search on name + description
      const term = search || q;
      if (term) {
        const re = new RegExp(term, 'i');
        filter.$or = [{ name: re }, { description: re }];
      }

      // price range
      if (minPrice || maxPrice) {
        filter.price = {};
        if (minPrice) filter.price.$gte = Number(minPrice);
        if (maxPrice) filter.price.$lte = Number(maxPrice);
      }

      // sizes (OR within group)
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

      // colors (OR within group)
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

      // category (exact)
      if (category) {
        filter.category = category;
      }

      // inStock (boolean) – maps to our inStock field
      if (typeof inStock !== 'undefined') {
        if (inStock === 'true' || inStock === '1') {
          filter.inStock = true;
        } else if (inStock === 'false' || inStock === '0') {
          filter.inStock = false;
        }
      }

      // pagination
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = parseInt(limit, 10) || 12; // default 12
      const skip = (pageNum - 1) * limitNum;

      // sorting: e.g. price:asc, price:desc, createdAt:desc, name:asc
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

      res.json({
        error: false,
        products,
        totalCount,
        page: pageNum,
        limit: limitNum,
        totalPages
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: true, message: err.message });
    }
  }

  // GET /api/products/:id
  async getById(req, res) {
    try {
      const p = await Product.findById(req.params.id).lean();
      if (!p) return res.status(404).json({ error: true, message: 'Not found' });
      res.json({ error: false, product: p });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: true, message: err.message });
    }
  }

  // PUT /api/products/:id
  async update(req, res) {
    try {
      const p = await Product.findById(req.params.id);
      if (!p) return res.status(404).json({ error: true, message: 'Not found' });

      const { name, description, category, price, stock } = req.body;

      // sizes
      let sizes = [];
      if (req.body.sizes) {
        sizes = Array.isArray(req.body.sizes)
          ? req.body.sizes
          : String(req.body.sizes).split(',').map(s => s.trim()).filter(Boolean);
      } else if (req.body.size) {
        sizes = Array.isArray(req.body.size)
          ? req.body.size
          : String(req.body.size).split(',').map(s => s.trim()).filter(Boolean);
      }

      // colors
      let colors = [];
      if (req.body.colors) {
        colors = Array.isArray(req.body.colors)
          ? req.body.colors
          : String(req.body.colors).split(',').map(c => c.trim()).filter(Boolean);
      }

      // upload any new images
      if (req.files && req.files.length) {
        for (const f of req.files) {
          const uploaded = await new Promise((resolve, reject) => {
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
            streamifier.createReadStream(f.buffer).pipe(upload_stream);
          });
          p.images.push({ url: uploaded.url, public_id: uploaded.public_id, provider: 'cloudinary' });
        }
      }

      if (name !== undefined) p.name = name;
      if (description !== undefined) p.description = description;
      if (category !== undefined) p.category = category;
      if (sizes.length) p.size = sizes;
      if (colors.length) p.colors = colors;
      if (price !== undefined && price !== '') p.price = Number(price);
      if (stock !== undefined && stock !== '') p.stock = Number(stock);

      await p.save();
      res.json({ error: false, product: p });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: true, message: err.message });
    }
  }

  // DELETE /api/products/:id
  async delete(req, res) {
    try {
      const p = await Product.findById(req.params.id);
      if (!p) return res.status(404).json({ error: true, message: 'Not found' });

      // delete images from cloudinary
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
      res.json({ error: false });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: true, message: err.message });
    }
  }

  async search(req, res) {
  try {
    const { name } = req.query;

    if (!name) {
      return res.status(400).json({ message: "Search term is required" });
    }

    const products = await Product.find({
      name: { $regex: name, $options: "i" },
    });

    res.json({
      total: products.length,
      data: products,
    });
  } catch (err) {
    res.status(500).json({ message: "Search failed" });
  }
}

  async getByCategory(req, res) {
  try {
    const { categoryName } = req.params;

    const products = await Product.find({
      category: { $regex: `^${categoryName}$`, $options: "i" },
    });

    res.json({
      total: products.length,
      data: products,
    });
  } catch (err) {
    res.status(500).json({ message: "Category filter failed" });
  }
}

async getByPrice(req, res) {
  try {
    const min = Number(req.query.min) || 0;
    const max = Number(req.query.max) || Number.MAX_SAFE_INTEGER;

    const products = await Product.find({
      price: { $gte: min, $lte: max },
    });

    res.json({
      total: products.length,
      data: products,
    });
  } catch (err) {
    res.status(500).json({ message: "Price filter failed" });
  }
}


}

module.exports = new ApiController();
