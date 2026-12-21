const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { parseDockerfile } = require('../rules/parser');
const { runRules } = require('../rules/rules');
const { calculateScore, getStatus } = require('../rules/scoring');
const validate = require('../middleware/validate');

const router = express.Router();

// Cap CI requests at 30 requests per minute per IP
const ciLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many CI check requests. Please try again in a minute.' },
});

const ciCheckSchema = z.object({
  dockerfile: z
    .string({ required_error: 'Dockerfile content is required' })
    .trim()
    .min(1, 'Dockerfile cannot be empty')
    .max(20000, 'Dockerfile must be at most 20000 characters'),
  threshold: z.number().min(0).max(100).optional().default(85),
});

/**
 * Compares two API keys in constant time to prevent timing attacks.
 */
function keysMatch(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string' || !expected) {
    return false;
  }
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

// POST /api/ci/check — stateless Dockerfile check for CI pipelines (no DB)
router.post('/check', ciLimiter, validate(ciCheckSchema), (req, res) => {
  const providedKey = req.header('x-api-key');
  const expectedKey = process.env.CI_API_KEY;

  if (!keysMatch(providedKey, expectedKey)) {
    return res.status(401).json({ error: 'Unauthorized: invalid or missing API key' });
  }

  const parsed = parseDockerfile(req.body.dockerfile);
  const findings = runRules(parsed);
  const score = calculateScore(findings);
  const status = getStatus(score);
  const pass = score >= req.body.threshold;

  return res.status(200).json({
    pass,
    score,
    status,
    findings,
  });
});

module.exports = router;