// updatePlaceholders.js
require('dotenv').config();
const mongoose = require('mongoose');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/shop';
const MONGO_DB = process.env.MONGO_DB || 'shop';

const placeholder = 'https://placehold.co/300x300?text=Product';

const productSchema = new mongoose.Schema({}, { strict: false });
const Product = mongoose.model('Product', productSchema, 'products');

async function updateAllProducts() {
  await mongoose.connect(MONGO_URI, { dbName: MONGO_DB });
  const result = await Product.updateMany({}, {
    $set: {
      thumbnail: placeholder,
      images: [placeholder]
    }
  });
  console.log(`Updated ${result.modifiedCount} products.`);
  await mongoose.disconnect();
}

updateAllProducts().catch(err => {
  console.error('Error updating products:', err);
  process.exit(1);
});
