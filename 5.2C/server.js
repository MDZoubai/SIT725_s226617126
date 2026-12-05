/**
 * server.js
 *
 * Application Entry Point and Express Server Bootstrap.
 *
 * Initialises the Express web server, registers middleware for serving static
 * client files from `/public` and parsing request bodies, mounts the Books API
 * router (routes/books.routes.js) under `/api/books`, and provides a
 * centralised error-handling middleware.
 *
 * End-to-end MVC request flow:
 *   Browser (public/index.html)
 *     -> HTTP GET /api/books (or /api/books/:id)
 *     -> server.js (mounts '/api/books')
 *     -> routes/books.routes.js (maps URL to controller)
 *     -> controllers/index.js -> controllers/books.controller.js (handles request/response)
 *     -> services/books.service.js (reads in-memory books dataset)
 */

const express = require('express');
const path = require('path');

// Import the modular Books route definitions from routes/books.routes.js.
const booksRoutes = require('./routes/books.routes');

// Initialise the Express application instance and configure the listening port.
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware: serve static frontend assets (including public/index.html at '/').
// Using path.join(__dirname, 'public') ensures cross-platform path resolution.
app.use(express.static(path.join(__dirname, 'public')));

// Middleware: parse incoming JSON and URL-encoded payloads cleanly.
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Mount the read-only Books routes at '/api/books'.
// All relative routes inside routes/books.routes.js are prefixed with '/api/books'.
app.use('/api/books', booksRoutes);

// Centralised error-handling middleware.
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

// Start the HTTP server and log the local URL once ready.
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
