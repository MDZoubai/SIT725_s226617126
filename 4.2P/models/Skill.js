// Mongoose model representing one of Abodi's developmental skills persisted in MongoDB.
const mongoose = require("mongoose");

// Permitted skill categories used for server-side validation and UI filtering.
const SKILL_CATEGORIES = [
  "Motor Skills",
  "Coordination",
  "Outdoor Play",
  "Communication",
  "Creativity",
];

// Permitted proficiency stages used to track Abodi's progress.
const PROFICIENCY_LEVELS = ["Beginner", "Developing", "Confident", "Mastered"];

/**
 * Validates that a photo path is either a safe local image path or an HTTP(S) URL.
 * Rejects dangerous protocols such as javascript: to prevent XSS attacks.
 * @param {string} value - Candidate image path or URL.
 * @returns {boolean} True when the image path is safe to render.
 */
const isValidPhotoPath = (value) => {
  if (typeof value !== "string") {
    return false;
  }

  const trimmed = value.trim();
  const isLocalImage = /^images\/[a-zA-Z0-9._/-]+$/.test(trimmed) && !trimmed.includes("..");
  const isHttpUrl = /^https?:\/\/[^\s]+$/i.test(trimmed);
  return isLocalImage || isHttpUrl;
};

// Define the Skill schema with custom domain fields, strict validation, and automatic timestamps.
const skillSchema = new mongoose.Schema(
  {
    skillName: {
      type: String,
      required: [true, "Skill name is required."],
      trim: true,
      minlength: [2, "Skill name must be at least 2 characters long."],
      maxlength: [80, "Skill name must not exceed 80 characters."],
    },
    category: {
      type: String,
      required: [true, "Skill category is required."],
      trim: true,
      enum: {
        values: SKILL_CATEGORIES,
        message: "Category must be one of the supported skill categories.",
      },
    },
    proficiencyLevel: {
      type: String,
      required: [true, "Proficiency level is required."],
      trim: true,
      enum: {
        values: PROFICIENCY_LEVELS,
        message: "Proficiency level must be Beginner, Developing, Confident, or Mastered.",
      },
    },
    ageAchievedMonths: {
      type: Number,
      required: [true, "Age achieved (in months) is required."],
      min: [0, "Age achieved cannot be negative."],
      max: [240, "Age achieved must be 240 months or fewer."],
    },
    photoPath: {
      type: String,
      required: [true, "Photo path is required."],
      trim: true,
      validate: {
        validator: isValidPhotoPath,
        message: "Photo path must be a valid local images/... path or an HTTP(S) URL.",
      },
    },
    summary: {
      type: String,
      required: [true, "Skill summary is required."],
      trim: true,
      minlength: [5, "Skill summary must be at least 5 characters long."],
      maxlength: [500, "Skill summary must not exceed 500 characters."],
    },
  },
  {
    // Automatically store createdAt and updatedAt fields for each skill document.
    timestamps: true,
  }
);

// Index category and creation date to optimise filtered and chronological queries.
skillSchema.index({ category: 1, createdAt: 1 });

const Skill = mongoose.model("Skill", skillSchema);

module.exports = {
  Skill,
  SKILL_CATEGORIES,
  PROFICIENCY_LEVELS,
  isValidPhotoPath,
};
