// Database configuration module for establishing and managing the MongoDB connection via Mongoose.
const mongoose = require("mongoose");

// Default local MongoDB URI using a custom database name tailored to Abodi's Skills Tracker.
const DEFAULT_MONGODB_URI = "mongodb://127.0.0.1:27017/abodiSkillsDB";

// Prevent duplicate event listeners if connectDatabase is invoked more than once.
let listenersRegistered = false;

/**
 * Registers Mongoose connection lifecycle listeners to log status changes clearly.
 */
const registerConnectionListeners = () => {
  if (listenersRegistered) {
    return;
  }

  mongoose.connection.on("connected", () => {
    console.log("Connected to MongoDB successfully.");
  });

  mongoose.connection.on("error", (error) => {
    console.error("MongoDB connection error:", error.message);
  });

  mongoose.connection.on("disconnected", () => {
    console.log("Disconnected from MongoDB.");
  });

  listenersRegistered = true;
};

/**
 * Connects to MongoDB using either the MONGODB_URI environment variable or the local default.
 * @returns {Promise<typeof mongoose>} The active Mongoose instance.
 */
const connectDatabase = async () => {
  const mongoUri = process.env.MONGODB_URI || DEFAULT_MONGODB_URI;
  registerConnectionListeners();

  // Mongoose 9 uses the modern MongoDB driver defaults automatically without legacy options.
  return mongoose.connect(mongoUri);
};

/**
 * Gracefully closes the active MongoDB connection when the server shuts down or a script finishes.
 * @returns {Promise<void>}
 */
const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

module.exports = {
  DEFAULT_MONGODB_URI,
  connectDatabase,
  disconnectDatabase,
};
