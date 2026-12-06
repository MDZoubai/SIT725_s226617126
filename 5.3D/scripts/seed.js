/**
 * scripts/seed.js
 *
 * Standalone Database Seeding Script for the Books Catalogue.
 *
 * Connects to the local MongoDB `booksDB` database (matching the hardcoded URI
 * in server.js), ensures a unique index on `id`, clears any existing book
 * documents so the script can be re-run safely without duplicates, and inserts
 * the five books from Task 5.1P with their Australian dollar (AUD) prices
 * stored as MongoDB Decimal128 values.
 *
 * Usage (from the 5.2C directory):
 *   node scripts/seed.js
 *   or: npm run seed
 */

const mongoose = require('mongoose');
const Book = require('../models/book.model');

// Hardcoded local MongoDB connection URI — must match the database name in server.js.
const MONGO_URI = 'mongodb://localhost:27017/booksDB';

// Five seed books carried over from Task 5.1P, extended with AUD prices.
// String decimal literals are cast by Mongoose into BSON Decimal128 on insert.
const sampleBooks = [
  {
    id: 'b1',
    title: 'The Three-Body Problem',
    author: 'Liu Cixin',
    year: 2008,
    genre: 'Science Fiction',
    summary:
      "The Three-Body Problem is the first novel in the Remembrance of Earth's Past trilogy. The series portrays a fictional past, present, and future wherein Earth encounters an alien civilisation from a nearby system of three Sun-like stars orbiting one another, a representative example of the three-body problem in orbital mechanics.",
    price: '29.99',
    currency: 'AUD'
  },
  {
    id: 'b2',
    title: 'Jane Eyre',
    author: 'Charlotte Brontë',
    year: 1847,
    genre: 'Classic',
    summary:
      'An orphaned governess confronts class, morality, and love at Thornfield Hall, uncovering Mr. Rochester’s secret and forging her own independence.',
    price: '22.00',
    currency: 'AUD'
  },
  {
    id: 'b3',
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    year: 1813,
    genre: 'Classic',
    summary:
      'Elizabeth Bennet and Mr. Darcy navigate pride, misjudgement, and social expectations in a sharp study of manners and marriage.',
    price: '22.00',
    currency: 'AUD'
  },
  {
    id: 'b4',
    title: 'The English Patient',
    author: 'Michael Ondaatje',
    year: 1992,
    genre: 'Historical Fiction',
    summary:
      'In a ruined Italian villa at the end of WWII, four strangers with intersecting pasts confront memory, identity, and loss.',
    price: '25.39',
    currency: 'AUD'
  },
  {
    id: 'b5',
    title: 'Small Gods',
    author: 'Terry Pratchett',
    year: 1992,
    genre: 'Fantasy',
    summary:
      'In Omnia, the god Om returns as a tortoise, and novice Brutha must confront dogma, empire, and the nature of belief.',
    price: '31.99',
    currency: 'AUD'
  }
];

/**
 * Connects to MongoDB, resets the `books` collection, inserts all seed records,
 * and closes the connection cleanly when finished.
 */
async function seedDatabase() {
  let exitCode = 0;

  try {
    // Establish connection to the local MongoDB instance before running queries.
    await mongoose.connect(MONGO_URI);
    console.log(`Connected to MongoDB at ${MONGO_URI}`);

    // Ensure the unique index on the custom `id` field exists in MongoDB.
    await Book.collection.createIndex({ id: 1 }, { unique: true });

    // Clear existing records and insert the five seed books in a clean state.
    await Book.deleteMany({});
    await Book.insertMany(sampleBooks);

    console.log(`Seeded ${sampleBooks.length} books into booksDB successfully.`);
  } catch (err) {
    console.error('Database seeding failed:', err.message);
    exitCode = 1;
  } finally {
    // Always close the Mongoose connection so the Node process terminates cleanly.
    await mongoose.connection.close();
    process.exit(exitCode);
  }
}

// Execute the seeding workflow immediately when run as a script.
seedDatabase();
