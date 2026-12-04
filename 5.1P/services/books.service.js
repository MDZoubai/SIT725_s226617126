/**
 * services/books.service.js
 *
 * Service Layer (Data Access) for the Books catalogue.
 *
 * In our MVC architecture, the service layer encapsulates direct data access
 * so that controllers (controllers/books.controller.js) never need to know
 * where or how the data is stored. At present, the books are held in an
 * in-memory JavaScript array; later, this file can be swapped to query a
 * database (such as MongoDB via Mongoose) without modifying routes or
 * controllers.
 */

// Exact in-memory dataset of five books for the read-only Books catalogue.
// Each book object conforms to the required schema:
// { id: string, title: string, author: string, year: number, genre: string, summary: string }
const books = [
  {
    id: 'b1',
    title: 'The Three-Body Problem',
    author: 'Liu Cixin',
    year: 2008,
    genre: 'Science Fiction',
    summary:
      "The Three-Body Problem is the first novel in the Remembrance of Earth's Past trilogy. The series portrays a fictional past, present, and future wherein Earth encounters an alien civilization from a nearby system of three Sun-like stars orbiting one another, a representative example of the three-body problem in orbital mechanics."
  },
  {
    id: 'b2',
    title: 'Jane Eyre',
    author: 'Charlotte Brontë',
    year: 1847,
    genre: 'Classic',
    summary:
      'An orphaned governess confronts class, morality, and love at Thornfield Hall, uncovering Mr. Rochester’s secret and forging her own independence.'
  },
  {
    id: 'b3',
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    year: 1813,
    genre: 'Classic',
    summary:
      'Elizabeth Bennet and Mr. Darcy navigate pride, misjudgement, and social expectations in a sharp study of manners and marriage.'
  },
  {
    id: 'b4',
    title: 'The English Patient',
    author: 'Michael Ondaatje',
    year: 1992,
    genre: 'Historical Fiction',
    summary:
      'In a ruined Italian villa at the end of WWII, four strangers with intersecting pasts confront memory, identity, and loss.'
  },
  {
    id: 'b5',
    title: 'Small Gods',
    author: 'Terry Pratchett',
    year: 1992,
    genre: 'Fantasy',
    summary:
      'In Omnia, the god Om returns as a tortoise, and novice Brutha must confront dogma, empire, and the nature of belief.'
  }
];

/**
 * Retrieves all books from the in-memory catalogue.
 *
 * Called by: controllers/books.controller.js -> getAllBooks()
 * Returns a shallow copy of the books array to prevent callers from
 * accidentally mutating the underlying in-memory store.
 *
 * @returns {Array<Object>} List of all book records.
 */
const getAllBooks = () => {
  return [...books];
};

/**
 * Retrieves a single book matching the specified string identifier.
 *
 * Called by: controllers/books.controller.js -> getBookById()
 * Searches the in-memory array strictly by `book.id`. Returns the matching
 * book object, or `undefined` if no book has that identifier.
 *
 * @param {string} id - The unique book identifier (for example, 'b1').
 * @returns {Object|undefined} The matching book object, or undefined if absent.
 */
const getBookById = (id) => {
  return books.find((book) => book.id === id);
};

// Export only the data-access functions so controllers interact with the
// books collection exclusively through this clean service interface.
module.exports = {
  getAllBooks,
  getBookById
};
