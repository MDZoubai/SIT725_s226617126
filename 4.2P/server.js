// Express server entry point integrating MongoDB via Mongoose and hosting all application logic server-side.
const crypto = require("crypto");
const path = require("path");
const express = require("express");
const mongoose = require("mongoose");

const { connectDatabase, disconnectDatabase } = require("./config/database");
const { Skill, SKILL_CATEGORIES, PROFICIENCY_LEVELS } = require("./models/Skill");
const { User } = require("./models/User");
const { seedDefaultSkillsIfEmpty } = require("./seed");

// Initialise the Express application and determine the listening port.
const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Serve static frontend assets (HTML, CSS, client-side JavaScript, and images) from the public directory.
app.use(express.static(path.join(__dirname, "public")));
// Parse incoming JSON request bodies with a sensible payload limit.
app.use(express.json({ limit: "1mb" }));
// Parse URL-encoded form submissions cleanly.
app.use(express.urlencoded({ extended: false }));

/**
 * Hashes a plaintext password on the server using Node's built-in scrypt algorithm and a random salt.
 * Plaintext passwords are never stored in MongoDB or echoed back to the browser.
 * @param {string} plainPassword - Raw password entered by the user.
 * @returns {string} Salted scrypt hash formatted as `<salt>:<derivedKey>`.
 */
const hashPassword = (plainPassword) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(plainPassword, salt, 64).toString("hex");
  return `${salt}:${derivedKey}`;
};

/**
 * Computes lightweight summary statistics on the server from a list of skill documents.
 * @param {Array<object>} skills - Lean skill documents retrieved from MongoDB.
 * @returns {{ totalSkills: number, masteredCount: number, averageAgeMonths: number }}
 */
const computeSkillStatistics = (skills) => {
  const totalSkills = skills.length;
  if (totalSkills === 0) {
    return { totalSkills: 0, masteredCount: 0, averageAgeMonths: 0 };
  }

  let masteredCount = 0;
  let totalMonths = 0;

  for (const skill of skills) {
    if (skill.proficiencyLevel === "Mastered") {
      masteredCount += 1;
    }
    totalMonths += Number(skill.ageAchievedMonths) || 0;
  }

  return {
    totalSkills,
    masteredCount,
    averageAgeMonths: Number((totalMonths / totalSkills).toFixed(1)),
  };
};

/**
 * Builds a consistent metadata block describing the MongoDB operation executed for a request.
 * @param {string} collection - Target MongoDB collection name.
 * @param {string} operation - Mongoose method invoked on the server.
 * @param {string} detail - Short human-readable summary of the database action.
 * @returns {{ database: string, collection: string, operation: string, detail: string }}
 */
const buildDbActivity = (collection, operation, detail) => ({
  database: mongoose.connection.name || "abodiSkillsDB",
  collection,
  operation,
  detail,
});

/**
 * GET /api/health
 * Reports server availability and the live MongoDB connection state.
 */
app.get("/api/health", (req, res) => {
  const isDatabaseConnected = mongoose.connection.readyState === 1;
  res.status(isDatabaseConnected ? 200 : 503).json({
    statusCode: isDatabaseConnected ? 200 : 503,
    data: {
      server: "running",
      database: isDatabaseConnected ? "connected" : "disconnected",
      databaseName: mongoose.connection.name || "abodiSkillsDB",
    },
    dbActivity: buildDbActivity(
      "system",
      "mongoose.connection.readyState",
      "Checked live MongoDB connection status."
    ),
    message: isDatabaseConnected
      ? "Server and MongoDB are healthy."
      : "Server is running, but MongoDB is disconnected.",
  });
});

/**
 * GET /api/skills
 * Retrieves persisted skills from MongoDB, with optional server-side category filtering.
 * Also returns server-computed statistics and supported metadata options.
 */
app.get("/api/skills", async (req, res) => {
  const requestedCategory =
    typeof req.query.category === "string" ? req.query.category.trim() : "";

  // Build the MongoDB filter object only when a valid specific category is requested.
  const queryFilter = {};
  if (requestedCategory && requestedCategory !== "All") {
    if (!SKILL_CATEGORIES.includes(requestedCategory)) {
      return res.status(400).json({
        statusCode: 400,
        message: "Unsupported skill category filter supplied.",
      });
    }
    queryFilter.category = requestedCategory;
  }

  // Use .lean() for faster read performance when plain JSON objects are sufficient.
  const skills = await Skill.find(queryFilter).sort({ createdAt: 1 }).lean();
  const statistics = computeSkillStatistics(skills);

  const filterDescription = queryFilter.category
    ? `Filtered skills where category = "${queryFilter.category}" (${skills.length} record(s) fetched).`
    : `Fetched all persisted skills (${skills.length} record(s) fetched).`;

  return res.status(200).json({
    statusCode: 200,
    data: skills,
    meta: {
      statistics,
      categories: SKILL_CATEGORIES,
      proficiencyLevels: PROFICIENCY_LEVELS,
    },
    dbActivity: buildDbActivity("skills", "Skill.find().sort().lean()", filterDescription),
    message: "Skills retrieved successfully.",
  });
});

