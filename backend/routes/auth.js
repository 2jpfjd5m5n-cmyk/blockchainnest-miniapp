/* ============================================
   AUTHENTICATION ROUTES
   ============================================ */

const express = require('express');
const router = express.Router();
const { handleLogin, getMe, authenticateToken } = require('../middleware/auth');

// POST /api/auth/login - Login with Telegram initData
router.post('/login', handleLogin);

// GET /api/auth/me - Get current user info
router.get('/me', authenticateToken, getMe);

module.exports = router;
