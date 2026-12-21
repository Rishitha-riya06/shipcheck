const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const projectsRouter = require('./routes/projects');
const scansRouter = require('./routes/scans');
const ciRouter = require('./routes/ci');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Security HTTP headers
app.use(helmet());

// Allow requests from the React frontend
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  })
);

// Parse JSON request bodies, capped at 100kb
app.use(express.json({ limit: '100kb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Feature routes
app.use('/api/projects', projectsRouter);
app.use('/api', scansRouter);
app.use('/api/ci', ciRouter);

// 404 handler for unknown routes (must come after all real routes)
app.use(notFoundHandler);

// Centralized error handler (must be the very last middleware)
app.use(errorHandler);

module.exports = app;