/**
 * routes/books.routes.js
 *
 * Routing Layer for the Books API.
 *
 * Strictly adheres to the MVC separation of concerns: this file contains NO
 * business logic and NO direct data access. Its sole responsibility is to map
 * HTTP verbs and relative URL paths to their corresponding controller actions
 * imported via controllers/index.js.
 *
 * Mounted in server.js at the base path '/api/books', so:
 *   - router.get('/')    handles GET /api/books
 *   - router.get('/:id') handles GET /api/books/:id
 */

const express = require('express');
const router = express.Router();

// Import all controllers through the centralised controllers/index.js module.
const Controllers = require('../controllers');

// GET /api/books -> delegates to booksController.getAllBooks to return all books.
router.get('/', Controllers.booksController.getAllBooks);

// GET /api/books/:id -> delegates to booksController.getBookById to return one book.
router.get('/:id', Controllers.booksController.getBookById);

// Export the configured router so server.js can mount it at '/api/books'.
module.exports = router;
