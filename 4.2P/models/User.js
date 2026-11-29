// Mongoose model representing a registered supporter persisted in MongoDB.
const mongoose = require("mongoose");

// Regular expression for basic email structure validation.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Define the User schema so supporter registrations are validated and stored securely on the server.
const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, "First name is required."],
      trim: true,
      minlength: [1, "First name cannot be empty."],
      maxlength: [60, "First name must not exceed 60 characters."],
    },
    lastName: {
      type: String,
      required: [true, "Last name is required."],
      trim: true,
      minlength: [1, "Last name cannot be empty."],
      maxlength: [60, "Last name must not exceed 60 characters."],
    },
    email: {
      type: String,
      required: [true, "Email address is required."],
      unique: true,
      lowercase: true,
      trim: true,
      match: [EMAIL_PATTERN, "Please provide a valid email address."],
    },
    passwordHash: {
      type: String,
      required: [true, "Password hash is required."],
      // Exclude password hashes from standard query results by default for security.
      select: false,
    },
    favouriteSkill: {
      type: String,
      trim: true,
      maxlength: [80, "Favourite skill must not exceed 80 characters."],
      default: "Driving",
    },
  },
  {
    // Automatically store createdAt and updatedAt fields for each supporter document.
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);

module.exports = {
  User,
};
