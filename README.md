# 🚀 BlockchainNest Mini App v2.0

Complete Telegram Mini App system for **@BlockchainNest_bot** - Multi-Coin Crypto Management Platform.

## ✨ Features

- 📊 **Real-time Dashboard** with animated statistics
- 💰 **4-Coin Support**: USDT, POL (MATIC), TRX, BTC
- 💵 **Deposit System** with address generation from file
- 🏧 **Withdrawal System** with admin approval
- 👛 **Wallet Registration** with address validation
- 👥 **Referral Program** with 10% bonus
- 📈 **Earning Plans** V1-V4 with daily returns up to +70%
- 🔔 **Activity Tracking** and notifications
- 🎨 **Dark/Light Mode** auto-detection
- 📱 **Fully Responsive** - works on all devices
- 🔗 **Telegram WebApp API** full integration
- 🔐 **JWT Authentication** with Telegram initData validation
- 🗄️ **SQLite Database** with WAL mode

## 📁 Project Structure

```
blockchainnest-miniapp/
├── backend/                 # Node.js Backend API
│   ├── server.js           # Main server entry
│   ├── config.js           # Configuration
│   ├── db.js               # SQLite database layer
│   ├── package.json        # Dependencies
│   ├── .env.example        # Environment template
│   ├── vercel.json         # Vercel deployment config
│   ├── middleware/
│   │   ├── auth.js         # Telegram auth + JWT
│   │   └── cors.js         # CORS configuration
│   ├── routes/
│   │   ├── auth.js         # Auth endpoints
│   │   ├── wallet.js       # Wallet/Deposit/Withdraw
│   │   ├── analytics.js    # Stats & activity
│   │   └── bot.js          # Telegram webhook
│   └── scripts/
│       └── setup-db.js     # Database setup
├── webapp/                 # Frontend Mini App
│   ├── index.html          # Main HTML
│   ├── style.css           # Complete styles
│   └── app.js              # Frontend logic
├── bot/                    # Telegram Bot
│   └── bot.js              # Bot commands & handlers
└── README.md               # This file
```

## 🚀 Quick Deploy Guide

### Step 1: Deploy Backend (Vercel)

1. **Create GitHub Repository**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git push origin main
   ```

2. **Deploy to Vercel**
   - Go to [vercel.com](https://vercel.com)
   - Import your GitHub repository
   - Set root directory to `backend/`
   - Add environment variables (see below)
   - Deploy!

3. **Environment Variables** (in Vercel Dashboard)
   ```
   BOT_TOKEN=8307584004:AAG-okH4who7tdLjbuB6r3YvFGFhmnfZQsw
   JWT_SECRET=your-super-secret-key-min-32-chars-long
   CORS_ORIGINS=https://your-miniapp.vercel.app,https://t.me
   NODE_ENV=production
   ```

### Step 2: Deploy WebApp (Vercel/Netlify)

1. **Deploy `webapp/` folder**
   - Create new project on Vercel/Netlify
   - Set root directory to `webapp/`
   - Deploy!
   - Note the URL (e.g., `https://blockchainnest.vercel.app`)

### Step 3: Configure Telegram Bot

1. **Open @BotFather**
2. Send `/mybots`
3. Select **@BlockchainNest_bot**
4. Tap **"Bot Settings"** → **"Menu Button"** → **"Configure menu button"**
5. Enter your Mini App URL
6. Set button text: `🚀 Open App`

### Step 4: Setup Address Files

Create these files on your server (where bot runs):

```
BlockNest/
├── Address/
│   ├── address_usdt.txt    # One address per line
│   ├── address_pol.txt
│   ├── address_trx.txt
│   └── address_btc.txt
├── ID/                     # Auto-created
└── REG/                    # Auto-created
```

### Step 5: Run the Bot

```bash
cd bot/
npm install node-telegram-bot-api
node bot.js
```

Or integrate `bot.js` into your existing `botnest.py` system.

## 🔧 Configuration

### Coin Settings (config.js)

