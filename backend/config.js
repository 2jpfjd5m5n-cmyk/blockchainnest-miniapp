/* ============================================
   BLOCKCHAINNEST BACKEND CONFIGURATION
   ============================================ */

require('dotenv').config();

const config = {
    // Server
    PORT: process.env.PORT || 3000,
    NODE_ENV: process.env.NODE_ENV || 'development',

    // Telegram
    BOT_TOKEN: process.env.BOT_TOKEN,
    ADMIN_TELEGRAM_ID: process.env.ADMIN_TELEGRAM_ID,

    // Security
    JWT_SECRET: process.env.JWT_SECRET || 'blockchainnest-secret-key-2026-change-me',
    JWT_EXPIRES_IN: '7d',

    // CORS
    CORS_ORIGINS: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : ['*'],

    // Database
    DB_PATH: process.env.DB_PATH || './data/blockchainnest.db',

    // Coin Configuration
    COINS: {
        USDT: {
            name: 'USDT',
            fullName: 'Tether USD',
            network: 'EVM (Ethereum/Polygon)',
            chainId: process.env.USDT_CHAIN_ID || '1',
            rpcUrl: process.env.USDT_RPC_URL,
            contract: process.env.USDT_CONTRACT,
            decimals: 6,
            minDeposit: 5,
            minWithdraw: 5,
            color: '#26A17B',
            icon: '💵'
        },
        POL: {
            name: 'POL',
            fullName: 'Polygon',
            network: 'Polygon PoS',
            chainId: process.env.POL_CHAIN_ID || '137',
            rpcUrl: process.env.POL_RPC_URL,
            decimals: 18,
            minDeposit: 35,
            minWithdraw: 50,
            color: '#8247E5',
            icon: '🔷'
        },
        TRX: {
            name: 'TRX',
            fullName: 'TRON',
            network: 'TRON Network',
            rpcUrl: process.env.TRX_RPC_URL || 'http://localhost:8090',
            decimals: 6,
            minDeposit: 15,
            minWithdraw: 15,
            color: '#FF060A',
            icon: '⚡'
        },
        BTC: {
            name: 'BTC',
            fullName: 'Bitcoin',
            network: 'Bitcoin Network',
            apiUrl: process.env.BTC_API_URL,
            decimals: 8,
            minDeposit: 0.00005,
            minWithdraw: 0.00005,
            color: '#F7931A',
            icon: '₿'
        }
    },

    // Directories
    BASE_DIR: process.env.BASE_DIR || './BlockNest',
    ADDRESS_DIR: process.env.ADDRESS_DIR || './BlockNest/Address',
    ID_DIR: process.env.ID_DIR || './BlockNest/ID',
    REG_DIR: process.env.REG_DIR || './BlockNest/REG',

    // Channels
    CHANNEL_ID_DEPOSIT: process.env.CHANNEL_ID_DEPOSIT || '-1003063525833',

    // Webhook
    WEBHOOK_URL: process.env.WEBHOOK_URL,

    // Rate Limiting
    RATE_LIMIT_WINDOW: 15 * 60 * 1000, // 15 minutes
    RATE_LIMIT_MAX: 100,

    // Features
    ENABLE_REFERRAL: true,
    REFERRAL_BONUS_PERCENT: 10, // 10% bonus

    // Earning Plans
    EARNING_PLANS: {
        TRX: [
            { level: 'V1', min: 12, max: 50, rate: 17 },
            { level: 'V2', min: 50, max: 125, rate: 26 },
            { level: 'V3', min: 125, max: 500, rate: 35 },
            { level: 'V4', min: 500, max: null, rate: 70 }
        ],
        BTC: [
            { level: 'V1', min: 0.00005, max: 0.00015, rate: 17 },
            { level: 'V2', min: 0.00015, max: 0.0004, rate: 26 },
            { level: 'V3', min: 0.0004, max: 0.0015, rate: 35 },
            { level: 'V4', min: 0.0015, max: null, rate: 70 }
        ],
        USDT: [
            { level: 'V1', min: 5, max: 16, rate: 17 },
            { level: 'V2', min: 16, max: 35, rate: 26 },
            { level: 'V3', min: 35, max: 75, rate: 35 },
            { level: 'V4', min: 75, max: null, rate: 70 }
        ],
        POL: [
            { level: 'V1', min: 50, max: 150, rate: 17 },
            { level: 'V2', min: 150, max: 500, rate: 26 },
            { level: 'V3', min: 500, max: 2000, rate: 35 },
            { level: 'V4', min: 2000, max: null, rate: 70 }
        ]
    }
};

module.exports = config;
