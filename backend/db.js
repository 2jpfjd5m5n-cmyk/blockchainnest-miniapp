/* ============================================
   BLOCKCHAINNEST DATABASE LAYER
   SQLite with better-sqlite3
   ============================================ */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const config = require('./config');

// Ensure data directory exists
const dataDir = path.dirname(config.DB_PATH);
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(config.DB_PATH);

// Enable WAL mode for better concurrency
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize tables
function initDatabase() {
    // Users table
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            telegram_id TEXT UNIQUE NOT NULL,
            username TEXT,
            first_name TEXT,
            last_name TEXT,
            photo_url TEXT,
            registered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
            is_active INTEGER DEFAULT 1,
            referrer_id TEXT,
            referral_count INTEGER DEFAULT 0
        )
    `);

    // Wallets table (registered addresses)
    db.exec(`
        CREATE TABLE IF NOT EXISTS wallets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            coin TEXT NOT NULL,
            address TEXT NOT NULL,
            registered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            UNIQUE(user_id, coin)
        )
    `);

    // Balances table
    db.exec(`
        CREATE TABLE IF NOT EXISTS balances (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            coin TEXT NOT NULL,
            active_investment REAL DEFAULT 0,
            bonus_balance REAL DEFAULT 0,
            total_earned REAL DEFAULT 0,
            total_withdrawn REAL DEFAULT 0,
            last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            UNIQUE(user_id, coin)
        )
    `);

    // Transactions table
    db.exec(`
        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            type TEXT NOT NULL, -- deposit, withdraw, bonus, earning
            coin TEXT NOT NULL,
            amount REAL NOT NULL,
            status TEXT DEFAULT 'pending', -- pending, confirmed, rejected
            tx_hash TEXT,
            from_address TEXT,
            to_address TEXT,
            description TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            confirmed_at DATETIME,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);

    // Deposits table
    db.exec(`
        CREATE TABLE IF NOT EXISTS deposits (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            coin TEXT NOT NULL,
            amount REAL NOT NULL,
            address TEXT NOT NULL,
            status TEXT DEFAULT 'pending',
            tx_hash TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            confirmed_at DATETIME,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);

    // Withdrawals table
    db.exec(`
        CREATE TABLE IF NOT EXISTS withdrawals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            coin TEXT NOT NULL,
            amount REAL NOT NULL,
            to_address TEXT NOT NULL,
            status TEXT DEFAULT 'pending',
            tx_hash TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            processed_at DATETIME,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);

    // Activity log
    db.exec(`
        CREATE TABLE IF NOT EXISTS activity (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            type TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT,
            amount REAL,
            coin TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Referrals table
    db.exec(`
        CREATE TABLE IF NOT EXISTS referrals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            referrer_id TEXT NOT NULL,
            referred_id TEXT NOT NULL,
            bonus_trx REAL DEFAULT 0,
            bonus_btc REAL DEFAULT 0,
            bonus_usdt REAL DEFAULT 0,
            bonus_pol REAL DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(referrer_id, referred_id)
        )
    `);

    // Create indexes for performance
    db.exec(`CREATE INDEX IF NOT EXISTS idx_users_telegram_id ON users(telegram_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_wallets_user ON wallets(user_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_balances_user ON balances(user_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_transactions_user ON transactions(user_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_deposits_user ON deposits(user_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_withdrawals_user ON withdrawals(user_id)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_activity_user ON activity(user_id)`);

    console.log('✅ Database initialized successfully');
}

// User operations
const User = {
    create: (telegramId, userData) => {
        const stmt = db.prepare(`
            INSERT INTO users (telegram_id, username, first_name, last_name, photo_url, referrer_id)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(telegram_id) DO UPDATE SET
                username = excluded.username,
                first_name = excluded.first_name,
                last_name = excluded.last_name,
                photo_url = excluded.photo_url,
                last_active = CURRENT_TIMESTAMP
            RETURNING *
        `);
        return stmt.get(telegramId, userData.username, userData.first_name, 
                       userData.last_name, userData.photo_url, userData.referrer_id);
    },

    getByTelegramId: (telegramId) => {
        const stmt = db.prepare('SELECT * FROM users WHERE telegram_id = ?');
        return stmt.get(telegramId);
    },

    getById: (id) => {
        const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
        return stmt.get(id);
    },

    updateLastActive: (telegramId) => {
        const stmt = db.prepare('UPDATE users SET last_active = CURRENT_TIMESTAMP WHERE telegram_id = ?');
        stmt.run(telegramId);
    },

    incrementReferralCount: (telegramId) => {
        const stmt = db.prepare('UPDATE users SET referral_count = referral_count + 1 WHERE telegram_id = ?');
        stmt.run(telegramId);
    }
};

// Wallet operations
const Wallet = {
    create: (userId, coin, address) => {
        const stmt = db.prepare(`
            INSERT INTO wallets (user_id, coin, address)
            VALUES (?, ?, ?)
            ON CONFLICT(user_id, coin) DO UPDATE SET
                address = excluded.address,
                registered_at = CURRENT_TIMESTAMP
            RETURNING *
        `);
        return stmt.get(userId, coin, address);
    },

    getByUser: (userId) => {
        const stmt = db.prepare('SELECT * FROM wallets WHERE user_id = ?');
        return stmt.all(userId);
    },

    getByUserAndCoin: (userId, coin) => {
        const stmt = db.prepare('SELECT * FROM wallets WHERE user_id = ? AND coin = ?');
        return stmt.get(userId, coin);
    }
};

// Balance operations
const Balance = {
    getOrCreate: (userId, coin) => {
        let balance = db.prepare('SELECT * FROM balances WHERE user_id = ? AND coin = ?').get(userId, coin);
        if (!balance) {
            const stmt = db.prepare('INSERT INTO balances (user_id, coin) VALUES (?, ?) RETURNING *');
            balance = stmt.get(userId, coin);
        }
        return balance;
    },

    update: (userId, coin, updates) => {
        const fields = Object.keys(updates).map(k => `${k} = ?`).join(', ');
        const values = Object.values(updates);
        const stmt = db.prepare(`UPDATE balances SET ${fields}, last_updated = CURRENT_TIMESTAMP WHERE user_id = ? AND coin = ?`);
        stmt.run(...values, userId, coin);
    },

    getAllByUser: (userId) => {
        const stmt = db.prepare('SELECT * FROM balances WHERE user_id = ?');
        return stmt.all(userId);
    }
};

// Transaction operations
const Transaction = {
    create: (data) => {
        const stmt = db.prepare(`
            INSERT INTO transactions (user_id, type, coin, amount, status, tx_hash, from_address, to_address, description)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            RETURNING *
        `);
        return stmt.get(data.user_id, data.type, data.coin, data.amount, 
                       data.status || 'pending', data.tx_hash, data.from_address, 
                       data.to_address, data.description);
    },

    getByUser: (userId, limit = 50) => {
        const stmt = db.prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?');
        return stmt.all(userId, limit);
    },

    updateStatus: (id, status, txHash = null) => {
        const stmt = db.prepare(`
            UPDATE transactions SET status = ?, tx_hash = ?, confirmed_at = CURRENT_TIMESTAMP WHERE id = ?
        `);
        stmt.run(status, txHash, id);
    }
};

// Deposit operations
const Deposit = {
    create: (data) => {
        const stmt = db.prepare(`
            INSERT INTO deposits (user_id, coin, amount, address, status)
            VALUES (?, ?, ?, ?, ?)
            RETURNING *
        `);
        return stmt.get(data.user_id, data.coin, data.amount, data.address, data.status || 'pending');
    },

    getByUser: (userId) => {
        const stmt = db.prepare('SELECT * FROM deposits WHERE user_id = ? ORDER BY created_at DESC');
        return stmt.all(userId);
    },

    confirm: (id, txHash) => {
        const stmt = db.prepare(`
            UPDATE deposits SET status = 'confirmed', tx_hash = ?, confirmed_at = CURRENT_TIMESTAMP WHERE id = ?
        `);
        stmt.run(txHash, id);
    }
};

// Withdrawal operations
const Withdrawal = {
    create: (data) => {
        const stmt = db.prepare(`
            INSERT INTO withdrawals (user_id, coin, amount, to_address, status)
            VALUES (?, ?, ?, ?, ?)
            RETURNING *
        `);
        return stmt.get(data.user_id, data.coin, data.amount, data.to_address, 'pending');
    },

    getByUser: (userId) => {
        const stmt = db.prepare('SELECT * FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC');
        return stmt.all(userId);
    },

    getPending: () => {
        const stmt = db.prepare('SELECT * FROM withdrawals WHERE status = "pending" ORDER BY created_at ASC');
        return stmt.all();
    },

    process: (id, status, txHash = null) => {
        const stmt = db.prepare(`
            UPDATE withdrawals SET status = ?, tx_hash = ?, processed_at = CURRENT_TIMESTAMP WHERE id = ?
        `);
        stmt.run(status, txHash, id);
    }
};

// Activity operations
const Activity = {
    create: (data) => {
        const stmt = db.prepare(`
            INSERT INTO activity (user_id, type, title, description, amount, coin)
            VALUES (?, ?, ?, ?, ?, ?)
            RETURNING *
        `);
        return stmt.get(data.user_id, data.type, data.title, data.description, data.amount, data.coin);
    },

    getByUser: (userId, limit = 20) => {
        const stmt = db.prepare('SELECT * FROM activity WHERE user_id = ? ORDER BY created_at DESC LIMIT ?');
        return stmt.all(userId, limit);
    }
};

// Referral operations
const Referral = {
    create: (referrerId, referredId) => {
        const stmt = db.prepare(`
            INSERT INTO referrals (referrer_id, referred_id)
            VALUES (?, ?)
            ON CONFLICT(referrer_id, referred_id) DO NOTHING
            RETURNING *
        `);
        return stmt.get(referrerId, referredId);
    },

    addBonus: (referrerId, coin, amount) => {
        const column = `bonus_${coin.toLowerCase()}`;
        const stmt = db.prepare(`UPDATE referrals SET ${column} = ${column} + ? WHERE referrer_id = ?`);
        stmt.run(amount, referrerId);
    },

    getByReferrer: (referrerId) => {
        const stmt = db.prepare('SELECT * FROM referrals WHERE referrer_id = ?');
        return stmt.all(referrerId);
    },

    getStats: (referrerId) => {
        const stmt = db.prepare(`
            SELECT 
                COUNT(*) as total_referrals,
                SUM(bonus_trx) as total_bonus_trx,
                SUM(bonus_btc) as total_bonus_btc,
                SUM(bonus_usdt) as total_bonus_usdt,
                SUM(bonus_pol) as total_bonus_pol
            FROM referrals 
            WHERE referrer_id = ?
        `);
        return stmt.get(referrerId);
    }
};

// Stats
const Stats = {
    getGlobal: () => {
        const users = db.prepare('SELECT COUNT(*) as count FROM users').get();
        const deposits = db.prepare('SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as total FROM deposits WHERE status = "confirmed"').get();
        const withdrawals = db.prepare('SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as total FROM withdrawals WHERE status = "processed"').get();

        return {
            total_users: users.count,
            total_deposits: deposits.count,
            total_deposit_amount: deposits.total,
            total_withdrawals: withdrawals.count,
            total_withdrawal_amount: withdrawals.total
        };
    }
};

module.exports = {
    db,
    initDatabase,
    User,
    Wallet,
    Balance,
    Transaction,
    Deposit,
    Withdrawal,
    Activity,
    Referral,
    Stats
};
