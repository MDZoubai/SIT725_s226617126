/**
 * models/book.model.js
 *
 * Model Layer (Mongoose Schema & Model) for the Books catalogue.
 *
 * Defines the MongoDB document structure, strict server-side field-level
 * validation rules, and exact Decimal128 pricing for each book record in the
 * `books` collection.
 *
 * Ethical Software Engineering & Quality Alignment (Week 4):
 *   - Correctness & Product Quality (ACM/IEEE Principle 3): Every field has
 *     domain-appropriate, justifiable server-side validation rules enforced
 *     directly in the Mongoose schema (client-side checks alone are never
 *     trusted).
 *   - Data Integrity & Reliability (Principle 1 & 4): Strict type-checking
 *     setters prevent silent Mongoose type coercion (such as turning booleans
 *     or numbers into strings), `strict: 'throw'` blocks unrecognised fields
 *     at the schema layer, `id` is marked immutable, and `price` uses BSON
 *     Decimal128 to prevent binary floating-point rounding errors.
 *   - Information Hiding & Maintainability: Shared validation constants
 *     (allowed genres, documented write allowlists, and boundary limits) are
 *     encapsulated alongside the model as a single source of truth.
 */

const mongoose = require('mongoose');

// Sentinel returned by strict type-checking setters when a client supplies an
// incompatible JavaScript primitive or structure, forcing a Mongoose CastError
// instead of silent coercion (e.g. coercing `true` to "true" or 1).
const INVALID_TYPE_SENTINEL = Object.freeze({ __invalidType: true });

// Controlled domain vocabulary for book genres.
// Includes all five seeded sample book genres plus standard catalogue categories
// and 'Other', ensuring consistent classification across the catalogue.
const ALLOWED_GENRES = Object.freeze([
  'Science Fiction',
  'Classic',
  'Historical Fiction',
  'Fantasy',
  'Fiction',
  'Non-Fiction',
  'Mystery',
  'Thriller',
  'Biography',
  'History',
  'Science',
  'Technology',
  'Philosophy',
  'Poetry',
  'Romance',
  'Horror',
  'Other'
]);

// Documented fields permitted on safe-write endpoints.
// `currency` is intentionally omitted from write payloads so the server always
// enforces Australian dollars ('AUD').
const CREATE_ALLOWED_FIELDS = Object.freeze([
  'id',
  'title',
  'author',
  'year',
  'genre',
  'summary',
  'price'
]);

const UPDATE_ALLOWED_FIELDS = Object.freeze([
  'title',
  'author',
  'year',
  'genre',
  'summary',
  'price'
]);

// Domain boundaries kept as named constants for readability and maintainability.
const MIN_PUBLICATION_YEAR = 1450; // Movable-type printing press era (Gutenberg)
const MIN_PRICE_AUD = 0.01;        // Strictly positive monetary price in AUD
const MAX_PRICE_AUD = 10000.0;     // Reasonable upper ceiling for catalogue books

/**
 * Strict setter for String schema paths.
 *
 * Allows `undefined` and `null` to flow through to Mongoose's `required`
 * validator, trims valid strings, and converts non-string values (numbers,
 * booleans, arrays, objects) into an uncastable sentinel so Mongoose raises
 * a CastError rather than silently coercing them into strings.
 *
 * @param {*} value - Raw incoming value for a string path.
 * @returns {string|null|undefined|Object} Trimmed string or sentinel.
 */
function strictStringSetter(value) {
  if (value === undefined || value === null) {
    return value;
  }
  if (typeof value !== 'string') {
    return INVALID_TYPE_SENTINEL;
  }
  return value.trim();
}

/**
 * Strict setter for Number schema paths (such as `year`).
 *
 * Rejects strings (e.g. "2020"), booleans (e.g. true), NaN, Infinity, arrays,
 * and plain objects by returning the uncastable sentinel so Mongoose raises
 * a CastError instead of silently coercing them.
 *
 * @param {*} value - Raw incoming value for a numeric path.
 * @returns {number|null|undefined|Object} Finite number or sentinel.
 */
function strictNumberSetter(value) {
  if (value === undefined || value === null) {
    return value;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return INVALID_TYPE_SENTINEL;
  }
  return value;
}

/**
 * Strict setter for the BSON Decimal128 `price` path.
 *
 * Accepts an existing Mongoose Decimal128 instance, a finite JavaScript number,
 * or a trimmed decimal string. Empty strings map to `undefined` so the
 * `required` validator produces a clear missing-value message. Booleans,
 * arrays, objects, NaN, and Infinity map to the uncastable sentinel.
 *
 * @param {*} value - Raw incoming value for the price field.
 * @returns {string|mongoose.Types.Decimal128|null|undefined|Object} Prepared value.
 */
function strictPriceSetter(value) {
  if (value === undefined || value === null) {
    return value;
  }
  if (value instanceof mongoose.Types.Decimal128) {
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return INVALID_TYPE_SENTINEL;
    }
    return value.toString();
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') {
      return undefined;
    }
    return trimmed;
  }
  return INVALID_TYPE_SENTINEL;
}

