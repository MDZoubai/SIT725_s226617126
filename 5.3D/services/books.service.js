/**
 * services/books.service.js
 *
 * Service Layer (Data Access & Safe-Write Enforcement) for the Books catalogue.
 *
 * In our MVC architecture, the service layer encapsulates direct MongoDB
 * queries, allowlist enforcement, immutability checks, and Mongoose error
 * translation so controllers (controllers/books.controller.js) remain cleanly
 * decoupled from database internals (Information Hiding & Vertical Partitioning).
 *
 * All book records are persisted in and retrieved directly from MongoDB via
 * the Book model (models/book.model.js); there is no hardcoded sample data
 * anywhere in the application code.
 */

const mongoose = require('mongoose');
const Book = require('../models/book.model');

// Fast lookup sets derived from the model's single source of truth.
const CREATE_FIELD_SET = new Set(Book.CREATE_ALLOWED_FIELDS);
const UPDATE_FIELD_SET = new Set(Book.UPDATE_ALLOWED_FIELDS);

// Human-friendly expected type descriptions used when translating Mongoose CastErrors.
const FIELD_TYPE_HINTS = Object.freeze({
  id: 'a non-empty string',
  title: 'a text string',
  author: 'a text string',
  year: 'a whole number',
  genre: 'a text string from the supported genre list',
  summary: 'a text string',
  price: 'a valid decimal amount in AUD (e.g. "29.99")'
});

/**
 * Constructs a structured service-layer error carrying an explicit HTTP status
 * code and optional field-level validation details.
 *
 * @param {number} statusCode - HTTP status code (e.g. 400, 404, 409).
 * @param {string} message - Clear, client-safe error summary.
 * @param {Array<string>} [details=[]] - Optional list of specific rule violations.
 * @returns {Error} Annotated error instance.
 */
function createServiceError(statusCode, message, details = []) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.details = details;
  return err;
}

/**
 * Translates Mongoose and MongoDB errors into precise, client-safe HTTP errors
 * without leaking internal stack traces or raw database internals.
 *
 * @param {Error} err - Error thrown by Mongoose or the MongoDB driver.
 * @param {string} [attemptedId] - Optional book ID involved in a create request.
 * @returns {Error} Structured service error or original unexpected error.
 */
function translateDatabaseError(err, attemptedId) {
  // MongoDB duplicate key violation (unique index on `id`) -> 409 Conflict.
  if (err && (err.code === 11000 || err.code === 11001)) {
    const dupId = err.keyValue?.id || attemptedId || 'supplied id';
    return createServiceError(
      409,
      `Conflict: a book with id '${dupId}' already exists.`,
      [`Duplicate primary key 'id': '${dupId}'.`]
    );
  }

  // Mongoose StrictModeError (defence-in-depth for unexpected fields) -> 400 Bad Request.
  if (err && err.name === 'StrictModeError') {
    return createServiceError(
      400,
      `Unexpected field '${err.path}' is not permitted.`,
      [`Unexpected field '${err.path}'.`]
    );
  }

  // Mongoose ValidationError aggregates field-level validator and cast errors -> 400 Bad Request.
  if (err && err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((fieldErr) => {
      if (fieldErr.name === 'CastError') {
        const expected = FIELD_TYPE_HINTS[fieldErr.path] || 'the expected type';
        return `Field '${fieldErr.path}' has an invalid data type; expected ${expected}.`;
      }
      return fieldErr.message;
    });

    return createServiceError(
      400,
      `Validation failed: ${details.join(' ')}`,
      details
    );
  }

  // Standalone Mongoose CastError (e.g. during findOneAndUpdate) -> 400 Bad Request.
  if (err && err.name === 'CastError') {
    const expected = FIELD_TYPE_HINTS[err.path] || 'the expected type';
    const detail = `Field '${err.path}' has an invalid data type; expected ${expected}.`;
    return createServiceError(400, `Validation failed: ${detail}`, [detail]);
  }

  return err;
}

/**
 * Validates that an incoming write payload is a plain JSON object and contains
 * strictly documented fields. Rejects immutable `id` on updates and any extra
 * or unexpected fields with HTTP 400 Bad Request (fail-closed safe-write guard).
 *
 * @param {*} payload - Raw request body from the client.
 * @param {'create'|'update'} mode - Write operation mode.
 * @returns {Object} Clean allowlisted payload ready for Mongoose validation.
 */
