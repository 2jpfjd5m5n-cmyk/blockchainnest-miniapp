/* ============================================
   WALLET ROUTES
   Deposit, Withdraw, Balance, Transactions
   ============================================ */

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { authenticateToken } = require('../middleware/auth');
const { Wallet, Balance, Transaction, Deposit, Withdrawal, Activity, User } = require('../db');
const config = require('../config');

// Helper: Read random address from file
function getRandomAddress(coin) {
    const addressFile = path.join(config.ADDRESS_DIR, `address_${coin.toLowerCase()}.txt`);
    if (!fs.existsSync(addressFile)) {
        return null;
    }
    const addresses = fs.readFileSync(addressFile, 'utf-8')
        .split('
')
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('#'));

    if (addresses.length === 0) return null;
    return addresses[Math.floor(Math.random() * addresses.length)];
}

// GET /api/wallet - Get all wallet info
router.get('/', authenticateToken, (req, res) => {
    try {
        const userId = req.user.userId;
        const wallets = Wallet.getByUser(userId);
        const balances = Balance.getAllByUser(userId);

        // Format response
        const coinData = {};
        Object.keys(config.COINS).forEach(coin => {
            const wallet = wallets.find(w => w.coin === coin);
            const balance = balances.find(b => b.coin === coin);
            coinData[coin] = {
                address: wallet ? wallet.address : null,
                registered: !!wallet,
                active_investment: balance ? balance.active_investment : 0,
                bonus_balance: balance ? balance.bonus_balance : 0,
                total_earned: balance ? balance.total_earned : 0,
                total_withdrawn: balance ? balance.total_withdrawn : 0,
                min_deposit: config.COINS[coin].minDeposit,
                min_withdraw: config.COINS[coin].minWithdraw
            };
        });

        res.json({
            success: true,
            data: coinData
        });
    } catch (error) {
        console.error('Wallet get error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// POST /api/wallet/register - Register wallet address
router.post('/register', authenticateToken, (req, res) => {
    try {
        const userId = req.user.userId;
        const { coin, address } = req.body;

        if (!coin || !address) {
            return res.status(400).json({ 
                success: false, 
                error: 'Coin and address required' 
            });
        }

        const coinUpper = coin.toUpperCase();
        if (!config.COINS[coinUpper]) {
            return res.status(400).json({ 
                success: false, 
                error: 'Invalid coin' 
            });
        }

        // Validate address format
        const validations = {
            'TRX': (addr) => addr.startsWith('T') && addr.length >= 10,
            'BTC': (addr) => addr.startsWith('bc1q') && addr.length >= 14,
            'USDT': (addr) => addr.startsWith('0x') && addr.length >= 10,
            'POL': (addr) => addr.startsWith('0x') && addr.length >= 10
        };

        if (validations[coinUpper] && !validations[coinUpper](address)) {
            return res.status(400).json({ 
                success: false, 
                error: `Invalid ${coinUpper} address format` 
            });
        }

        // Save to database
        const wallet = Wallet.create(userId, coinUpper, address);

        // Save to file system (BlockNest/REG)
        const regDir = config.REG_DIR;
        if (!fs.existsSync(regDir)) {
            fs.mkdirSync(regDir, { recursive: true });
        }

        const existingFiles = fs.readdirSync(regDir).filter(f => f.startsWith('Register') && f.endsWith('.txt'));
        const regNumber = existingFiles.length + 1;
        const regFile = path.join(regDir, `Register${regNumber}.txt`);

        const user = User.getById(userId);
        fs.writeFileSync(regFile, 
            `UserID: ${user.telegram_id}
` +
            `Username: ${user.username || 'N/A'}
` +
            `Name: ${user.first_name} ${user.last_name || ''}
` +
            `Coin: ${coinUpper}
` +
            `Address: ${address}
` +
            `Registered: ${new Date().toISOString()}
`
        );

        // Log activity
        Activity.create({
            user_id: userId,
            type: 'wallet_register',
            title: `${coinUpper} Wallet Registered`,
            description: `Address: ${address.substring(0, 10)}...`,
            coin: coinUpper
        });

        res.json({
            success: true,
            data: {
                coin: coinUpper,
                address: address,
                registered_at: wallet.registered_at
            }
        });

    } catch (error) {
        console.error('Wallet register error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// POST /api/wallet/deposit - Create deposit request
router.post('/deposit', authenticateToken, (req, res) => {
    try {
        const userId = req.user.userId;
        const { coin, amount } = req.body;

        if (!coin || !amount) {
            return res.status(400).json({ 
                success: false, 
                error: 'Coin and amount required' 
            });
        }

        const coinUpper = coin.toUpperCase();
        const coinConfig = config.COINS[coinUpper];

        if (!coinConfig) {
            return res.status(400).json({ 
                success: false, 
                error: 'Invalid coin' 
            });
        }

        const amountNum = parseFloat(amount);
        if (isNaN(amountNum) || amountNum < coinConfig.minDeposit) {
            return res.status(400).json({ 
                success: false, 
                error: `Minimum deposit is ${coinConfig.minDeposit} ${coinUpper}` 
            });
        }

        // Get random deposit address
        const depositAddress = getRandomAddress(coinUpper);
        if (!depositAddress) {
            return res.status(500).json({ 
                success: false, 
                error: 'Deposit address not available' 
            });
        }

        // Create deposit record
        const deposit = Deposit.create({
            user_id: userId,
            coin: coinUpper,
            amount: amountNum,
            address: depositAddress
        });

        // Create transaction record
        Transaction.create({
            user_id: userId,
            type: 'deposit',
            coin: coinUpper,
            amount: amountNum,
            status: 'pending',
            to_address: depositAddress,
            description: `Deposit ${amountNum} ${coinUpper}`
        });

        // Log activity
        Activity.create({
            user_id: userId,
            type: 'deposit',
            title: `Deposit Requested`,
            description: `${amountNum} ${coinUpper}`,
            amount: amountNum,
            coin: coinUpper
        });

        res.json({
            success: true,
            data: {
                deposit_id: deposit.id,
                coin: coinUpper,
                amount: amountNum,
                address: depositAddress,
                min_deposit: coinConfig.minDeposit,
                status: 'pending',
                expires_in: '5 minutes'
            }
        });

    } catch (error) {
        console.error('Deposit error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// POST /api/wallet/withdraw - Create withdrawal request
router.post('/withdraw', authenticateToken, (req, res) => {
    try {
        const userId = req.user.userId;
        const { coin, amount } = req.body;

        if (!coin || !amount) {
            return res.status(400).json({ 
                success: false, 
                error: 'Coin and amount required' 
            });
        }

        const coinUpper = coin.toUpperCase();
        const coinConfig = config.COINS[coinUpper];

        if (!coinConfig) {
            return res.status(400).json({ 
                success: false, 
                error: 'Invalid coin' 
            });
        }

        const amountNum = parseFloat(amount);
        if (isNaN(amountNum) || amountNum < coinConfig.minWithdraw) {
            return res.status(400).json({ 
                success: false, 
                error: `Minimum withdrawal is ${coinConfig.minWithdraw} ${coinUpper}` 
            });
        }

        // Check if user has registered wallet
        const wallet = Wallet.getByUserAndCoin(userId, coinUpper);
        if (!wallet) {
            return res.status(400).json({ 
                success: false, 
                error: `Please register a ${coinUpper} wallet address first` 
            });
        }

        // Check balance
        const balance = Balance.getOrCreate(userId, coinUpper);
        const totalBalance = balance.active_investment + balance.bonus_balance;

        if (amountNum > totalBalance) {
            return res.status(400).json({ 
                success: false, 
                error: 'Insufficient balance' 
            });
        }

        // Create withdrawal record
        const withdrawal = Withdrawal.create({
            user_id: userId,
            coin: coinUpper,
            amount: amountNum,
            to_address: wallet.address
        });

        // Deduct from balance (from active investment first, then bonus)
        let remaining = amountNum;
        let newActive = balance.active_investment;
        let newBonus = balance.bonus_balance;

        if (newActive >= remaining) {
            newActive -= remaining;
            remaining = 0;
        } else {
            remaining -= newActive;
            newActive = 0;
            newBonus -= remaining;
        }

        Balance.update(userId, coinUpper, {
            active_investment: newActive,
            bonus_balance: newBonus,
            total_withdrawn: balance.total_withdrawn + amountNum
        });

        // Create transaction record
        Transaction.create({
            user_id: userId,
            type: 'withdraw',
            coin: coinUpper,
            amount: -amountNum,
            status: 'pending',
            to_address: wallet.address,
            description: `Withdrawal ${amountNum} ${coinUpper}`
        });

        // Log activity
        Activity.create({
            user_id: userId,
            type: 'withdraw',
            title: `Withdrawal Requested`,
            description: `${amountNum} ${coinUpper} to ${wallet.address.substring(0, 15)}...`,
            amount: -amountNum,
            coin: coinUpper
        });

        res.json({
            success: true,
            data: {
                withdrawal_id: withdrawal.id,
                coin: coinUpper,
                amount: amountNum,
                to_address: wallet.address,
                status: 'pending',
                message: 'Withdrawal request submitted for admin approval'
            }
        });

    } catch (error) {
        console.error('Withdraw error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// GET /api/wallet/transactions - Get transaction history
router.get('/transactions', authenticateToken, (req, res) => {
    try {
        const userId = req.user.userId;
        const limit = parseInt(req.query.limit) || 50;

        const transactions = Transaction.getByUser(userId, limit);

        res.json({
            success: true,
            data: transactions.map(tx => ({
                id: tx.id,
                type: tx.type,
                coin: tx.coin,
                amount: tx.amount,
                status: tx.status,
                tx_hash: tx.tx_hash,
                description: tx.description,
                created_at: tx.created_at,
                confirmed_at: tx.confirmed_at
            }))
        });
    } catch (error) {
        console.error('Transactions error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// GET /api/wallet/earning-plans - Get earning plans
router.get('/earning-plans', (req, res) => {
    res.json({
        success: true,
        data: config.EARNING_PLANS
    });
});

module.exports = router;
