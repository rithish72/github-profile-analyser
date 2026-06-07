const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const routes = require('./routes/profiles');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const logger = require('./utils/logger');

const app = express();

// ─── Security & Performance ───────────────────────────────────────────────────
app.use(helmet());
app.use(compression());
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// ─── Rate Limiting ────────────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 min
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later'
  }
});
app.use('/api/', limiter);

// ─── Logging ──────────────────────────────────────────────────────────────────
app.use(
  morgan('combined', {
    stream: { write: (message) => logger.info(message.trim()) },
    skip: (req) => req.url === '/health'
  })
);

// ─── Parsers ──────────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'GitHub Profile Analyser',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// ─── API Info ─────────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.status(200).json({
    service: 'GitHub Profile Analyser API',
    version: '1.0.0',
    description: 'Analyse GitHub user profiles and store insights in MySQL',
    documentation: 'See README.md for full API documentation',
    endpoints: {
      'POST /api/profiles/analyse/:username': 'Analyse a GitHub profile',
      'GET  /api/profiles':                  'List all analysed profiles',
      'GET  /api/profiles/:username':         'Get a single profile analysis',
      'GET  /api/profiles/:username/repos':   'Get top repositories',
      'GET  /api/profiles/:username/languages': 'Get language breakdown',
      'DELETE /api/profiles/:username':       'Delete a profile',
      'GET  /api/stats':                     'Platform statistics',
      'GET  /api/rate-limit':                'GitHub API rate limit status',
      'GET  /health':                        'Health check'
    }
  });
});

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api', routes);

// ─── Error Handlers ───────────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

module.exports = app;
