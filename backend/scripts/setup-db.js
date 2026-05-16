/* ============================================
   DATABASE SETUP SCRIPT
   Run: node scripts/setup-db.js
   ============================================ */

const { initDatabase } = require('../db');

console.log('🔧 Setting up BlockchainNest database...');
initDatabase();
console.log('✅ Database setup complete!');
