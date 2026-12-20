// Load variables from server/.env BEFORE importing app or config
require('dotenv').config();

const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Wait for MongoDB connection first
    await connectDB();

    // Start listening for HTTP requests
    app.listen(PORT, () => {
      console.log(`ShipCheck API listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();