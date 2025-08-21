// routes/auth.bundle.js — Model + Routes (no server)
// Drop this file under ./routes/auth.bundle.js and mount it from server.js at /api/auth

const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// ---- User Model (matches your UI: username, email, firstName, lastName, role) ----
const userSchema = new mongoose.Schema({
  username:  { type: String, required: true, unique: true, trim: true, minlength: 3 },
  email:     { type: String, required: true, unique: true, lowercase: true, trim: true },
  firstName: { type: String, required: true, trim: true },
  lastName:  { type: String, required: true, trim: true },
  role:      { type: String, enum: ['client','admin'], default: 'client' },
  passwordHash: { type: String, required: true }
}, { timestamps: true });

const User = mongoose.models.User || mongoose.model('User', userSchema);

const toSafeUser = (u) => { const o = u.toObject(); delete o.passwordHash; return o; };

// ---- POST /api/auth/register ----
router.post(
  '/register',
  [
    body('username').trim().isLength({ min: 3 }).withMessage('username min 3 chars'),
    body('email').isEmail().withMessage('valid email required').normalizeEmail(),
    body('password').isLength({ min: 6 }).withMessage('password min 6 chars'),
    body('firstName').trim().notEmpty().withMessage('firstName required'),
    body('lastName').trim().notEmpty().withMessage('lastName required'),
    body('role').optional().isIn(['client','admin']).withMessage('invalid role')
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { username, email, password, firstName, lastName, role = 'client' } = req.body;

    try {
      const [byEmail, byUsername] = await Promise.all([
        User.findOne({ email }),
        User.findOne({ username })
      ]);
      if (byEmail)    return res.status(409).json({ message: 'Email already registered' });
      if (byUsername) return res.status(409).json({ message: 'Username already taken' });

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await User.create({ username, email, firstName, lastName, role, passwordHash });
      return res.status(201).json({ message: 'Registered successfully', user: toSafeUser(user) });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: 'Server error' });
    }
  }
);

// ---- POST /api/auth/login (optional, pairs with your authSlice.login) ----
router.post('/login', async (req, res) => {
  const { email, username, password } = req.body;
  if ((!email && !username) || !password) {
    return res.status(400).json({ message: 'email/username and password are required' });
  }
  try {
    const user = await User.findOne(email ? { email } : { username });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

    return res.json({ message: 'Logged in', user: toSafeUser(user) });
  } catch (e) {
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;