/**
 * GET /api/skills/:id
 * Retrieves a single persisted skill document from MongoDB by its ObjectId.
 * Used to populate the large-format preview and edit modal with live database data.
 */
app.get("/api/skills/:id", async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      statusCode: 400,
      message: "Invalid skill identifier provided.",
    });
  }

  const skill = await Skill.findById(id).lean();
  if (!skill) {
    return res.status(404).json({
      statusCode: 404,
      message: "Skill record not found.",
    });
  }

  return res.status(200).json({
    statusCode: 200,
    data: skill,
    dbActivity: buildDbActivity(
      "skills",
      "Skill.findById().lean()",
      `Fetched skill "${skill.skillName}" for larger view and editing.`
    ),
    message: "Skill retrieved successfully.",
  });
});

/**
 * POST /api/skills
 * Validates and saves a new developmental skill document into MongoDB.
 */
app.post("/api/skills", async (req, res) => {
  const {
    skillName,
    category,
    proficiencyLevel,
    ageAchievedMonths,
    photoPath,
    summary,
  } = req.body;

  // Convert the numeric age field explicitly so form strings are validated accurately.
  const parsedAgeMonths = Number(ageAchievedMonths);
  if (
    ageAchievedMonths === undefined ||
    ageAchievedMonths === "" ||
    Number.isNaN(parsedAgeMonths)
  ) {
    return res.status(400).json({
      statusCode: 400,
      message: "Age achieved (in months) must be a valid number.",
    });
  }

  // Create and persist the validated skill document in MongoDB.
  const createdSkill = await Skill.create({
    skillName,
    category,
    proficiencyLevel,
    ageAchievedMonths: parsedAgeMonths,
    photoPath,
    summary,
  });

  return res.status(201).json({
    statusCode: 201,
    data: createdSkill,
    dbActivity: buildDbActivity(
      "skills",
      "Skill.create()",
      `Inserted new skill "${createdSkill.skillName}" into MongoDB.`
    ),
    message: "Skill added and saved to MongoDB.",
  });
});

/**
 * PUT /api/skills/:id
 * Validates and updates an existing skill document in MongoDB by its ObjectId.
 */
app.put("/api/skills/:id", async (req, res) => {
  const { id } = req.params;

  // Guard against malformed MongoDB ObjectIds before attempting an update.
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      statusCode: 400,
      message: "Invalid skill identifier provided.",
    });
  }

  const {
    skillName,
    category,
    proficiencyLevel,
    ageAchievedMonths,
    photoPath,
    summary,
  } = req.body;

  // Explicitly parse and verify the numeric age field prior to updating MongoDB.
  const parsedAgeMonths = Number(ageAchievedMonths);
  if (
    ageAchievedMonths === undefined ||
    ageAchievedMonths === "" ||
    Number.isNaN(parsedAgeMonths)
  ) {
    return res.status(400).json({
      statusCode: 400,
      message: "Age achieved (in months) must be a valid number.",
    });
  }

  // Run full Mongoose schema validators on the update and return the newly updated document.
  const updatedSkill = await Skill.findByIdAndUpdate(
    id,
    {
      skillName,
      category,
      proficiencyLevel,
      ageAchievedMonths: parsedAgeMonths,
      photoPath,
      summary,
    },
    {
      returnDocument: "after",
      runValidators: true,
    }
  ).lean();

  if (!updatedSkill) {
    return res.status(404).json({
      statusCode: 404,
      message: "Skill record not found.",
    });
  }

  return res.status(200).json({
    statusCode: 200,
    data: updatedSkill,
    dbActivity: buildDbActivity(
      "skills",
      "Skill.findByIdAndUpdate()",
      `Updated skill "${updatedSkill.skillName}" in MongoDB.`
    ),
    message: "Skill updated in MongoDB.",
  });
});

/**
 * DELETE /api/skills/:id
 * Removes a specific skill document from MongoDB by its ObjectId.
 */
app.delete("/api/skills/:id", async (req, res) => {
  const { id } = req.params;

  // Guard against malformed MongoDB ObjectIds before querying the database.
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      statusCode: 400,
      message: "Invalid skill identifier provided.",
    });
  }

  const deletedSkill = await Skill.findByIdAndDelete(id).lean();
  if (!deletedSkill) {
    return res.status(404).json({
      statusCode: 404,
      message: "Skill record not found.",
    });
  }

  return res.status(200).json({
    statusCode: 200,
    data: deletedSkill,
    dbActivity: buildDbActivity(
      "skills",
      "Skill.findByIdAndDelete()",
      `Deleted skill "${deletedSkill.skillName}" from MongoDB.`
    ),
    message: "Skill deleted from MongoDB.",
  });
});

