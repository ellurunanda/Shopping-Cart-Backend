// --- server.js ---
const express = require('express');          // keep only ONE of these
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const productsRouter = require('./product/product'); // existing
const orderRouter = require('./order'); // new order router
const authRouter  = require('./routes/auth.bundle');  // added earlier
const usersRouter = require('./routes/users.bundle'); // added earlier

const app = express();

// CORS preflight for credentialed requests (must be BEFORE cors())
const ALLOWED_ORIGINS = ['http://localhost:5173', 'http://localhost:3000'];
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      req.headers['access-control-request-headers'] || 'Content-Type, Authorization'
    );
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204); // preflight OK
  next();
});

app.use(cors());           // keep your existing cors() call
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));

// Connect MongoDB (existing)
(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/shop', {
      dbName: process.env.MONGO_DB || 'shop',
    });
    console.log('MongoDB connected');

    // Auto-create admin user if not exists
    const User = require('./routes/users.bundle').models?.User || require('./routes/users.bundle').User || mongoose.models.User;
    if (User) {
      const adminUsername = process.env.ADMIN_USERNAME || 'admin';
      const adminEmail = process.env.ADMIN_EMAIL || 'admin@shop.com';
      const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
      const adminFirstName = process.env.ADMIN_FIRSTNAME || 'Admin';
      const adminLastName = process.env.ADMIN_LASTNAME || 'User';
      const existingAdmin = await User.findOne({ username: adminUsername, role: 'admin' });
      if (!existingAdmin) {
        const bcrypt = require('bcryptjs');
        const passwordHash = await bcrypt.hash(adminPassword, 10);
        await User.create({
          username: adminUsername,
          email: adminEmail,
          firstName: adminFirstName,
          lastName: adminLastName,
          role: 'admin',
          passwordHash
        });
        console.log('Admin user created:', adminUsername);
      } else {
        console.log('Admin user already exists:', adminUsername);
      }
    }
  } catch (err) {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  }
})();

// Mount the router UNDER a base path (existing)
app.use('/products', productsRouter);

// Optional alias + your new bundles
app.use('/api/products', productsRouter);
app.use('/api/orders', orderRouter); // mount order router
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);

app.get('/', (req, res) => res.send('API is running'));

// Nicer invalid-JSON error response
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ message: 'Invalid JSON', detail: err.message });
  }
  next(err);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server listening at http://localhost:${PORT}`));
