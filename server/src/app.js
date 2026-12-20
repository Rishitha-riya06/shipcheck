const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

// Create the Express application instance
const app = express();

// Add standard HTTP security headers to every response
app.use(helmet());

// Allow cross-origin requests from the React frontend
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  })
);

// Parse incoming JSON bodies, capped at 100kb to block oversized payloads
app.use(express.json({ limit: '100kb' }));

// Health check endpoint to verify the API is running
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Export the app without starting the server (so Jest/supertest can import it cleanly)
module.exports = app;