/**
 * GET /api/users
 * Retrieves all registered supporters from MongoDB (password hashes are automatically excluded).
 */
app.get("/api/users", async (req, res) => {
  const users = await User.find({}).sort({ createdAt: -1 }).lean();

  return res.status(200).json({
    statusCode: 200,
    data: users,
    dbActivity: buildDbActivity(
      "users",
      "User.find().sort().lean()",
      `Fetched ${users.length} registered supporter record(s) with password hashes excluded.`
    ),
    message: "Supporters retrieved successfully.",
  });
});

/**
 * POST /api/users
 * Migrates user registration to the server: validates fields, hashes the password securely,
 * and persists the supporter record in MongoDB.
 */
app.post("/api/users", async (req, res) => {
  const { firstName, lastName, email, password, favouriteSkill } = req.body;

  // Enforce a sensible minimum password length on the server before hashing.
  if (typeof password !== "string" || password.trim().length < 6) {
    return res.status(400).json({
      statusCode: 400,
      message: "Password must be at least 6 characters long.",
    });
  }

  const createdUser = await User.create({
    firstName,
    lastName,
    email,
    passwordHash: hashPassword(password),
    favouriteSkill: favouriteSkill && favouriteSkill.trim() ? favouriteSkill.trim() : "Driving",
  });

  // Return only safe public attributes to the client (never expose passwordHash).
  const safeUser = {
    _id: createdUser._id,
    firstName: createdUser.firstName,
    lastName: createdUser.lastName,
    email: createdUser.email,
    favouriteSkill: createdUser.favouriteSkill,
    createdAt: createdUser.createdAt,
  };

  return res.status(201).json({
    statusCode: 201,
    data: safeUser,
    dbActivity: buildDbActivity(
      "users",
      "User.create()",
      `Salted and hashed password server-side, then inserted supporter "${safeUser.firstName} ${safeUser.lastName}".`
    ),
    message: "Supporter registered and saved to MongoDB.",
  });
});

/**
 * DELETE /api/users/:id
 * Removes a registered supporter record from MongoDB by its ObjectId.
 */
app.delete("/api/users/:id", async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      statusCode: 400,
      message: "Invalid supporter identifier provided.",
    });
  }

  const deletedUser = await User.findByIdAndDelete(id).lean();
  if (!deletedUser) {
    return res.status(404).json({
      statusCode: 404,
      message: "Supporter record not found.",
    });
  }

  return res.status(200).json({
    statusCode: 200,
    data: {
      _id: deletedUser._id,
      firstName: deletedUser.firstName,
      lastName: deletedUser.lastName,
      email: deletedUser.email,
    },
    dbActivity: buildDbActivity(
      "users",
      "User.findByIdAndDelete()",
      `Removed supporter "${deletedUser.firstName} ${deletedUser.lastName}" from MongoDB.`
    ),
    message: "Supporter removed from MongoDB.",
  });
});

/**
 * Centralised Express error-handling middleware.
 * Translates Mongoose validation, duplicate-key, and JSON parsing errors into clean HTTP responses.
 */
app.use((error, req, res, next) => {
  // Handle malformed JSON request bodies sent by a client.
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      statusCode: 400,
      message: "Request body contains invalid JSON.",
    });
  }

  // Handle Mongoose schema validation failures by surfacing clear field-level messages.
  if (error.name === "ValidationError") {
    const validationMessages = Object.values(error.errors).map((item) => item.message);
    return res.status(400).json({
      statusCode: 400,
      message: validationMessages.join(" "),
    });
  }

  // Handle MongoDB unique index violations (for example, duplicate supporter emails).
  if (error.code === 11000) {
    return res.status(409).json({
      statusCode: 409,
      message: "A supporter with that email address is already registered.",
    });
  }

  // Handle invalid ObjectId casts that reach the error middleware.
  if (error.name === "CastError") {
    return res.status(400).json({
      statusCode: 400,
      message: "An invalid identifier format was supplied.",
    });
  }

  console.error("Unhandled server error:", error);
  return res.status(500).json({
    statusCode: 500,
    message: "An unexpected server error occurred. Please try again later.",
  });
});

/**
 * Connects to MongoDB, seeds initial sample skills if needed, and starts the HTTP server.
 */
const startServer = async () => {
  await connectDatabase();
  await seedDefaultSkillsIfEmpty();

  const server = app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });

  // Gracefully close HTTP connections and MongoDB when terminating the process.
  const shutdown = async (signal) => {
    console.log(`Received ${signal}. Shutting down server cleanly...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
};

// Only bind the port automatically when this module is launched directly.
if (require.main === module) {
  startServer().catch((error) => {
    console.error("Unable to start server:", error.message);
    process.exit(1);
  });
}

module.exports = {
  app,
  startServer,
};
