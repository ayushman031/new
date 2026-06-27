require('dotenv').config();

const app = require('./src/app');
const { checkDatabaseConnection } = require('./src/config/db');

const PORT = process.env.PORT || 3001;

// Start server
async function startServer() {
  // Verify database connection
  const dbConnected = await checkDatabaseConnection();
  
  if (!dbConnected) {
    console.error('❌ Failed to connect to database. Exiting...');
    process.exit(1);
  }
  
  app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🦸 Community Hero API Server                            ║
║                                                           ║
║   Running on: http://localhost:${PORT}                      ║
║   Environment: ${process.env.NODE_ENV || 'development'}                           ║
║   Database: Connected                                     ║
║   AI: ${process.env.GEMINI_API_KEY ? 'Enabled' : 'Disabled (set GEMINI_API_KEY)'}                                    ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
    `);
  });
}

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

startServer();
