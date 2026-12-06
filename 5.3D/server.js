/**
 * server.js
 *
 * Application Entry Point and Express Server Bootstrap.
 *
 * Connects to the local MongoDB `booksDB` database using Mongoose, ensures the
 * Book schema indexes (including the unique index on `id`) are active,
 * initialises the Express web server, registers middleware for serving static
 * client files from `/public` and parsing request bodies, mounts the integrity
 * check endpoint and the Books API router (routes/books.routes.js) under
 * `/api/books`, and provides a centralised error-handling middleware that
 * avoids leaking internal stack traces.
 *
 * End-to-end MVC request flow:
 *   Browser / Validation Client
 *     -> HTTP GET / POST / PUT /api/books (or /api/books/:id)
 *     -> server.js (connects to MongoDB & mounts '/api/books')
 *     -> routes/books.routes.js (maps HTTP verb + URL to controller)
 *     -> controllers/index.js -> controllers/books.controller.js (HTTP response handling)
 *     -> services/books.service.js (allowlist, immutability & safe-write orchestration)
 *     -> models/book.model.js (Mongoose Book schema, strict types & validation rules)
 */

const express = require('express');
const path = require('path');
const mongoose = require('mongoose');

// Import the modular Books route definitions from routes/books.routes.js.
const booksRoutes = require('./routes/books.routes');
// Import the Book model so unique indexes can be verified on database connection.
const Book = require('./models/book.model');

// Hardcoded local MongoDB URI — uses localhost and the same DB name seeded by scripts/seed.js.
const MONGO_URI = 'mongodb://localhost:27017/booksDB';
const DEVELOPED_BY = 'Mohammad Zoubai (s226617126)';

// 1. Connect to MongoDB using Mongoose (follows the Week 4 & 5 Prac setup).
mongoose.connect(MONGO_URI).catch((err) => {
  console.error('Initial MongoDB connection failed:', err.message);
});

// Log successful database connections, ensure unique indexes exist, and surface errors.
mongoose.connection.on('connected', () => {
  console.log(`Connected to MongoDB (${MONGO_URI})`);
  // Ensure the unique index on `id` is built so duplicate-key conflicts (409) are always enforced.
  Book.createIndexes().catch((indexErr) => {
    console.error('Failed to ensure Book indexes:', indexErr.message);
  });
});

mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err.message);
});

// 2. Initialise the Express application instance and configure the listening port.
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware: serve static frontend assets (including public/index.html at '/').
// Using path.join(__dirname, 'public') ensures cross-platform path resolution (Portability).
app.use(express.static(path.join(__dirname, 'public')));

// Middleware: parse incoming JSON and URL-encoded payloads cleanly.
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// 3. Integrity verification endpoint required by Task 5.3D.
// Returns HTTP 204 No Content with an empty response body.
app.get('/api/integrity-check42', (_req, res) => {
  res.status(204).end();
});

// 4. Mount the Books routes (read + safe-write endpoints) at '/api/books'.
// All relative routes inside routes/books.routes.js are prefixed with '/api/books'.
app.use('/api/books', booksRoutes);

// 5. Centralised error-handling middleware.
// Translates malformed JSON syntax errors into clear HTTP 400 responses and
// catches any unexpected errors passed via `next(err)` without exposing
// internal stack traces to clients (Security & Reliability).
app.use((err, _req, res, _next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      statusCode: 400,
      data: null,
      message: 'Malformed JSON request body. Please check your JSON syntax.',
      errors: ['Malformed JSON request body.'],
      developedBy: DEVELOPED_BY
    });
  }

  console.error('Unhandled server error:', err);
  res.status(500).json({
    statusCode: 500,
    data: null,
    message: 'Internal server error',
    developedBy: DEVELOPED_BY
  });
});

// 6. Start the HTTP server and log the local URL once ready.
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
