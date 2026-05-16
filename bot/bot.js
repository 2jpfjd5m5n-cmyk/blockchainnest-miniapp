/* ============================================
   BLOCKCHAINNEST TELEGRAM BOT
   Mini App Integration + Commands
   ============================================ */

const TelegramBot = require('node-telegram-bot-api');
const config = require('./config');
const { User, Wallet, Balance, Transaction, Deposit, Withdrawal, Activity, Referral, Stats } = require('./db');

const bot = new TelegramBot(config.BOT_TOKEN, { polling: true });

// Store bot instance globally for webhook
if (typeof global !== 'undefined') {
    global.botInstance = bot;
}

// ==================== KEYBOARDS ====================
function getMainMenu() {
    return {
        reply_markup: {
            keyboard: [
                [{ text: '📊 Dashboard' }, { text: '💰 Deposit' }],
                [{ text: '🏧 Withdraw' }, { text: '👛 Wallet' }],
                [{ text: '👥 Referral' }, { text: '⚙️ Settings' }],
                [{ text: '📱 Open Mini App' }]
            ],
            resize_keyboard: true
        }
    };
}

function getDepositMenu() {
    return {
        reply_markup: {
            keyboard: [
                [{ text: '💵 USDT' }, { text: '🔷 POL' }],
                [{ text: '⚡ TRX' }, { text: '₿ BTC' }],
                [{ text: '🔙 Back' }]
            ],
            resize_keyboard: true
        }
    };
}

function getWithdrawMenu() {
    return {
        reply_markup: {
            keyboard: [
                [{ text: '💵 W-USDT' }, { text: '🔷 W-POL' }],
                [{ text: '⚡ W-TRX' }, { text: '₿ W-BTC' }],
                [{ text: '🔙 Back' }]
            ],
            resize_keyboard: true
        }
    };
}

// ==================== COMMANDS ====================
// /start command
bot.onText(/\/start(\s+(.+))?/, async (msg, match) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const firstName = msg.from.first_name || '';
    const lastName = msg.from.last_name || '';
    const username = msg.from.username || '';

    // Handle referral
    const referrerId = match && match[2] ? match[2].trim() : null;

    // Save user to database
    const user = User.create(userId.toString(), {
        username: username,
        first_name: firstName,
        last_name: lastName,
        referrer_id: referrerId
    });

    // Save to BlockNest/ID folder
    const fs = require('fs');
    const path = require('path');
    const idDir = config.ID_DIR;

    if (!fs.existsSync(idDir)) {
        fs.mkdirSync(idDir, { recursive: true });
    }

    const existingFiles = fs.readdirSync(idDir).filter(f => f.startsWith('ID_') && f.endsWith('.txt'));
    const idNumber = existingFiles.length + 1;
    const idFile = path.join(idDir, `ID_${idNumber}.txt`);

    fs.writeFileSync(idFile,
        `Telegram ID: ${userId}
` +
        `Username: ${username || 'N/A'}
` +
        `Name: ${firstName} ${lastName || ''}
` +
        `Joined: ${new Date().toISOString()}
` +
        `${referrerId ? `Referrer: ${referrerId}
` : ''}`
    );

    // Process referral
    if (referrerId && referrerId !== userId.toString()) {
        try {
            Referral.create(referrerId, userId.toString());
            User.incrementReferralCount(referrerId);

            // Notify referrer
            bot.sendMessage(referrerId,
                `🎉 <b>New Referral!</b>\n` +
                `User <code>${userId}</code> joined using your link.`,
                { parse_mode: 'HTML' }
            );
        } catch (e) {
            console.error('Referral error:', e);
        }
    }

    // Send welcome message with Mini App button
    const webAppUrl = process.env.MINI_APP_URL || 'https://your-miniapp.vercel.app';

    bot.sendMessage(chatId,
        `🚀 <b>Welcome to BlockchainNest!</b>\n\n` +
        `Smart crypto management platform with daily earnings up to <b>+70%</b>.\n\n` +
        `✅ 4 Coins: USDT, POL, TRX, BTC\n` +
        `✅ Daily compounding interest\n` +
        `✅ Instant withdrawals\n` +
        `✅ Referral bonuses\n\n` +
        `Tap the button below to open the Mini App:`,
        {
            parse_mode: 'HTML',
            reply_markup: {
                inline_keyboard: [[
                    { text: '🚀 Open Mini App', web_app: { url: webAppUrl } }
                ]]
            }
        }
    );

    // Also send main menu
    setTimeout(() => {
        bot.sendMessage(chatId, 'Choose an option:', getMainMenu());
    }, 1000);
});

// /ref command
bot.onText(/\/ref/, async (msg) => {
    const userId = msg.from.id;
    const botInfo = await bot.getMe();
    const refLink = `https://t.me/${botInfo.username}?start=${userId}`;

    bot.sendMessage(msg.chat.id,
        `🔗 <b>Your Referral Link</b>\n\n` +
        `<code>${refLink}</code>\n\n` +
        `📌 Share this link with your friends.\n` +
        `Every friend who joins and deposits gives you <b>10% bonus</b>!`,
        { parse_mode: 'HTML' }
    );
});

