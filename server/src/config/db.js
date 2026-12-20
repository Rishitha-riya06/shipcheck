const dns = require('dns');
const mongoose = require('mongoose');

// Use public DNS resolvers so mongodb+srv:// SRV lookups work on restrictive Wi-Fi
dns.setServers(['8.8.8.8', '1.1.1.1']);

async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is missing in environment variables');
  }

  // Connect to MongoDB Atlas before the server starts accepting requests
  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}`);
}

module.exports = connectDB;