const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

// Load .env from either backend/.env or project root .env
const backendEnv = path.join(__dirname, '.env');
const rootEnv = path.join(__dirname, '..', '.env');
if (fs.existsSync(backendEnv)) {
  dotenv.config({ path: backendEnv });
} else if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
} else {
  dotenv.config();
}

const app = require('./app');
const { connectDB, closeDB } = require('./config/db');
const { logError } = require('./utils/logger');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error(
        'Missing JWT_SECRET environment variable. Copy .env.example to .env and set JWT_SECRET.'
      );
    }

    // 1. Connect to MongoDB (primary database)
    await connectDB(process.env.MONGO_URI);

    // 2. Start Express HTTP server
    const server = app.listen(PORT, () => {
      console.log(`==================================================`);
      console.log(`  Digital Bank Passbook is running!`);
      console.log(`  Portal URL : http://localhost:${PORT}`);
      console.log(`  API Health : http://localhost:${PORT}/api/health`);
      console.log(`  NOTE: Educational simulation only.`);
      console.log(`==================================================`);
    });

    // Graceful shutdown handler
    const shutdown = async (signal) => {
      console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await closeDB();
        console.log('[Server] Closed HTTP server and database connections.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    logError('Server startup failed', { reason: err.message });
    console.error(`[Startup Error] ${err.message}`);
    process.exit(1);
  }
}

startServer();
