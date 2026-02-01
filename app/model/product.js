const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema({
  url: { type: String, required: true },
  public_id: { type: String },
  provider: { type: String, default: 'cloudinary' }
}, { _id: false });

// NOTE:
// - We keep the existing `size` array for sizes (to avoid breaking current code)
// - We add `colors` and `inStock` to better match the new requirements
const productSchema = new mongoose.Schema({
  name: { type: String, required: true, index: true },   // Product Name
  description: { type: String, default: '' },
  category: { type: String, default: '', index: true },  // Category
  size: { type: [String], default: [] },                 // e.g. ["S","M","L"]
  colors: { type: [String], default: [] },               // e.g. ["red","blue"]
  price: { type: Number, required: true, default: 0, index: true },
  stock: { type: Number, default: 0 },                   // numeric stock count
  inStock: { type: Boolean, default: true },             // derived from stock > 0
  images: { type: [imageSchema], default: [] },          // array of image objects
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// keep updatedAt + inStock in sync on save
productSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  this.inStock = this.stock > 0;
  next();
});

// text index for search across name + description
productSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Product', productSchema);
