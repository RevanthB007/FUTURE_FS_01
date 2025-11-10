// mongodb-setup.js - Complete MongoDB Configuration

const mongoose = require('mongoose');

// ============= MONGODB CONNECTION =============
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/portfolio', {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('✅ MongoDB Connected Successfully');
  } catch (error) {
    console.error('❌ MongoDB Connection Error:', error);
    process.exit(1);
  }
};

// ============= SCHEMAS & MODELS =============

// 1. Contact Schema (for contact form submissions)
const ContactSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    trim: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
  },
  message: {
    type: String,
    required: [true, 'Message is required'],
    trim: true,
    maxlength: [2000, 'Message cannot exceed 2000 characters']
  },
  status: {
    type: String,
    enum: ['new', 'read', 'replied'],
    default: 'new'
  },
  ipAddress: String,
  userAgent: String,
  submittedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for faster queries
ContactSchema.index({ submittedAt: -1 });
ContactSchema.index({ status: 1 });

const Contact = mongoose.model('Contact', ContactSchema);

// 2. Project Schema
const ProjectSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Project title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true
  },
  longDescription: {
    type: String,
    trim: true
  },
  tech: [{
    type: String,
    trim: true
  }],
  category: {
    type: String,
    enum: ['web', 'mobile', 'desktop', 'api', 'other'],
    default: 'web'
  },
  link: {
    type: String,
    trim: true
  },
  github: {
    type: String,
    trim: true
  },
  image: {
    type: String,
    trim: true
  },
  images: [{
    type: String
  }],
  featured: {
    type: Boolean,
    default: false
  },
  priority: {
    type: Number,
    default: 0
  },
  views: {
    type: Number,
    default: 0
  },
  likes: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'archived'],
    default: 'published'
  }
}, {
  timestamps: true
});

// Indexes
ProjectSchema.index({ slug: 1 });
ProjectSchema.index({ featured: 1, priority: -1 });
ProjectSchema.index({ status: 1, createdAt: -1 });

