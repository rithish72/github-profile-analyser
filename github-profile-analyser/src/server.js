require('dotenv').config();
const app = require('./app');
const { testConnection } = require('./config/database');
const logger = require('./utils/logger');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;

// Ensure logs directory exists
const logsDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

async function startServer() {
  try {
    // Test DB connection before starting
    await testConnection();

    const server = app.listen(PORT, () => {
      logger.info('═══════════════════════════════════════════════');
      logger.info('  🚀 GitHub Profile Analyser API started!');
      logger.info(`  📡 Server:  http://localhost:${PORT}`);
      logger.info(`  🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
      logger.info(`  🐙 GitHub Token: ${process.env.GITHUB_TOKEN ? '✅ Configured' : '⚠️  Not set (60 req/hr limit)'}`);
      logger.info('═══════════════════════════════════════════════');
    });

    // Graceful shutdown
    const shutdown = (signal) => {
      logger.info(`${signal} received. Shutting down gracefully...`);
      server.close(() => {
        logger.info('HTTP server closed');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    process.on('unhandledRejection', (reason) => {
      logger.error('Unhandled Promise Rejection:', reason);
    });

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      process.exit(1);
    });
  } catch (error) {
    logger.error('Failed to start server:', error.message);
    logger.error('Make sure MySQL is running and the DB_* environment variables are correct.');
    logger.error('Run: node src/config/migrate.js to create the database schema first.');
    process.exit(1);
  }
}

startServer();
