/**
 * controllers/index.js
 *
 * Central entry point (barrel module) for the `controllers/` directory.
 *
 * Following the Week 5 Prac MVC pattern, Node.js automatically resolves
 * `require('../controllers')` to this `index.js` file. This keeps import paths
 * in route files (such as routes/books.routes.js) concise and organised, and
 * makes it straightforward to register additional controllers as the
 * application grows.
 */

module.exports = {
  // Expose the Books controller under a descriptive key for route files.
  booksController: require('./books.controller')
};