function buildSafePayload(payload, mode) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createServiceError(
      400,
      'Request body must be a valid JSON object.',
      ['Expected a JSON object payload.']
    );
  }

  const incomingKeys = Object.keys(payload);

  // Enforce primary-key immutability explicitly on PUT updates before allowlist checks.
  if (mode === 'update' && Object.prototype.hasOwnProperty.call(payload, 'id')) {
    throw createServiceError(
      400,
      "Field 'id' is immutable and cannot be modified via update.",
      ["Field 'id' is immutable and must not be included in update payloads."]
    );
  }

  const allowedSet = mode === 'create' ? CREATE_FIELD_SET : UPDATE_FIELD_SET;
  const allowedList =
    mode === 'create' ? Book.CREATE_ALLOWED_FIELDS : Book.UPDATE_ALLOWED_FIELDS;

  // Reject any unexpected or potentially malicious extra fields (fail-closed).
  const unexpectedFields = incomingKeys.filter((key) => !allowedSet.has(key));
  if (unexpectedFields.length > 0) {
    throw createServiceError(
      400,
      `Unexpected field(s) not permitted: ${unexpectedFields.join(', ')}. Allowed fields: ${allowedList.join(', ')}.`,
      unexpectedFields.map((field) => `Unexpected field '${field}' is not permitted.`)
    );
  }

  if (mode === 'update' && incomingKeys.length === 0) {
    throw createServiceError(
      400,
      'Update payload cannot be empty. Provide all documented mutable book fields.',
      ['Update payload is empty.']
    );
  }

  // Construct a clean object containing only allowlisted fields.
  const safeData = {};
  for (const field of allowedList) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      safeData[field] = payload[field];
    } else if (mode === 'update') {
      // PUT enforces complete replacement of all documented mutable fields so
      // omitted required fields cannot silently bypass schema validation.
      safeData[field] = undefined;
    }
  }

  return safeData;
}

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

/**
 * Creates and persists a new book document using strict safe-write validation.
 *
 * Called by: controllers/books.controller.js -> createBook()
 * Enforces the documented field allowlist, runs full Mongoose schema validation
 * on the server, and maps duplicate-key violations to HTTP 409 Conflict.
 *
 * @param {Object} payload - Incoming JSON request body.
 * @returns {Promise<Object>} Newly created book record serialised via `.toJSON()`.
 */
const createBook = async (payload) => {
  const safeCreate = buildSafePayload(payload, 'create');

  try {
    // Instantiate via the Mongoose model so all schema setters, casters, and
    // validators run on the server before MongoDB writes the document.
    const book = new Book(safeCreate);
    const savedBook = await book.save();
    return savedBook.toJSON();
  } catch (err) {
    throw translateDatabaseError(err, safeCreate.id);
  }
};

/**
 * Atomically updates an existing book record identified by its immutable `id`.
 *
 * Called by: controllers/books.controller.js -> updateBook()
 * Enforces immutability of `id`, rejects unexpected fields, validates all
 * mutable fields against the Mongoose schema, and performs an atomic
 * `findOneAndUpdate` with `runValidators: true` and `returnDocument: 'after'`.
 *
 * @param {string} id - Immutable book identifier from the route parameter.
 * @param {Object} payload - Incoming JSON request body containing mutable fields.
 * @returns {Promise<Object|null>} Updated book record, or null if not found.
 */
const updateBook = async (id, payload) => {
  const safeUpdate = buildSafePayload(payload, 'update');

  try {
    // Run full Mongoose schema validation across all six mutable fields before
    // executing the atomic update so omitted/undefined required fields and
    // strict type violations are always caught identically to CREATE.
    const validationProbe = new Book({
      id: 'b0',
      ...safeUpdate
    });
    await validationProbe.validate();

    // Perform an atomic update filtered by custom `id` with Mongoose update
    // validators enabled and returning the post-update document.
    let updatedBook = await Book.findOneAndUpdate(
      { id },
      { $set: safeUpdate },
      {
        returnDocument: 'after',
        runValidators: true,
        context: 'query'
      }
    );

    // Maintain parity with getBookById: fall back to `_id` when valid ObjectId supplied.
    if (!updatedBook && mongoose.isValidObjectId(id)) {
      updatedBook = await Book.findByIdAndUpdate(
        id,
        { $set: safeUpdate },
        {
          returnDocument: 'after',
          runValidators: true,
          context: 'query'
        }
      );
    }

    return updatedBook ? updatedBook.toJSON() : null;
  } catch (err) {
    throw translateDatabaseError(err, id);
  }
};

// Export only the clean service interface so controllers remain decoupled from Mongoose.
module.exports = {
  getAllBooks,
  getBookById,
  createBook,
  updateBook
};
