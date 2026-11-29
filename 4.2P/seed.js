// Standalone and reusable seeding script to populate MongoDB with Abodi's sample skills.
const { connectDatabase, disconnectDatabase } = require("./config/database");
const { Skill } = require("./models/Skill");

// Original sample dataset tailored specifically to Abodi's skills and local image assets.
const SAMPLE_SKILLS = [
  {
    skillName: "Driving",
    category: "Motor Skills",
    proficiencyLevel: "Confident",
    ageAchievedMonths: 18,
    photoPath: "images/livedemo.jpeg",
    summary:
      "Abodi steers his ride-on car with impressive control and loves cruising around the driveway with a big smile.",
  },
  {
    skillName: "Clapping",
    category: "Coordination",
    proficiencyLevel: "Mastered",
    ageAchievedMonths: 10,
    photoPath: "images/clapping.jpeg",
    summary:
      "Abodi claps enthusiastically in rhythm whenever music plays or the family celebrates a new milestone.",
  },
  {
    skillName: "Swinging",
    category: "Outdoor Play",
    proficiencyLevel: "Developing",
    ageAchievedMonths: 15,
    photoPath: "images/swinging.jpeg",
    summary:
      "Abodi enjoys swinging high at the local park while gripping the chains tightly and laughing with excitement.",
  },
];

/**
 * Inserts the default sample skills only when the skills collection is currently empty.
 * This ensures a smooth first-run experience without overwriting user-created records.
 * @returns {Promise<number>} The number of documents inserted.
 */
const seedDefaultSkillsIfEmpty = async () => {
  const existingCount = await Skill.estimatedDocumentCount();
  if (existingCount > 0) {
    return 0;
  }

  const inserted = await Skill.insertMany(SAMPLE_SKILLS);
  console.log(`Seeded ${inserted.length} initial skill records into MongoDB.`);
  return inserted.length;
};

/**
 * Ensures every sample skill exists in MongoDB when running `npm run seed` manually.
 * Uses upsert behaviour so repeated runs remain idempotent and never create duplicates.
 * @returns {Promise<number>} The number of newly created sample records.
 */
const runManualSeed = async () => {
  await connectDatabase();

  let newlyCreatedCount = 0;

  for (const sampleSkill of SAMPLE_SKILLS) {
    const result = await Skill.updateOne(
      { skillName: sampleSkill.skillName },
      { $setOnInsert: sampleSkill },
      { upsert: true }
    );

    if (result.upsertedCount > 0) {
      newlyCreatedCount += 1;
    }
  }

  console.log(
    `Manual seed complete. Inserted ${newlyCreatedCount} new sample skill(s); ${SAMPLE_SKILLS.length} sample skill(s) verified in MongoDB.`
  );

  await disconnectDatabase();
  return newlyCreatedCount;
};

// Execute the manual seeder only when this file is run directly via `node seed.js`.
if (require.main === module) {
  runManualSeed().catch(async (error) => {
    console.error("Failed to seed MongoDB:", error.message);
    await disconnectDatabase();
    process.exit(1);
  });
}

module.exports = {
  SAMPLE_SKILLS,
  seedDefaultSkillsIfEmpty,
};
