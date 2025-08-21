const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

// --- Product Model ---
const productSchema = new mongoose.Schema(
  {
    id: { type: Number, index: true, unique: true }, // external/dummyjson id
    title: String,
    description: String,
    category: String,
    price: Number,
    discountPercentage: Number,
    rating: Number,
    stock: Number,
    tags: [String],
    brand: String,
    sku: String,
    weight: Number,
    dimensions: {
      width: Number,
      height: Number,
      depth: Number,
    },
    warrantyInformation: String,
    shippingInformation: String,
    availabilityStatus: String,
    reviews: [
      {
        rating: Number,
        comment: String,
        date: Date,
        reviewerName: String,
        reviewerEmail: String,
      },
    ],
    returnPolicy: String,
    minimumOrderQuantity: Number,
    meta: {
      createdAt: Date,
      updatedAt: Date,
      barcode: String,
      qrCode: String,
    },
     thumbnail: { type: String, default: 'https://placehold.co/300x300?text=Product' },
     images: {
       type: [String],
       default: ['https://placehold.co/300x300?text=Product']
     },
  },
  { timestamps: true }
);

// reload-safe compile (prevents OverwriteModelError in dev)
const Product =
  mongoose.models.Product || mongoose.model('Product', productSchema);

// --- Routes ---

// Bulk upsert (idempotent) — keep this ABOVE any `/:id` wildcard routes
router.post('/pushMany', async (req, res) => {
  try {
    if (!Array.isArray(req.body) || req.body.length === 0) {
      return res
        .status(400)
        .json({ error: 'Body must be a non-empty array of products' });
    }

    const ops = req.body.map((p) => ({
      updateOne: {
        filter: { id: p.id },
        update: { $set: p },
        upsert: true,
      },
    }));

    const result = await Product.bulkWrite(ops, { ordered: false });
    res.status(201).json({ message: 'Products upserted', result });
  } catch (err) {
    if (err && err.code === 11000) {
      return res
        .status(409)
        .json({ error: 'Duplicate key on `id`', details: err.keyValue });
    }
    res.status(500).json({ error: err.message });
  }
});

// ---------- NEW: categories (return array, like DummyJSON) ----------
router.get('/categories', async (_req, res) => {
  try {
    const cats = await Product.distinct('category');
    res.json(cats); // e.g. ["smartphones","laptops",...]
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// ---------- NEW: search ----------
router.get('/search', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ products: [], total: 0 });

    const re = new RegExp(q, 'i');
    const products = await Product.find({
      $or: [
        { title: re },
        { description: re },
        { brand: re },
        { category: re },
        { tags: re },
      ],
    }).limit(100);

    res.json({ products, total: products.length });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// ---------- NEW: by category ----------
router.get('/category/:category', async (req, res) => {
  try {
    const products = await Product.find({ category: req.params.category });
    res.json({ products, total: products.length });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Get all products — now supports both page/limit and skip/limit
// and returns BOTH { items: [...] } and { products: [...] } for compatibility
router.get('/', async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit || '50', 10), 1), 200);

    // Prefer explicit skip if provided; else compute from page
    const hasSkip = req.query.skip !== undefined;
    const skip = hasSkip
      ? Math.max(parseInt(req.query.skip || '0', 10), 0)
      : (Math.max(parseInt(req.query.page || '1', 10), 1) - 1) * limit;

    const [items, total] = await Promise.all([
      Product.find().skip(skip).limit(limit),
      Product.countDocuments(),
    ]);

    // Also include `products` key (DummyJSON-style) to make frontends happy
    res.json({ page: hasSkip ? Math.floor(skip / limit) + 1 : Math.max(parseInt(req.query.page || '1', 10), 1), limit, skip, total, items, products: items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// IMPORTANT: Keep this AFTER /search and /category so it doesn't catch them
// Get product by external numeric `id` (NOT Mongo _id)
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'id must be a number' });

    const product = await Product.findOne({ id });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create single product
router.post('/', async (req, res) => {
  try {
    const product = new Product(req.body);
    await product.save();
    res.status(201).json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update by external numeric `id`
router.put('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'id must be a number' });

    const product = await Product.findOneAndUpdate({ id }, req.body, {
      new: true,
      runValidators: true,
    });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete by external numeric `id`
router.delete('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'id must be a number' });

    const product = await Product.findOneAndDelete({ id });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json({ message: 'Product deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