```javascript
COINS: {
    USDT: {
        name: 'USDT',
        network: 'EVM (Ethereum/Polygon)',
        minDeposit: 5,
        minWithdraw: 5,
        color: '#26A17B'
    },
    POL: {
        name: 'POL',
        network: 'Polygon PoS',
        minDeposit: 35,
        minWithdraw: 50,
        color: '#8247E5'
    },
    TRX: {
        name: 'TRX',
        network: 'TRON Network',
        minDeposit: 15,
        minWithdraw: 15,
        color: '#FF060A'
    },
    BTC: {
        name: 'BTC',
        network: 'Bitcoin Network',
        minDeposit: 0.00005,
        minWithdraw: 0.00005,
        color: '#F7931A'
    }
}
```

### Earning Plans

| Level | USDT | POL | TRX | BTC | Daily Return |
|-------|------|-----|-----|-----|-------------|
| V1 | 5-16 | 50-150 | 12-50 | 0.00005-0.00015 | +17% |
| V2 | 16-35 | 150-500 | 50-125 | 0.00015-0.0004 | +26% |
| V3 | 35-75 | 500-2000 | 125-500 | 0.0004-0.0015 | +35% |
| V4 | 75+ | 2000+ | 500+ | 0.0015+ | +70% |

## 🔐 Security

### Telegram initData Validation

```javascript
function validateTelegramData(initData) {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    params.delete('hash');

    const dataCheckString = Array.from(params.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => `${key}=${value}`)
        .join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData')
        .update(BOT_TOKEN).digest();

    const checkHash = crypto.createHmac('sha256', secretKey)
        .update(dataCheckString).digest('hex');

    return hash === checkHash;
}
```

### JWT Authentication

- Tokens expire after 7 days
- Stored in localStorage
- Sent via Authorization header

## 📱 API Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/login` | Login with Telegram initData | No |
| GET | `/api/auth/me` | Get current user | JWT |
| GET | `/api/wallet` | Get wallet info | JWT |
| POST | `/api/wallet/register` | Register wallet address | JWT |
| POST | `/api/wallet/deposit` | Create deposit | JWT |
| POST | `/api/wallet/withdraw` | Create withdrawal | JWT |
| GET | `/api/wallet/transactions` | Transaction history | JWT |
| GET | `/api/wallet/earning-plans` | Earning plans | No |
| GET | `/api/analytics/overview` | User analytics | JWT |
| GET | `/api/analytics/activity` | Activity log | JWT |
| GET | `/api/analytics/global` | Platform stats | No |
| POST | `/webhook` | Telegram webhook | No |

## 🎨 Telegram WebApp Features Used

| Feature | Implementation |
|---------|---------------|
| `tg.ready()` | App initialization |
| `tg.expand()` | Full-screen mode |
| `tg.themeParams` | Auto theme detection |
| `tg.setHeaderColor()` | Header theming |
| `tg.MainButton` | Quick deposit button |
| `tg.BackButton` | Navigation |
| `tg.sendData()` | Data to bot |
| `tg.showPopup()` | Native dialogs |
| `tg.enableClosingConfirmation()` | Prevent accidental close |

## 🛠️ Development

### Local Testing

```bash
# Backend
cd backend/
npm install
npm run dev

# WebApp (open index.html in browser)
# Or use live-server
cd webapp/
npx live-server --port=8080
```

### Testing with ngrok

```bash
npx ngrok http 8080
# Update BotFather with HTTPS URL
```

## 📦 Dependencies

### Backend
- express ^4.18.2
- cors ^2.8.5
- helmet ^7.1.0
- jsonwebtoken ^9.0.2
- better-sqlite3 ^9.4.3
- express-rate-limit ^7.1.5

### Bot
- node-telegram-bot-api ^0.64.0

## 📄 License

MIT License - Free for commercial use.

## 🤝 Support

- Telegram: [@NestBlock](https://t.me/NestBlock)
- Channel: [@BlockchainNestCOM](https://t.me/BlockchainNestCOM)

---

**Built for @BlockchainNest_bot** 🚀
