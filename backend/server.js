/* ============================================
   BLOCKCHAINNEST BACKEND SERVER
   Main Entry Point
   ============================================ */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');

const config = require('./config');
const { initDatabase } = require('./db');
const corsOptions = require('./middleware/cors');

// Import routes
const authRoutes = require('./routes/auth');
const walletRoutes = require('./routes/wallet');
const analyticsRoutes = require('./routes/analytics');
const botRoutes = require('./routes/bot');

const app = express();

// Security middleware
app.use(helmet({
    contentSecurityPolicy: false, // Allow Telegram WebApp
    crossOriginEmbedderPolicy: false
}));

// CORS
app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW,
    max: config.RATE_LIMIT_MAX,
    message: { success: false, error: 'Too many requests, please try again later' }
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Initialize database
initDatabase();

// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '2.0.0',
        environment: config.NODE_ENV
    });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/webhook', botRoutes);

// Error handling
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({
        success: false,
        error: config.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint not found'
    });
});

// Start server
const PORT = config.PORT;
app.listen(PORT, () => {
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║     BLOCKCHAINNEST BACKEND v2.0 - Multi-Coin Platform     ║');
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log(`║  Server running on port: ${PORT.toString().padEnd(40)} ║`);
    console.log(`║  Environment: ${config.NODE_ENV.padEnd(47)} ║`);
    console.log(`║  Database: SQLite (WAL mode)${' '.repeat(26)}║`);
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log('║  Supported Coins:                                          ║');
    console.log('║    • USDT (EVM)                                           ║');
    console.log('║    • POL (Polygon)                                        ║');
    console.log('║    • TRX (TRON)                                           ║');
    console.log('║    • BTC (Bitcoin)                                        ║');
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log('║  Endpoints:                                                ║');
    console.log('║    POST /api/auth/login     - Telegram login              ║');
    console.log('║    GET  /api/auth/me        - Current user                ║');
    console.log('║    GET  /api/wallet         - Wallet info                 ║');
    console.log('║    POST /api/wallet/register- Register address            ║');
    console.log('║    POST /api/wallet/deposit - Create deposit              ║');
    console.log('║    POST /api/wallet/withdraw- Create withdrawal           ║');
    console.log('║    GET  /api/wallet/txs     - Transactions                ║');
    console.log('║    GET  /api/analytics/global- Platform stats             ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
});

module.exports = app;
