/**
 * models/book.model.js
 *
 * Model Layer (Mongoose Schema & Model) for the Books catalogue.
 *
 * Defines the MongoDB document structure and data types for each book record,
 * following the Week 5 Prac MVC + Database pattern. In addition to the original
 * 5.1P fields (`id`, `title`, `author`, `year`, `genre`, `summary`), this schema
 * stores each book's Australian dollar price using BSON `Decimal128` for exact
 * monetary precision, with a getter that serialises the decimal to a string for
 * JSON API responses.
 */

const mongoose = require('mongoose');

// Define the Book schema with validation rules and Decimal128 pricing.
const BookSchema = new mongoose.Schema(
  {
    // Custom string identifier (for example, 'b1') used by GET /api/books/:id.
    id: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    author: {
      type: String,
      required: true,
      trim: true
    },
    year: {
      type: Number,
      required: true
    },
    genre: {
      type: String,
      required: true,
      trim: true
    },
    summary: {
      type: String,
      required: true,
      trim: true
    },
    // Store monetary values in Decimal128 to avoid binary floating-point rounding errors.
    // The getter converts the BSON Decimal128 value to a readable string (e.g. '29.99').
    price: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      get: (value) => value?.toString()
    },
    // Currency code defaults to Australian dollars ('AUD').
    currency: {
      type: String,
      required: true,
      default: 'AUD',
      trim: true
    }
  },
  {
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

// Compile and export the Mongoose Book model backed by the `books` collection.
module.exports = mongoose.model('Book', BookSchema);
