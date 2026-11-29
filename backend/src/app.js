const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
require('dotenv').config({ path: path.join(__dirname, '../.env') });

// Route Handlers
const productsRoute = require('./routes/products');
const categoriesRoute = require('./routes/categories');
const uploadRoute = require('./routes/upload');
const offersRoute = require('./routes/offers');
const ordersRoute = require('./routes/orders');
const artworkRoute = require('./routes/artwork');
const contactRoute = require('./routes/contact');
const statsRoute = require('./routes/stats');
const authRoute = require('./routes/auth');
const settingsRoute = require('./routes/settings');
const db = require('./config/db');

const app = express();

// Enable Trust Proxy for Vercel Serverless / reverse proxies
app.set('trust proxy', 1);

// Security Headers (configured to allow CDNs, fonts, and inline styles used by UI)
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

// Middlewares
app.use(cors());
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Rate Limiting Definitions (Configured with validate: false for Serverless / Edge proxies)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // limit each IP to 15 login requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  message: { success: false, error: 'Too many login attempts. Please wait 15 minutes before trying again.' }
});

const formSubmissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60, // 60 order / contact inquiries per 15 minutes per IP
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  message: { success: false, error: 'Too many requests. Please wait a moment before submitting again.' }
});

// Middleware to ensure DB connection & schema are initialized on any API request
app.use(async (req, res, next) => {
  if (req.path.startsWith('/api') && !db.getIsConnected()) {
    try {
      await db.initDB();
    } catch (e) {
      console.warn('DB init middleware notice:', e.message);
    }
  }
  next();
});

// Diagnostic / Health Endpoint
app.use('/api/health', (req, res) => {
  const isConn = db.getIsConnected();
  const connStr = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
  const isNeon = connStr.includes('neon.tech');
  res.json({
    status: 'ok',
    database_connected: isConn,
    provider: isNeon ? 'Neon PostgreSQL' : (connStr ? 'Remote PostgreSQL' : 'Local Persistent Store'),
    last_error: db.getLastError(),
    timestamp: new Date().toISOString()
  });
});

// Sensitive Route Rate Limiting
app.use('/api/auth/login', loginLimiter);
app.use('/api/orders', (req, res, next) => {
  if (req.method === 'POST') return formSubmissionLimiter(req, res, next);
  next();
});
app.use('/api/contact', (req, res, next) => {
  if (req.method === 'POST') return formSubmissionLimiter(req, res, next);
  next();
});

// REST API Endpoints
app.use('/api/products', productsRoute);
app.use('/api/categories', categoriesRoute);
app.use('/api/upload', uploadRoute);
app.use('/api/offers', offersRoute);
app.use('/api/featured-products', productsRoute);
app.use('/api/apparel-products', productsRoute);
app.use('/api/orders', ordersRoute);
app.use('/api/artwork', artworkRoute);
app.use('/api/contact', contactRoute);
app.use('/api/stats', statsRoute);
app.use('/api/auth', authRoute);
app.use('/api/settings', settingsRoute);

// Centralized Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'An unexpected server error occurred.'
  });
});

// Static Shared Assets Serving
app.use('/css', express.static(path.join(__dirname, '../../frontend/css')));
app.use('/js', express.static(path.join(__dirname, '../../frontend/js')));
app.use('/assets', express.static(path.join(__dirname, '../../frontend/assets')));

// Admin Portal Route (/admin)
app.use('/admin', express.static(path.join(__dirname, '../../frontend/admin')));

// User Storefront Subpath Route (/user)
app.use('/user', express.static(path.join(__dirname, '../../frontend/user')));

// User Storefront Root Route (/)
app.use('/', express.static(path.join(__dirname, '../../frontend/user')));

module.exports = app;
