/* ============================================
   CORS CONFIGURATION
   ============================================ */

const config = require('../config');

const corsOptions = {
    origin: function (origin, callback) {
        // Allow requests with no origin (mobile apps, curl, etc)
        if (!origin) return callback(null, true);

        // Check if origin is in allowed list
        const allowedOrigins = config.CORS_ORIGINS;

        // Always allow Telegram domains
        const telegramDomains = [
            'https://t.me',
            'https://telegram.org',
            'https://web.telegram.org'
        ];

        const allAllowed = [...allowedOrigins, ...telegramDomains];

        if (allAllowed.includes(origin) || allAllowed.includes('*')) {
            callback(null, true);
        } else {
            console.warn(`CORS blocked origin: ${origin}`);
            callback(new Error('Not allowed by CORS'));
        }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
        'Content-Type', 
        'Authorization', 
        'X-Telegram-Init-Data',
        'X-Requested-With'
    ],
    credentials: true,
    maxAge: 86400 // 24 hours
};

module.exports = corsOptions;
