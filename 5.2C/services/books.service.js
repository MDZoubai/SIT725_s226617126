/**
 * services/books.service.js
 *
 * Service Layer (Data Access) for the Books catalogue.
 *
 * In our MVC architecture, the service layer encapsulates direct database
 * queries so that controllers (controllers/books.controller.js) remain
 * decoupled from Mongoose and MongoDB details. All book records are retrieved
 * directly from MongoDB via the Book model (models/book.model.js); there is
 * no hardcoded sample data in the application code.
 */

const mongoose = require('mongoose');
const Book = require('../models/book.model');

/**
 * Retrieves all books from MongoDB sorted consistently by their custom `id`.
 *
 * Called by: controllers/books.controller.js -> getAllBooks()
 * Converts each Mongoose document using `.toJSON()` so schema getters run
 * (serialising `Decimal128` prices cleanly to strings) and `__v` is omitted.
 *
 * @returns {Promise<Array<Object>>} Plain array of all book records.
 */
const getAllBooks = async () => {
  const books = await Book.find({}).sort({ id: 1 });
  return books.map((book) => book.toJSON());
};

/**
 * Retrieves a single book from MongoDB matching the specified identifier.
 *
 * Called by: controllers/books.controller.js -> getBookById()
 * Searches primarily by the custom string `id` field (e.g. 'b1'). If no match
 * is found and the value is a valid MongoDB ObjectId, falls back to `_id`
 * lookup so both identifier formats work safely without throwing CastErrors.
 *
 * @param {string} id - The unique book identifier (for example, 'b1').
 * @returns {Promise<Object|null>} Plain book object if found, or null if absent.
 */
const getBookById = async (id) => {
  let book = await Book.findOne({ id });

  // Allow safe fallback lookup by MongoDB `_id` when a valid ObjectId is supplied.
  if (!book && mongoose.isValidObjectId(id)) {
    book = await Book.findById(id);
  }

  return book ? book.toJSON() : null;
};

// Export only the data-access functions so controllers interact with the
// MongoDB books collection exclusively through this clean service interface.
module.exports = {
  getAllBooks,
  getBookById
};
