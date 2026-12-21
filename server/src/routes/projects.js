const express = require('express');
const { z } = require('zod');
const Project = require('../models/Project');
const Scan = require('../models/Scan');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');

const router = express.Router();

// Protect every project route with JWT authentication
router.use(requireAuth);

const createProjectSchema = z.object({
  name: z
    .string({ required_error: 'Project name is required' })
    .trim()
    .min(2, 'Project name must be at least 2 characters')
    .max(60, 'Project name must be at most 60 characters'),
  description: z
    .string()
    .trim()
    .max(300, 'Description must be at most 300 characters')
    .optional()
    .default(''),
});

// POST /api/projects — create a project owned by req.user.id
router.post('/', validate(createProjectSchema), async (req, res, next) => {
  try {
    const project = await Project.create({
      ...req.body,
      owner: req.user.id,
    });
    return res.status(201).json(project);
  } catch (err) {
    return next(err);
  }
});

// GET /api/projects — list only projects owned by req.user.id
router.get('/', async (req, res, next) => {
  try {
    const projects = await Project.find({ owner: req.user.id })
      .sort({ createdAt: -1 })
      .lean();

    const projectsWithLatest = await Promise.all(
      projects.map(async (project) => {
        const latestScan = await Scan.findOne({ project: project._id })
          .sort({ createdAt: -1 })
          .select('score status createdAt')
          .lean();

        return {
          ...project,
          latestScore: latestScan ? latestScan.score : null,
          latestStatus: latestScan ? latestScan.status : null,
          lastScannedAt: latestScan ? latestScan.createdAt : null,
        };
      })
    );

    return res.status(200).json(projectsWithLatest);
  } catch (err) {
    return next(err);
  }
});

// GET /api/projects/:id — get a single project only if owned by req.user.id
router.get('/:id', async (req, res, next) => {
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
    return res.status(200).json(project);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;