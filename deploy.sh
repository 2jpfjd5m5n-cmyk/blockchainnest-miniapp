#!/bin/bash
# BlockchainNest Mini App Deployment Script

echo "🚀 BlockchainNest Mini App Deployment"
echo "======================================"

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js 18+"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js 18+ required. Current: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v)"

# Setup Backend
echo ""
echo "📦 Setting up Backend..."
cd backend
npm install

# Create .env if not exists
if [ ! -f .env ]; then
    cp .env.example .env
    echo "⚠️  Created .env from template. Please edit it with your values!"
fi

# Setup database
mkdir -p data
node scripts/setup-db.js

echo "✅ Backend ready!"
echo "   Start with: npm start"
echo "   Dev mode: npm run dev"

cd ..

# Setup WebApp
echo ""
echo "📦 WebApp is static files - ready to deploy!"
echo "   Deploy webapp/ folder to Vercel/Netlify"

# Setup Bot
echo ""
echo "🤖 Bot Setup:"
echo "   1. Install dependencies: npm install node-telegram-bot-api"
echo "   2. Run: node bot/bot.js"

echo ""
echo "======================================"
echo "🎉 Setup Complete!"
echo ""
echo "Next steps:"
echo "1. Edit backend/.env with your BOT_TOKEN and JWT_SECRET"
echo "2. Deploy backend/ to Vercel"
echo "3. Deploy webapp/ to Vercel/Netlify"
echo "4. Configure BotFather with Mini App URL"
echo "5. Create BlockNest/Address/ files"
echo "6. Run the bot"
