const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const Project = require('../models/Project');
const Scan = require('../models/Scan');
const { parseDockerfile } = require('../rules/parser');
const { runRules } = require('../rules/rules');
const { calculateScore, getStatus } = require('../rules/scoring');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');

const router = express.Router();

const scanLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many scan requests. Please try again in a minute.' },
});

const createScanSchema = z.object({
  dockerfile: z
    .string({ required_error: 'Dockerfile content is required' })
    .trim()
    .min(1, 'Dockerfile cannot be empty')
    .max(20000, 'Dockerfile must be at most 20000 characters'),
});

// POST /api/projects/:id/scans — scan a Dockerfile for a project owned by req.user.id
router.post(
  '/projects/:id/scans',
  requireAuth,
  scanLimiter,
  validate(createScanSchema),
  async (req, res, next) => {
    try {
      const project = await Project.findOne({
        _id: req.params.id,
        owner: req.user.id,
      }).lean();

      if (!project) {
        const err = new Error('Project not found');
        err.statusCode = 404;
        return next(err);
      }

      const parsed = parseDockerfile(req.body.dockerfile);
      const findings = runRules(parsed);
      const score = calculateScore(findings);
      const status = getStatus(score);

      const scan = await Scan.create({
        project: project._id,
        dockerfile: req.body.dockerfile,
        score,
        status,
        findings,
      });

      return res.status(201).json(scan);
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/projects/:id/scans — list scans for a project owned by req.user.id
router.get('/projects/:id/scans', requireAuth, async (req, res, next) => {
  try {
    const project = await Project.findOne({
      _id: req.params.id,
      owner: req.user.id,
    }).lean();

    if (!project) {
      const err = new Error('Project not found');
      err.statusCode = 404;
      return next(err);
    }

    const scans = await Scan.find({ project: project._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json(scans);
  } catch (err) {
    return next(err);
  }
});

// GET /api/scans/:id — fetch a single scan only if its parent project belongs to req.user.id
router.get('/scans/:id', requireAuth, async (req, res, next) => {
  try {
    const scan = await Scan.findById(req.params.id).lean();
    if (!scan) {
      const err = new Error('Scan not found');
      err.statusCode = 404;
      return next(err);
    }

    const ownsProject = await Project.exists({
      _id: scan.project,
      owner: req.user.id,
    });

    if (!ownsProject) {
      const err = new Error('Scan not found');
      err.statusCode = 404;
      return next(err);
    }

    return res.status(200).json(scan);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;