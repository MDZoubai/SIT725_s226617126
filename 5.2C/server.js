/**
 * server.js
 *
 * Application Entry Point and Express Server Bootstrap.
 *
 * Connects to the local MongoDB `booksDB` database using Mongoose, initialises
 * the Express web server, registers middleware for serving static client files
 * from `/public` and parsing request bodies, mounts the Books API router
 * (routes/books.routes.js) under `/api/books`, and provides a centralised
 * error-handling middleware.
 *
 * End-to-end MVC request flow:
 *   Browser (public/index.html)
 *     -> HTTP GET /api/books (or /api/books/:id)
 *     -> server.js (connects to MongoDB & mounts '/api/books')
 *     -> routes/books.routes.js (maps URL to controller)
 *     -> controllers/index.js -> controllers/books.controller.js (handles request/response)
 *     -> services/books.service.js (queries MongoDB)
 *     -> models/book.model.js (Mongoose Book schema & model)
 */

const express = require('express');
const path = require('path');
const mongoose = require('mongoose');

// Import the modular Books route definitions from routes/books.routes.js.
const booksRoutes = require('./routes/books.routes');

// Hardcoded local MongoDB URI — uses localhost and the same DB name seeded by scripts/seed.js.
const MONGO_URI = 'mongodb://localhost:27017/booksDB';

// 1. Connect to MongoDB using Mongoose (follows the Week 4 & 5 Prac setup).
mongoose.connect(MONGO_URI).catch((err) => {
  console.error('Initial MongoDB connection failed:', err.message);
});

// Log successful database connections and surface any runtime connection errors.
mongoose.connection.on('connected', () => {
  console.log(`Connected to MongoDB (${MONGO_URI})`);
});

mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err.message);
});

// 2. Initialise the Express application instance and configure the listening port.
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware: serve static frontend assets (including public/index.html at '/').
// Using path.join(__dirname, 'public') ensures cross-platform path resolution.
app.use(express.static(path.join(__dirname, 'public')));

// Middleware: parse incoming JSON and URL-encoded payloads cleanly.
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// 3. Mount the read-only Books routes at '/api/books'.
// All relative routes inside routes/books.routes.js are prefixed with '/api/books'.
app.use('/api/books', booksRoutes);

// 4. Centralised error-handling middleware.
// Catches any error passed via `next(err)` from controllers and returns a
// structured JSON response without exposing internal stack traces to clients.
app.use((err, _req, res, _next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    statusCode: 500,
    data: null,
    message: 'Internal server error'
  });
});

// 5. Start the HTTP server and log the local URL once ready.
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
