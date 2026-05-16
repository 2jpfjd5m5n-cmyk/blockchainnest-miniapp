/* ============================================
   AUTHENTICATION MIDDLEWARE
   Telegram initData validation + JWT
   ============================================ */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { User } = require('../db');

// Validate Telegram WebApp initData
function validateTelegramData(initData) {
    try {
        const params = new URLSearchParams(initData);
        const hash = params.get('hash');
        params.delete('hash');

        // Sort params alphabetically
        const dataCheckString = Array.from(params.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([key, value]) => `${key}=${value}`)
            .join('
');

        // Create secret key from bot token
        const secretKey = crypto.createHmac('sha256', 'WebAppData')
            .update(config.BOT_TOKEN)
            .digest();

        // Calculate check hash
        const checkHash = crypto.createHmac('sha256', secretKey)
            .update(dataCheckString)
            .digest('hex');

        return hash === checkHash;
    } catch (error) {
        console.error('Telegram validation error:', error);
        return false;
    }
}

// Extract user from initData
function extractUserFromInitData(initData) {
    try {
        const params = new URLSearchParams(initData);
        const userJson = params.get('user');
        if (!userJson) return null;

        const user = JSON.parse(decodeURIComponent(userJson));
        return {
            telegram_id: user.id.toString(),
            username: user.username || null,
            first_name: user.first_name || '',
            last_name: user.last_name || '',
            photo_url: user.photo_url || null,
            language_code: user.language_code || 'en'
        };
    } catch (error) {
        console.error('Extract user error:', error);
        return null;
    }
}

// Generate JWT token
function generateToken(user) {
    return jwt.sign(
        { 
            userId: user.id, 
            telegramId: user.telegram_id,
            username: user.username 
        },
        config.JWT_SECRET,
        { expiresIn: config.JWT_EXPIRES_IN }
    );
}

// Verify JWT middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({ 
            success: false, 
            error: 'Access token required' 
        });
    }

    jwt.verify(token, config.JWT_SECRET, (err, decoded) => {
        if (err) {
            return res.status(403).json({ 
                success: false, 
                error: 'Invalid or expired token' 
            });
        }

        req.user = decoded;
        next();
    });
}

// Login handler
async function handleLogin(req, res) {
    try {
        const { initData } = req.body;

        if (!initData) {
            return res.status(400).json({ 
                success: false, 
                error: 'initData required' 
            });
        }

        // Validate Telegram data
        if (!validateTelegramData(initData)) {
            return res.status(401).json({ 
                success: false, 
                error: 'Invalid Telegram data' 
            });
        }

        // Extract user info
        const userData = extractUserFromInitData(initData);
        if (!userData) {
            return res.status(400).json({ 
                success: false, 
                error: 'Could not extract user data' 
            });
        }

        // Create or update user in database
        const user = User.create(userData.telegram_id, userData);

        // Generate JWT
        const token = generateToken(user);

        // Update last active
        User.updateLastActive(userData.telegram_id);

        return res.json({
            success: true,
            data: {
                token,
                user: {
                    id: user.id,
                    telegram_id: user.telegram_id,
                    username: user.username,
                    first_name: user.first_name,
                    last_name: user.last_name,
                    photo_url: user.photo_url,
                    referral_count: user.referral_count
                }
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ 
            success: false, 
            error: 'Internal server error' 
        });
    }
}

// Get current user
async function getMe(req, res) {
    try {
        const user = User.getById(req.user.userId);
        if (!user) {
            return res.status(404).json({ 
                success: false, 
                error: 'User not found' 
            });
        }

        return res.json({
            success: true,
            data: {
                id: user.id,
                telegram_id: user.telegram_id,
                username: user.username,
                first_name: user.first_name,
                last_name: user.last_name,
                photo_url: user.photo_url,
                referral_count: user.referral_count,
                registered_at: user.registered_at
            }
        });
    } catch (error) {
        console.error('Get me error:', error);
        return res.status(500).json({ 
            success: false, 
            error: 'Internal server error' 
        });
    }
}

module.exports = {
    validateTelegramData,
    extractUserFromInitData,
    generateToken,
    authenticateToken,
    handleLogin,
    getMe
};
