const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const User = require('../models/User');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');

const router = express.Router();

const SALT_ROUNDS = 10;

// Rate limit login attempts to reduce brute-force guessing
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
});

const authSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
});

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return jwt.sign(
    { sub: String(user._id), email: user.email },
    secret,
    { expiresIn: '7d' }
  );
}

// POST /api/auth/register — create a user account and return a JWT
router.post('/register', validate(authSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      // Generic message avoids confirming whether an email is already registered
      return res.status(409).json({ error: 'Unable to create account with those details' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({ email, passwordHash });
    const token = signToken(user);

    return res.status(201).json({
      token,
      user: {
        id: String(user._id),
        email: user.email,
      },
    });
  } catch (err) {
    // Handle concurrent duplicate registration race condition generically
    if (err && err.code === 11000) {
      return res.status(409).json({ error: 'Unable to create account with those details' });
    }
    return next(err);
  }
});

// POST /api/auth/login — verify credentials and return a JWT
router.post('/login', loginLimiter, validate(authSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken(user);

    return res.status(200).json({
      token,
      user: {
        id: String(user._id),
        email: user.email,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/me — return the authenticated user's profile
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('_id email createdAt').lean();
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    return res.status(200).json({
      user: {
        id: String(user._id),
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;