// /balance command
bot.onText(/\/balance/, async (msg) => {
    const userId = msg.from.id;
    const user = User.getByTelegramId(userId.toString());

    if (!user) {
        bot.sendMessage(msg.chat.id, 'Please start the bot first with /start');
        return;
    }

    const balances = Balance.getAllByUser(user.id);
    let balanceText = `⭐ <b>Your Balances</b>\n\n`;

    const coins = ['USDT', 'POL', 'TRX', 'BTC'];
    coins.forEach(coin => {
        const bal = balances.find(b => b.coin === coin);
        const active = bal ? bal.active_investment : 0;
        const bonus = bal ? bal.bonus_balance : 0;
        balanceText += `<b>${coin}:</b> ${active + bonus} (Invested: ${active}, Bonus: ${bonus})\n`;
    });

    bot.sendMessage(msg.chat.id, balanceText, { parse_mode: 'HTML' });
});

// ==================== MESSAGE HANDLERS ====================
bot.on('message', async (msg) => {
    const text = msg.text;
    const chatId = msg.chat.id;
    const userId = msg.from.id;

    if (!text) return;

    // Open Mini App
    if (text === '📱 Open Mini App') {
        const webAppUrl = process.env.MINI_APP_URL || 'https://your-miniapp.vercel.app';
        bot.sendMessage(chatId,
            '🚀 <b>Open BlockchainNest Mini App</b>',
            {
                parse_mode: 'HTML',
                reply_markup: {
                    inline_keyboard: [[
                        { text: '🚀 Launch App', web_app: { url: webAppUrl } }
                    ]]
                }
            }
        );
        return;
    }

    // Dashboard
    if (text === '📊 Dashboard') {
        bot.sendMessage(chatId,
            `📊 <b>BlockchainNest Dashboard</b>\n\n` +
            `💰 Total Deposits: $2.4M\n` +
            `👥 Active Users: 1,247\n` +
            `📈 Daily Earnings: +17%\n` +
            `💎 Total Transactions: 4,521\n\n` +
            `Open the Mini App for detailed stats!`,
            { parse_mode: 'HTML' }
        );
        return;
    }

    // Deposit menu
    if (text === '💰 Deposit') {
        bot.sendMessage(chatId, '💰 <b>Select coin to deposit:</b>', { parse_mode: 'HTML', ...getDepositMenu() });
        return;
    }

    // Withdraw menu
    if (text === '🏧 Withdraw') {
        bot.sendMessage(chatId, '🏧 <b>Select coin to withdraw:</b>', { parse_mode: 'HTML', ...getWithdrawMenu() });
        return;
    }

    // Wallet
    if (text === '👛 Wallet') {
        const user = User.getByTelegramId(userId.toString());
        if (!user) {
            bot.sendMessage(chatId, 'Please start the bot first with /start');
            return;
        }

        const wallets = Wallet.getByUser(user.id);
        let walletText = `👛 <b>Your Registered Wallets</b>\n\n`;

        const coins = ['USDT', 'POL', 'TRX', 'BTC'];
        coins.forEach(coin => {
            const wallet = wallets.find(w => w.coin === coin);
            if (wallet) {
                walletText += `<b>${coin}:</b> <code>${wallet.address}</code>\n`;
            } else {
                walletText += `<b>${coin}:</b> Not registered\n`;
            }
        });

        walletText += `\nUse the Mini App to register wallet addresses.`;
        bot.sendMessage(chatId, walletText, { parse_mode: 'HTML' });
        return;
    }

    // Referral
    if (text === '👥 Referral') {
        const botInfo = await bot.getMe();
        const refLink = `https://t.me/${botInfo.username}?start=${userId}`;

        const user = User.getByTelegramId(userId.toString());
        const refStats = user ? Referral.getStats(user.telegram_id) : { total_referrals: 0 };

        bot.sendMessage(chatId,
            `👥 <b>Referral Program</b>\n\n` +
            `🔗 <b>Your Link:</b>\n<code>${refLink}</code>\n\n` +
            `👤 <b>Referrals:</b> ${refStats.total_referrals || 0}\n` +
            `💰 <b>Earnings:</b> ${refStats.total_bonus_usdt || 0} USDT\n\n` +
            `Earn <b>10% bonus</b> on every deposit your referrals make!`,
            { parse_mode: 'HTML' }
        );
        return;
    }

    // Settings
    if (text === '⚙️ Settings') {
        bot.sendMessage(chatId,
            `⚙️ <b>Settings</b>\n\n` +
            `• Notifications: ON\n` +
            `• Dark Mode: ON\n` +
            `• Language: English\n\n` +
            `Use the Mini App for more settings.`,
            { parse_mode: 'HTML' }
        );
        return;
    }

    // Back button
    if (text === '🔙 Back') {
        bot.sendMessage(chatId, '🔙 Back to main menu:', getMainMenu());
        return;
    }
});

// ==================== WEB APP DATA ====================
bot.on('web_app_data', async (msg) => {
    try {
        const data = JSON.parse(msg.web_app_data.data);
        const userId = msg.from.id;

        if (data.action === 'deposit') {
            bot.sendMessage(msg.chat.id,
                `💰 <b>Deposit Requested</b>\n\n` +
                `Coin: ${data.coin}\n` +
                `Amount: ${data.amount}\n` +
                `Address: <code>${data.address}</code>\n\n` +
                `Please send the exact amount to the address above.`,
                { parse_mode: 'HTML' }
            );
        }

        if (data.action === 'withdraw') {
            bot.sendMessage(msg.chat.id,
                `🏧 <b>Withdrawal Requested</b>\n\n` +
                `Coin: ${data.coin}\n` +
                `Amount: ${data.amount}\n\n` +
                `Your request has been submitted for admin approval.`,
                { parse_mode: 'HTML' }
            );
        }
    } catch (error) {
        console.error('WebApp data error:', error);
    }
});

console.log('🤖 Telegram Bot initialized');

module.exports = bot;
