# SIT725 Task 4.2P — Abodi's Skills Tracker (MongoDB & Mongoose)

This project upgrades the Task 3.2P web application into a practical full-stack Node.js and Express application backed by **MongoDB** and **Mongoose**, with all data management, validation, filtering, password hashing, and summary calculations migrated to the server.

## Key Features & Customisations

- **Custom MongoDB Database (`abodiSkillsDB`)**: Configurable via `MONGODB_URI` (defaults to `mongodb://127.0.0.1:27017/abodiSkillsDB`).
- **Custom Domain Schema (`Skill`)**: Persists Abodi's developmental skills using original fields (`skillName`, `category`, `proficiencyLevel`, `ageAchievedMonths`, `photoPath`, `summary`, and automatic timestamps).
- **Server-Side Supporter Registration (`User`)**: Migrates the user modal from client-only DOM manipulation to MongoDB persistence (`firstName`, `lastName`, `email`, `favouriteSkill`, and salted `scrypt` password hashes excluded from API responses).
- **Server-Side Filtering & Statistics**: `GET /api/skills` supports category filtering (`?category=...`) and computes summary statistics (total skills, mastered count, and average age achieved) on the server.
- **Idempotent Seeding (`seed.js`)**: Automatically seeds Abodi's sample skills (`Driving`, `Clapping`, `Swinging`) on first startup when the collection is empty, and can also be run manually via `npm run seed`.

## Project Structure

```text
4.2P/
├── config/
│   └── database.js        # Mongoose connection and graceful disconnect helpers
├── models/
│   ├── Skill.js           # Custom Skill Mongoose schema and validation rules
│   └── User.js            # Supporter Mongoose schema with secure password handling
├── public/
│   ├── css/styles.css     # Responsive Materialize overrides and custom styling
│   ├── images/            # Local image assets for Abodi's skills
│   ├── js/scripts.js      # Fetch API client communicating with the Express server
│   └── index.html         # Frontend UI (no hardcoded skill cards)
├── seed.js                # Sample dataset and idempotent MongoDB seeding script
├── server.js              # Express server, REST API routes, and error middleware
└── package.json           # Dependencies and npm scripts
```

## Prerequisites

- **Node.js** (v18 or later recommended)
- **MongoDB** running locally on port `27017` (or a custom connection string supplied via `MONGODB_URI`)

## Running the Application

1. Install dependencies:
   ```bash
   npm install
   ```
2. (Optional) Run the standalone seed script manually:
   ```bash
   npm run seed
   ```
3. Start the Express server (which also seeds sample skills automatically if the collection is empty):
   ```bash
   npm start
   ```
4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Reports server and MongoDB connection status |
| `GET` | `/api/skills` | Lists all skills (optional `?category=` filter) with server-computed statistics |
| `GET` | `/api/skills/:id` | Retrieves a single skill document by its MongoDB ObjectId for large-format viewing and editing |
| `POST` | `/api/skills` | Validates and saves a new skill document to MongoDB |
| `PUT` | `/api/skills/:id` | Validates and updates an existing skill document in MongoDB |
| `DELETE` | `/api/skills/:id` | Removes a skill document by its MongoDB ObjectId |
| `GET` | `/api/users` | Lists all registered supporters (password hashes excluded) |
| `POST` | `/api/users` | Validates, hashes password, and saves a supporter to MongoDB |
| `DELETE` | `/api/users/:id` | Removes a supporter document by its MongoDB ObjectId |
