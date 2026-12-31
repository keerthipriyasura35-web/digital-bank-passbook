const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');

const { getSQLiteDB } = require('./config/sqlite');
const { requestLogger } = require('./middleware/loggerMiddleware');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const accountRoutes = require('./routes/accountRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const statementRoutes = require('./routes/statementRoutes');

const app = express();

// Security HTTP headers (relax CSP slightly so Google Fonts / local scripts work seamlessly)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Enable CORS for local development if frontend is opened from another port
const allowedOrigin = process.env.CLIENT_ORIGIN;
app.use(
  cors({
    origin: allowedOrigin ? allowedOrigin.split(',').map((o) => o.trim()) : true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Body parsers with sensible payload limits
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Log API requests safely (no passwords or tokens logged)
app.use(requestLogger);

// Health check endpoint
app.get('/api/health', (_req, res) => {
  const mongoStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.status(200).json({
    success: true,
    service: 'Digital Bank Passbook API',
    status: 'ok',
    mongo: mongoStates[mongoose.connection.readyState] || 'unknown',
    sqliteActivityLog: getSQLiteDB() ? 'enabled' : 'disabled',
    timestamp: new Date().toISOString(),
  });
});

// REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/statements', statementRoutes);

// Serve uploaded profile photos statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Serve the frontend static files from ../frontend
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

// Return JSON 404 for unknown API paths
app.use('/api/*', notFound);

// Friendly fallback to landing page for non-API GET routes
app.get('*', (_req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

// Global error handler
app.use(errorHandler);

module.exports = app;
