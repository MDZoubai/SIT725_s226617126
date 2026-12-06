/**
 * controllers/books.controller.js
 *
 * Controller Layer for the Books catalogue.
 *
 * Controllers act as the bridge between incoming HTTP routes
 * (routes/books.routes.js) and the MongoDB data-access service layer
 * (services/books.service.js). Each handler reads request parameters/payloads,
 * awaits the appropriate asynchronous service method, and formats a consistent,
 * informative JSON HTTP response with precise status codes and authorship
 * accountability (`developedBy`).
 */

// Import the Books service that encapsulates MongoDB queries and safe writes.
const booksService = require('../services/books.service');

// Student authorship marker included consistently across API JSON envelopes
// to support software accountability (ACM/IEEE Principle 6: Profession).
const DEVELOPED_BY = 'Mohammad Zoubai (s226617126)';

/**
 * Handles GET /api/books.
 *
 * Wired from: routes/books.routes.js (via controllers/index.js)
 * Delegates data retrieval to booksService.getAllBooks() and returns a
 * standard JSON envelope containing statusCode, data, message, and developedBy.
 *
 * @param {import('express').Request} _req - Express request object (unused).
 * @param {import('express').Response} res - Express response object.
 * @param {import('express').NextFunction} next - Express error-forwarding callback.
 */
exports.getAllBooks = async (_req, res, next) => {
  try {
    // Request the full list of books from MongoDB via the service layer.
    const books = await booksService.getAllBooks();

    // Send HTTP 200 OK with the serialised catalogue payload.
    res.status(200).json({
      statusCode: 200,
      data: books,
      message: 'Books retrieved successfully',
      developedBy: DEVELOPED_BY
    });
  } catch (err) {
    // Forward unexpected runtime or database errors to the centralised error handler in server.js.
    next(err);
  }
};

/**
 * Handles GET /api/books/:id.
 *
 * Wired from: routes/books.routes.js (via controllers/index.js)
 * Extracts the `:id` route parameter, asks booksService.getBookById() for the
 * matching record in MongoDB, and responds with HTTP 200 if found or HTTP 404 otherwise.
 *
 * @param {import('express').Request} req - Express request containing req.params.id.
 * @param {import('express').Response} res - Express response object.
 * @param {import('express').NextFunction} next - Express error-forwarding callback.
 */
exports.getBookById = async (req, res, next) => {
  try {
    // Extract the book identifier from the URL path (e.g. /api/books/b1 -> 'b1').
    const { id } = req.params;

    // Look up the book in MongoDB via the service layer.
    const book = await booksService.getBookById(id);

    // If no book matches the supplied ID, return a clear HTTP 404 Not Found response.
    if (!book) {
      return res.status(404).json({
        statusCode: 404,
        data: null,
        message: `Book with id '${id}' not found`,
        developedBy: DEVELOPED_BY
      });
    }

    // Book found: return HTTP 200 OK with the single book object.
    res.status(200).json({
      statusCode: 200,
      data: book,
      message: 'Book retrieved successfully',
      developedBy: DEVELOPED_BY
    });
  } catch (err) {
    // Forward unexpected runtime or database errors to the centralised error handler in server.js.
    next(err);
  }
};

/**
 * Handles POST /api/books (Safe-Write Create).
 *
 * Wired from: routes/books.routes.js (via controllers/index.js)
 * Delegates safe creation and server-side Mongoose schema validation to
 * booksService.createBook(), returning:
 *   - 201 Created on success with the newly created book JSON
 *   - 400 Bad Request on schema validation or unexpected-field failure
 *   - 409 Conflict on duplicate primary key (`id`)
 *
 * @param {import('express').Request} req - Express request containing JSON book body.
 * @param {import('express').Response} res - Express response object.
 * @param {import('express').NextFunction} next - Express error-forwarding callback.
 */
exports.createBook = async (req, res, next) => {
  try {
    const createdBook = await booksService.createBook(req.body);

    return res.status(201).json({
      statusCode: 201,
      data: createdBook,
      message: 'Book created successfully',
      developedBy: DEVELOPED_BY
    });
  } catch (err) {
    // Return precise client-safe HTTP status codes for expected validation/conflict errors.
    if (err.statusCode === 400 || err.statusCode === 409) {
      return res.status(err.statusCode).json({
        statusCode: err.statusCode,
        data: null,
        message: err.message,
        errors: err.details || [err.message],
        developedBy: DEVELOPED_BY
      });
    }

    // Forward unexpected runtime or database errors to the centralised error handler.
    next(err);
  }
};

/**
 * Handles PUT /api/books/:id (Safe-Write Update).
 *
 * Wired from: routes/books.routes.js (via controllers/index.js)
 * Delegates immutability enforcement, allowlist checking, schema validation,
 * and atomic persistence to booksService.updateBook(), returning:
 *   - 200 OK on success with the updated book JSON
 *   - 404 Not Found if no record matches `:id`
 *   - 400 Bad Request on validation, immutability, or unexpected-field failure
 *
 * @param {import('express').Request} req - Express request with params.id and JSON body.
 * @param {import('express').Response} res - Express response object.
 * @param {import('express').NextFunction} next - Express error-forwarding callback.
 */
exports.updateBook = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updatedBook = await booksService.updateBook(id, req.body);

    // If no book exists with the target identifier, return HTTP 404 Not Found.
    if (!updatedBook) {
      return res.status(404).json({
        statusCode: 404,
        data: null,
        message: `Book with id '${id}' not found`,
        developedBy: DEVELOPED_BY
      });
    }

    return res.status(200).json({
      statusCode: 200,
      data: updatedBook,
      message: 'Book updated successfully',
      developedBy: DEVELOPED_BY
    });
  } catch (err) {
    // Return precise HTTP 400 Bad Request with field-level feedback on validation failures.
    if (err.statusCode === 400) {
      return res.status(400).json({
        statusCode: 400,
        data: null,
        message: err.message,
        errors: err.details || [err.message],
        developedBy: DEVELOPED_BY
      });
    }

    // Forward unexpected runtime or database errors to the centralised error handler.
    next(err);
  }
};