// Define the Book schema with comprehensive server-side validation rules.
const BookSchema = new mongoose.Schema(
  {
    // Custom string identifier (e.g. 'b1' or 'b1771913528851') used in /api/books/:id.
    // Marked immutable and uniquely indexed to preserve referential integrity.
    id: {
      type: String,
      required: [true, 'Book id is required.'],
      unique: true,
      index: true,
      immutable: true,
      trim: true,
      set: strictStringSetter,
      minlength: [2, 'Book id must be at least 2 characters long.'],
      maxlength: [32, 'Book id must be at most 32 characters long.'],
      match: [
        /^[A-Za-z0-9_-]+$/,
        'Book id may only contain letters, digits, hyphens, and underscores.'
      ]
    },
    title: {
      type: String,
      required: [true, 'Book title is required.'],
      trim: true,
      set: strictStringSetter,
      minlength: [2, 'Book title must be at least 2 characters long.'],
      maxlength: [150, 'Book title must be at most 150 characters long.'],
      validate: [
        {
          validator: (value) => /^[^\x00-\x1F\x7F]+$/.test(value),
          message: 'Book title must not contain control characters.'
        },
        {
          validator: (value) => /[\p{L}\p{N}]/u.test(value),
          message: 'Book title must contain at least one letter or digit.'
        }
      ]
    },
    author: {
      type: String,
      required: [true, 'Book author is required.'],
      trim: true,
      set: strictStringSetter,
      minlength: [2, 'Book author must be at least 2 characters long.'],
      maxlength: [100, 'Book author must be at most 100 characters long.'],
      // Unicode-aware name pattern supports international diacritics (e.g. Charlotte Brontë).
      match: [
        /^[\p{L}][\p{L}\p{M}\s.'’,-]+$/u,
        'Book author must start with a letter and contain only valid name characters.'
      ]
    },
    year: {
      type: Number,
      required: [true, 'Publication year is required.'],
      set: strictNumberSetter,
      min: [
        MIN_PUBLICATION_YEAR,
        `Publication year must be ${MIN_PUBLICATION_YEAR} or later.`
      ],
      validate: [
        {
          validator: (value) => Number.isInteger(value),
          message: 'Publication year must be a whole integer.'
        },
        {
          // Dynamic temporal rule evaluated at write time so the upper bound never goes stale.
          validator: (value) => value <= new Date().getFullYear(),
          message: () =>
            `Publication year cannot be in the future (maximum ${new Date().getFullYear()}).`
        }
      ]
    },
    genre: {
      type: String,
      required: [true, 'Book genre is required.'],
      trim: true,
      set: strictStringSetter,
      enum: {
        values: ALLOWED_GENRES,
        message: `Book genre '{VALUE}' is invalid. Allowed genres: ${ALLOWED_GENRES.join(', ')}.`
      }
    },
    summary: {
      type: String,
      required: [true, 'Book summary is required.'],
      trim: true,
      set: strictStringSetter,
      minlength: [10, 'Book summary must be at least 10 characters long.'],
      maxlength: [1000, 'Book summary must be at most 1000 characters long.'],
      validate: [
        {
          validator: (value) => /^[^\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+$/.test(value),
          message: 'Book summary must not contain unsupported control characters.'
        },
        {
          validator: (value) => /[\p{L}\p{N}]/u.test(value),
          message: 'Book summary must contain readable text.'
        }
      ]
    },
    // Store monetary values in Decimal128 to avoid binary floating-point rounding errors.
    // The getter converts the BSON Decimal128 value to a readable string (e.g. '29.99').
    price: {
      type: mongoose.Schema.Types.Decimal128,
      required: [true, 'Book price (AUD) is required.'],
      set: strictPriceSetter,
      get: (value) => value?.toString(),
      validate: [
        {
          validator: (value) => {
            if (!value) return false;
            const raw = value.toString();
            // Reject scientific notation and more than 2 decimal places (AUD cents precision).
            return /^-?\d+(\.\d{1,2})?$/.test(raw);
          },
          message:
            'Book price must be a standard decimal amount with at most 2 decimal places (AUD cents).'
        },
        {
          validator: (value) => {
            if (!value) return false;
            const numeric = Number(value.toString());
            return (
              Number.isFinite(numeric) &&
              numeric >= MIN_PRICE_AUD &&
              numeric <= MAX_PRICE_AUD
            );
          },
          message: `Book price must be between ${MIN_PRICE_AUD.toFixed(2)} and ${MAX_PRICE_AUD.toFixed(2)} AUD.`
        }
      ]
    },
    // Currency code defaults to Australian dollars ('AUD') and is server-controlled.
    currency: {
      type: String,
      required: [true, 'Currency is required.'],
      default: 'AUD',
      enum: {
        values: ['AUD'],
        message: 'Only AUD currency is supported.'
      },
      trim: true
    }
  },
  {
    // Defence-in-depth: throw a StrictModeError if unknown fields ever reach the model layer.
    strict: 'throw',
    // Apply getters when serialising documents to JSON/plain objects, disable
    // Mongoose's default virtual `id` so our custom `id` field is preserved, and
    // strip the internal `__v` version key from responses.
    toJSON: {
      getters: true,
      virtuals: false,
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      }
    },
    toObject: {
      getters: true,
      virtuals: false,
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      }
    }
  }
);

// Compile the Mongoose Book model backed by the `books` collection.
const Book = mongoose.model('Book', BookSchema);

// Attach shared domain constants onto the model as read-only static properties
// so the service layer can reference a single source of truth.
Book.ALLOWED_GENRES = ALLOWED_GENRES;
Book.CREATE_ALLOWED_FIELDS = CREATE_ALLOWED_FIELDS;
Book.UPDATE_ALLOWED_FIELDS = UPDATE_ALLOWED_FIELDS;
Book.MIN_PUBLICATION_YEAR = MIN_PUBLICATION_YEAR;
Book.MIN_PRICE_AUD = MIN_PRICE_AUD;
Book.MAX_PRICE_AUD = MAX_PRICE_AUD;

module.exports = Book;
