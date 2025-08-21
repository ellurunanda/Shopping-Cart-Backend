// routes/users.bundle.js — Model + Routes (no server)
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const router = express.Router();

/* ---------- User Model (matches your UI) ---------- */
const userSchema = new mongoose.Schema({
  username:  { type: String, required: true, unique: true, trim: true, minlength: 3 },
  email:     { type: String, required: true, unique: true, lowercase: true, trim: true },
  firstName: { type: String, required: true, trim: true },
  lastName:  { type: String, required: true, trim: true },
  role:      { type: String, enum: ['client','admin'], default: 'client' },
  passwordHash: { type: String, required: true }
}, { timestamps: true });

const User = mongoose.models.User || mongoose.model('User', userSchema);

const toSafe = (u) => { const o = u.toObject(); delete o.passwordHash; return o; };

/* ---------- Users CRUD (admin-style) ---------- */

// GET /api/users
router.get('/', async (_req, res) => {
  try {
    const users = await User.find().select('-passwordHash');
    res.json(users);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/users/:id
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-passwordHash');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/users  (hash incoming password)
router.post('/', async (req, res) => {
  try {
    const { password, ...rest } = req.body;
    if (!password) return res.status(400).json({ error: 'password required' });

    // optional: basic duplicate checks (unique indexes also enforce)
    const [byEmail, byUsername] = await Promise.all([
      User.findOne({ email: rest.email }),
      User.findOne({ username: rest.username })
    ]);
    if (byEmail)    return res.status(409).json({ error: 'Email already registered' });
    if (byUsername) return res.status(409).json({ error: 'Username already taken' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ ...rest, passwordHash });
    res.status(201).json(toSafe(user));
  } catch (err) {
    const status = err.code === 11000 ? 409 : 400;
    res.status(status).json({ error: err.message });
  }
});

// PUT /api/users/:id  (rehash if password provided)
router.put('/:id', async (req, res) => {
  try {
    const update = { ...req.body };
    if (update.password) {
      update.passwordHash = await bcrypt.hash(update.password, 10);
      delete update.password;
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true, runValidators: true }
    ).select('-passwordHash');

    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// DELETE /api/users/:id
router.delete('/:id', async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'User deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
