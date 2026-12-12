import express from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Item } from '../models/Item.js';
import { BorrowRequest } from '../models/BorrowRequest.js';
import { protect, signJwt } from '../middleware/auth.js';

const router = express.Router();

const AVATAR_COLORS = ['#1F4E3D', '#B85D3B', '#34597E', '#6B4F35', '#7B3E52', '#2E6F6D'];

async function getUserStats(userId) {
  const [sharedCount, lentCompleted, borrowedCompleted, ratingAgg] = await Promise.all([
    Item.countDocuments({ owner: userId, status: { $ne: 'paused' } }),
    BorrowRequest.countDocuments({ lender: userId, status: 'returned' }),
    BorrowRequest.countDocuments({ borrower: userId, status: 'returned' }),
    BorrowRequest.aggregate([
      { $match: { lender: userId, 'review.rating': { $exists: true } } },
      { $group: { _id: null, avgRating: { $avg: '$review.rating' }, reviewCount: { $sum: 1 } } },
    ]),
  ]);

  const avgRating = ratingAgg[0]?.avgRating ? Number(ratingAgg[0].avgRating.toFixed(1)) : null;
  const reviewCount = ratingAgg[0]?.reviewCount || 0;

  return { sharedCount, lentCompleted, borrowedCompleted, avgRating, reviewCount };
}

function sanitizeUser(user, stats = undefined) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    accountMode: user.accountMode,
    location: user.location,
    bio: user.bio,
    avatarColor: user.avatarColor,
    isSuspended: user.isSuspended,
    createdAt: user.createdAt,
    ...(stats ? { stats } : {}),
  };
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, location, bio = '', accountMode = 'both' } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Full name is required.' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }
    if (!location || !String(location).trim()) {
      return res.status(400).json({ message: 'Neighborhood / location is required.' });
    }
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        message: 'Database is not connected. Please verify your MongoDB Atlas connection and try again.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const validMode = ['both', 'lender', 'borrower'].includes(accountMode) ? accountMode : 'both';
    const passwordHash = await bcrypt.hash(String(password), 10);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'user',
      accountMode: validMode,
      location: String(location).trim(),
      bio: String(bio).trim(),
      avatarColor,
    });

    const token = signJwt(user);
    const stats = await getUserStats(user._id);
    res.status(201).json({ token, user: sanitizeUser(user, stats) });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    if (err?.name === 'ValidationError') {
      const firstErr = Object.values(err.errors || {})[0];
      return res.status(400).json({ message: firstErr?.message || 'Invalid registration data.' });
    }
    if (err?.name === 'MongoServerSelectionError' || err?.name === 'MongoNetworkError') {
      return res.status(503).json({ message: 'Database connection error. Please try again shortly.' });
    }
    res.status(500).json({ message: err?.message || 'Registration failed.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        message: 'Database is not connected. Please verify your MongoDB Atlas connection and try again.',
      });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (user.isSuspended) {
      return res.status(403).json({ message: 'Your account has been suspended by an administrator.' });
    }

    const isValid = await bcrypt.compare(String(password), user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signJwt(user);
    const stats = await getUserStats(user._id);
    res.json({ token, user: sanitizeUser(user, stats) });
  } catch (err) {
    if (err?.name === 'MongoServerSelectionError' || err?.name === 'MongoNetworkError') {
      return res.status(503).json({ message: 'Database connection error. Please try again shortly.' });
    }
    res.status(500).json({ message: err?.message || 'Sign in failed.' });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  const stats = await getUserStats(req.user._id);
  res.json({ user: sanitizeUser(req.user, stats) });
});

// PATCH /api/auth/me
router.patch('/me', protect, async (req, res) => {
  try {
    const { name, location, bio, accountMode, avatarColor } = req.body || {};
    if (name !== undefined) {
      if (!String(name).trim()) return res.status(400).json({ error: 'Name cannot be empty.' });
      req.user.name = String(name).trim();
    }
    if (location !== undefined) {
      if (!String(location).trim()) return res.status(400).json({ error: 'Location cannot be empty.' });
      req.user.location = String(location).trim();
    }
    if (bio !== undefined) {
      req.user.bio = String(bio).trim();
    }
    if (accountMode && ['both', 'lender', 'borrower'].includes(accountMode)) {
      req.user.accountMode = accountMode;
    }
    if (avatarColor && /^#[0-9A-Fa-f]{6}$/.test(avatarColor)) {
      req.user.avatarColor = avatarColor;
    }

    await req.user.save();
    const stats = await getUserStats(req.user._id);
    res.json({ user: sanitizeUser(req.user, stats) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not update profile.' });
  }
});

// GET /api/users/:id (public neighbor profile)
router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.isSuspended) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const [stats, items, reviewedReqs] = await Promise.all([
      getUserStats(user._id),
      Item.find({ owner: user._id, status: { $ne: 'paused' } })
        .populate('owner', 'name location avatarColor')
        .sort({ createdAt: -1 }),
      BorrowRequest.find({ lender: user._id, 'review.rating': { $exists: true } })
        .populate('borrower', 'name avatarColor')
        .populate('item', 'title')
        .sort({ 'review.createdAt': -1 })
        .limit(10),
    ]);

    res.json({
      user: {
        id: user._id.toString(),
        name: user.name,
        location: user.location,
        bio: user.bio,
        avatarColor: user.avatarColor,
        accountMode: user.accountMode,
        createdAt: user.createdAt,
        stats,
      },
      items,
      reviews: reviewedReqs.map((r) => ({
        id: r._id.toString(),
        rating: r.review.rating,
        comment: r.review.comment,
        createdAt: r.review.createdAt,
        reviewerName: r.borrower?.name || 'Neighbor',
        itemTitle: r.item?.title || 'Item',
      })),
    });
  } catch {
    res.status(404).json({ error: 'User not found.' });
  }
});

export default router;
