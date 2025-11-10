const { connectDB, Project, Skill, seedDatabase } = require('./mongodb-setup');

const seed = async () => {
  await connectDB();
  await seedDatabase();
  console.log('✅ Database seeded successfully');
  process.exit(0);
};

seed();