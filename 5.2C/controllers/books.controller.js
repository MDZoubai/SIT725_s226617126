/**
 * controllers/books.controller.js
 *
 * Controller Layer for the Books catalogue.
 *
 * Controllers act as the bridge between incoming HTTP routes
 * (routes/books.routes.js) and the MongoDB data-access service layer
 * (services/books.service.js). Each handler reads any request parameters,
 * awaits the appropriate asynchronous service method, and formats a consistent
 * JSON HTTP response (including status codes and error forwarding via `next(err)`).
 */

// Import the Books service that queries the MongoDB books collection.
const booksService = require('../services/books.service');

/**
 * Handles GET /api/books.
 *
 * Wired from: routes/books.routes.js (via controllers/index.js)
 * Delegates data retrieval to booksService.getAllBooks() and returns a
 * standard JSON envelope containing statusCode, data, and message.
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
      message: 'Books retrieved successfully'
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
        message: `Book with id '${id}' not found`
      });
    }

    // Book found: return HTTP 200 OK with the single book object.
    res.status(200).json({
      statusCode: 200,
      data: book,
      message: 'Book retrieved successfully'
    });
  } catch (err) {
    // Forward unexpected runtime or database errors to the centralised error handler in server.js.
    next(err);
  }
};
