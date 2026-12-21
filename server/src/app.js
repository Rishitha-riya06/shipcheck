const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const authRouter = require('./routes/auth');
const projectsRouter = require('./routes/projects');
const scansRouter = require('./routes/scans');
const ciRouter = require('./routes/ci');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  })
);

app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api/projects', projectsRouter);
app.use('/api', scansRouter);
app.use('/api/ci', ciRouter); // Uses x-api-key, intentionally left unchanged

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;