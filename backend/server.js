// server.js - Main Express Server with MongoDB
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const nodemailer = require('nodemailer');
require('dotenv').config();

// Import MongoDB models
const {
  connectDB,
  Contact,
  Project,
  Blog,
  Skill,
  Testimonial,
  Analytics,
  Subscriber
} = require('./mongodb-setup');

const app = express();
const PORT = process.env.PORT || 5000;

// ============= MIDDLEWARE =============
app.use(helmet()); // Security headers
app.use(compression()); // Compress responses
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Contact form specific rate limit (stricter)
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 submissions per hour per IP
  message: 'Too many contact form submissions. Please try again later.'
});

// ============= EMAIL CONFIGURATION =============
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Verify email configuration
transporter.verify((error, success) => {
  if (error) {
    console.log('❌ Email configuration error:', error);
  } else {
    console.log('✅ Email server is ready');
  }
});

// ============= API ROUTES =============

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date(),
    uptime: process.uptime()
  });
});

// ===== CONTACT ROUTES =====

// Submit Contact Form
app.post('/api/contact', 
  contactLimiter,
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('message').trim().notEmpty().withMessage('Message is required').isLength({ max: 2000 })
  ],
  async (req, res) => {
    try {
      // Validate input
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { name, email, message } = req.body;

      // Save to database
      const contact = new Contact({
        name,
        email,
        message,
        ipAddress: req.ip,
        userAgent: req.get('user-agent')
      });
      await contact.save();

      // Send notification email to admin
      const adminMailOptions = {
        from: process.env.EMAIL_USER,
        to: process.env.ADMIN_EMAIL || process.env.EMAIL_USER,
        subject: `New Contact Form Submission from ${name}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #3b82f6;">New Contact Form Submission</h2>
            <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <p><strong>Name:</strong> ${name}</p>
              <p><strong>Email:</strong> ${email}</p>
              <p><strong>Message:</strong></p>
              <p style="white-space: pre-wrap;">${message}</p>
            </div>
            <p style="color: #6b7280; font-size: 12px;">Submitted at: ${new Date().toLocaleString()}</p>
          </div>
        `
      };

      await transporter.sendMail(adminMailOptions);

      // Send confirmation email to user
      const userMailOptions = {
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'Thank you for contacting me!',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #3b82f6;">Thanks for reaching out, ${name}!</h2>
            <p>I've received your message and will get back to you as soon as possible.</p>
            <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <p><strong>Your message:</strong></p>
              <p style="white-space: pre-wrap;">${message}</p>
            </div>
            <p>Best regards,<br><strong>Your Name</strong></p>
          </div>
        `
      };

      await transporter.sendMail(userMailOptions);

      res.status(200).json({ 
        success: true, 
        message: 'Message sent successfully! Check your email for confirmation.'
      });

    } catch (error) {
      console.error('Contact Form Error:', error);
      res.status(500).json({ 
        error: 'Failed to send message. Please try again later.'
      });
    }
});

// Get all contacts (Admin only - add authentication)
app.get('/api/contacts', async (req, res) => {
  try {
    const { status, limit = 50, skip = 0 } = req.query;
    
    const query = status ? { status } : {};
    const contacts = await Contact.find(query)
      .sort({ submittedAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));
    
    const total = await Contact.countDocuments(query);

    res.json({ contacts, total, limit: parseInt(limit), skip: parseInt(skip) });
  } catch (error) {
    console.error('Get Contacts Error:', error);
    res.status(500).json({ error: 'Failed to fetch contacts' });
  }
});

// ===== PROJECT ROUTES =====

// Get all projects
app.get('/api/projects', async (req, res) => {
  try {
    const { featured, category, limit = 100 } = req.query;
    
    const query = { status: 'published' };
    if (featured === 'true') query.featured = true;
    if (category) query.category = category;

    const projects = await Project.find(query)
      .sort({ priority: -1, createdAt: -1 })
      .limit(parseInt(limit))
      .select('-__v');

    res.json(projects);
  } catch (error) {
    console.error('Get Projects Error:', error);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// Get single project by slug
app.get('/api/projects/:slug', async (req, res) => {
  try {
    const project = await Project.findOne({ 
      slug: req.params.slug, 
      status: 'published' 
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Increment views
    project.views += 1;
    await project.save();

    // Track analytics
    const analytics = new Analytics({
      eventType: 'project_view',
      referenceId: project._id,
      referenceModel: 'Project',
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });
    await analytics.save();

    res.json(project);
  } catch (error) {
    console.error('Get Project Error:', error);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

// Add new project (Admin - add authentication)
app.post('/api/projects', [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('description').trim().notEmpty().withMessage('Description is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const project = new Project(req.body);
    await project.save();

    res.status(201).json({ success: true, project });
  } catch (error) {
    console.error('Add Project Error:', error);
    res.status(500).json({ error: 'Failed to add project' });
  }
});

// ===== BLOG ROUTES =====

// Get all blog posts
app.get('/api/blog', async (req, res) => {
  try {
    const { tag, category, featured, limit = 20, skip = 0 } = req.query;
    
    const query = { published: true };
    if (tag) query.tags = tag;
    if (category) query.category = category;
    if (featured === 'true') query.featured = true;

    const posts = await Blog.find(query)
      .sort({ publishedAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip))
      .select('-content'); // Exclude full content

    const total = await Blog.countDocuments(query);

    res.json({ posts, total, limit: parseInt(limit), skip: parseInt(skip) });
  } catch (error) {
    console.error('Get Blog Posts Error:', error);
    res.status(500).json({ error: 'Failed to fetch blog posts' });
  }
});

// Get single blog post
app.get('/api/blog/:slug', async (req, res) => {
  try {
    const post = await Blog.findOne({ 
      slug: req.params.slug, 
      published: true 
    });

    if (!post) {
      return res.status(404).json({ error: 'Blog post not found' });
    }

    // Increment views
    post.views += 1;
    await post.save();

    // Track analytics
    const analytics = new Analytics({
      eventType: 'blog_view',
      referenceId: post._id,
      referenceModel: 'Blog',
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });
    await analytics.save();

    res.json(post);
  } catch (error) {
    console.error('Get Blog Post Error:', error);
    res.status(500).json({ error: 'Failed to fetch blog post' });
  }
});

// Create blog post (Admin - add authentication)
app.post('/api/blog', [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('content').trim().notEmpty().withMessage('Content is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const blogPost = new Blog(req.body);
    await blogPost.save();

    res.status(201).json({ success: true, post: blogPost });
  } catch (error) {
    console.error('Create Blog Post Error:', error);
    res.status(500).json({ error: 'Failed to create blog post' });
  }
});

// ===== SKILLS ROUTES =====

// Get all skills grouped by category
app.get('/api/skills', async (req, res) => {
  try {
    const skills = await Skill.find()
      .sort({ category: 1, displayOrder: 1 });

    // Group by category
    const grouped = skills.reduce((acc, skill) => {
      if (!acc[skill.category]) {
        acc[skill.category] = [];
      }
      acc[skill.category].push(skill);
      return acc;
    }, {});

    res.json(grouped);
  } catch (error) {
    console.error('Get Skills Error:', error);
    res.status(500).json({ error: 'Failed to fetch skills' });
  }
});

// ===== TESTIMONIALS ROUTES =====

// Get approved testimonials
app.get('/api/testimonials', async (req, res) => {
  try {
    const testimonials = await Testimonial.find({ approved: true })
      .sort({ featured: -1, createdAt: -1 })
      .populate('projectId', 'title slug');

    res.json(testimonials);
  } catch (error) {
    console.error('Get Testimonials Error:', error);
    res.status(500).json({ error: 'Failed to fetch testimonials' });
  }
});

// ===== NEWSLETTER ROUTES =====

// Subscribe to newsletter
app.post('/api/subscribe', [
  body('email').trim().isEmail().withMessage('Valid email is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, name } = req.body;

    // Check if already subscribed
    const existing = await Subscriber.findOne({ email });
    if (existing) {
      if (existing.status === 'active') {
        return res.status(400).json({ error: 'Email already subscribed' });
      } else {
        // Reactivate subscription
        existing.status = 'active';
        existing.subscribedAt = new Date();
        await existing.save();
        return res.json({ success: true, message: 'Subscription reactivated!' });
      }
    }

    const subscriber = new Subscriber({ email, name });
    await subscriber.save();

    res.status(201).json({ success: true, message: 'Successfully subscribed!' });
  } catch (error) {
    console.error('Subscribe Error:', error);
    res.status(500).json({ error: 'Failed to subscribe' });
  }
});

// ===== ANALYTICS ROUTES =====

// Get analytics summary (Admin - add authentication)
app.get('/api/analytics', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const query = {};
    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate);
      if (endDate) query.timestamp.$lte = new Date(endDate);
    }

    const analytics = await Analytics.aggregate([
      { $match: query },
      { 
        $group: { 
          _id: '$eventType', 
          count: { $sum: 1 } 
        } 
      }
    ]);

    res.json(analytics);
  } catch (error) {
    console.error('Get Analytics Error:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// ============= ERROR HANDLING =============

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// ============= START SERVER =============
const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();
    
    // Start Express server
    app.listen(PORT, () => {
      console.log(`✅ Server running on port ${PORT}`);
      console.log(`📡 Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();