// Auto-generate slug from title
ProjectSchema.pre('save', function(next) {
  if (this.isModified('title') && !this.slug) {
    this.slug = this.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
  next();
});

const Project = mongoose.model('Project', ProjectSchema);

// 3. Blog Post Schema
const BlogSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Blog title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  content: {
    type: String,
    required: [true, 'Content is required']
  },
  excerpt: {
    type: String,
    trim: true,
    maxlength: [300, 'Excerpt cannot exceed 300 characters']
  },
  author: {
    type: String,
    default: 'Your Name',
    trim: true
  },
  authorBio: {
    type: String,
    trim: true
  },
  coverImage: {
    type: String,
    trim: true
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  category: {
    type: String,
    enum: ['technology', 'tutorial', 'personal', 'news', 'other'],
    default: 'technology'
  },
  published: {
    type: Boolean,
    default: false
  },
  publishedAt: {
    type: Date
  },
  views: {
    type: Number,
    default: 0
  },
  likes: {
    type: Number,
    default: 0
  },
  readTime: {
    type: Number, // in minutes
    default: 5
  },
  featured: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes
BlogSchema.index({ slug: 1 });
BlogSchema.index({ published: 1, publishedAt: -1 });
BlogSchema.index({ tags: 1 });
BlogSchema.index({ category: 1 });

// Auto-generate slug and calculate read time
BlogSchema.pre('save', function(next) {
  // Generate slug
  if (this.isModified('title') && !this.slug) {
    this.slug = this.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
  
  // Calculate read time (average 200 words per minute)
  if (this.isModified('content')) {
    const wordCount = this.content.split(/\s+/).length;
    this.readTime = Math.ceil(wordCount / 200);
  }
  
  // Set publishedAt when publishing
  if (this.isModified('published') && this.published && !this.publishedAt) {
    this.publishedAt = new Date();
  }
  
  next();
});

const Blog = mongoose.model('Blog', BlogSchema);

// 4. Skills Schema
const SkillSchema = new mongoose.Schema({
  category: {
    type: String,
    required: true,
    trim: true
  },
  skillName: {
    type: String,
    required: true,
    trim: true
  },
  proficiency: {
    type: Number,
    min: 0,
    max: 100,
    default: 50
  },
  icon: {
    type: String,
    trim: true
  },
  displayOrder: {
    type: Number,
    default: 0
  },
  yearsOfExperience: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

SkillSchema.index({ category: 1, displayOrder: 1 });

const Skill = mongoose.model('Skill', SkillSchema);

// 5. Testimonials Schema (Optional)
const TestimonialSchema = new mongoose.Schema({
  clientName: {
    type: String,
    required: true,
    trim: true
  },
  company: {
    type: String,
    trim: true
  },
  position: {
    type: String,
    trim: true
  },
  testimonial: {
    type: String,
    required: true,
    trim: true
  },
  rating: {
    type: Number,
    min: 1,
    max: 5,
    default: 5
  },
  avatar: {
    type: String,
    trim: true
  },
  projectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  approved: {
    type: Boolean,
    default: false
  },
  featured: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

TestimonialSchema.index({ approved: 1, featured: 1 });

const Testimonial = mongoose.model('Testimonial', TestimonialSchema);

// 6. Analytics Schema (Track page views, clicks, etc.)
const AnalyticsSchema = new mongoose.Schema({
  eventType: {
    type: String,
    enum: ['page_view', 'project_view', 'blog_view', 'contact_click', 'download_resume'],
    required: true
  },
  referenceId: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'referenceModel'
  },
  referenceModel: {
    type: String,
    enum: ['Project', 'Blog']
  },
  ipAddress: String,
  userAgent: String,
  country: String,
  city: String,
  timestamp: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

AnalyticsSchema.index({ eventType: 1, timestamp: -1 });
AnalyticsSchema.index({ referenceId: 1, eventType: 1 });

const Analytics = mongoose.model('Analytics', AnalyticsSchema);

// 7. Newsletter Subscribers Schema (Optional)
const SubscriberSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
  },
  name: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['active', 'unsubscribed'],
    default: 'active'
  },
  subscribedAt: {
    type: Date,
    default: Date.now
  },
  unsubscribedAt: Date
}, {
  timestamps: true
});

SubscriberSchema.index({ email: 1 });
SubscriberSchema.index({ status: 1 });

const Subscriber = mongoose.model('Subscriber', SubscriberSchema);

// ============= HELPER FUNCTIONS =============

// Seed initial data (run once)
const seedDatabase = async () => {
  try {
    // Check if data already exists
    const projectCount = await Project.countDocuments();
    
    if (projectCount === 0) {
      // Seed sample projects
      await Project.insertMany([
        {
          title: 'E-Commerce Platform',
          description: 'Full-stack online shopping platform with payment integration',
          tech: ['React', 'Node.js', 'MongoDB', 'Stripe'],
          link: 'https://example.com',
          github: 'https://github.com/username/project',
          featured: true,
          priority: 1,
          status: 'published'
        },
        {
          title: 'Task Management App',
          description: 'Collaborative project management tool with real-time updates',
          tech: ['React', 'Express', 'PostgreSQL', 'Socket.io'],
          link: 'https://example.com',
          github: 'https://github.com/username/project',
          featured: true,
          priority: 2,
          status: 'published'
        }
      ]);
      
      // Seed sample skills
      await Skill.insertMany([
        { category: 'Frontend', skillName: 'React.js', proficiency: 90, displayOrder: 1 },
        { category: 'Frontend', skillName: 'HTML5', proficiency: 95, displayOrder: 2 },
        { category: 'Frontend', skillName: 'CSS3', proficiency: 90, displayOrder: 3 },
        { category: 'Backend', skillName: 'Node.js', proficiency: 85, displayOrder: 1 },
        { category: 'Backend', skillName: 'Express.js', proficiency: 85, displayOrder: 2 },
        { category: 'Database', skillName: 'MongoDB', proficiency: 80, displayOrder: 1 },
        { category: 'Database', skillName: 'MySQL', proficiency: 75, displayOrder: 2 }
      ]);
      
      console.log('✅ Database seeded with sample data');
    }
  } catch (error) {
    console.error('❌ Error seeding database:', error);
  }
};

// Export everything
module.exports = {
  connectDB,
  Contact,
  Project,
  Blog,
  Skill,
  Testimonial,
  Analytics,
  Subscriber,
  seedDatabase
};