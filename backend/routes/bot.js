/* ============================================
   TELEGRAM BOT WEBHOOK ROUTES
   ============================================ */

const express = require('express');
const router = express.Router();
const config = require('../config');

// POST /webhook - Telegram webhook endpoint
router.post('/', (req, res) => {
    try {
        const update = req.body;

        // Process Telegram update
        // This will be handled by the bot instance
        if (global.botInstance) {
            global.botInstance.processUpdate(update);
        }

        res.sendStatus(200);
    } catch (error) {
        console.error('Webhook error:', error);
        res.sendStatus(500);
    }
});

// GET /webhook/info - Webhook info
router.get('/info', (req, res) => {
    res.json({
        success: true,
        data: {
            status: 'active',
            url: config.WEBHOOK_URL,
            timestamp: new Date().toISOString()
        }
    });
});

module.exports = router;
