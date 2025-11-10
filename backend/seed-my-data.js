const { connectDB, Project } = require('./mongodb-setup');

const myProjects = [
  {
    title: "E-Commerce Platform",
    description: "Full-stack online shopping platform with payment integration, inventory management, and admin dashboard.",
    tech: ["React", "Node.js", "MongoDB", "Stripe"],
    link: "#",
    github: "#",
    featured: true,
    status: "published"
  },
  {
    title: "Task Management App",
    description: "Collaborative project management tool with real-time updates, team chat, and analytics dashboard.",
    tech: ["React", "Express", "PostgreSQL", "Socket.io"],
    link: "#",
    github: "#",
    featured: true,
    status: "published"
  },
  {
    title: "Weather Dashboard",
    description: "Interactive weather application with location-based forecasts, historical data, and beautiful visualizations.",
    tech: ["React", "API Integration", "Chart.js"],
    link: "#",
    github: "#",
    featured: true,
    status: "published"
  }
];

const seedMyData = async () => {
  try {
    await connectDB();
    await Project.deleteMany({});
    await Project.insertMany(myProjects);
    console.log('Projects seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding data:', error);
    process.exit(1);
  }
};

seedMyData();