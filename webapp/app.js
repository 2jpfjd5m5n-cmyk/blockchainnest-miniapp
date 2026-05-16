/* ============================================
   BLOCKCHAINNEST MINI APP v2.0
   Multi-Coin Crypto Management Platform
   ============================================ */

const API_BASE = 'https://blockchainnest-api.vercel.app';

const AppState = {
    currentPage: 'home',
    user: null,
    token: localStorage.getItem('bn_token') || null,
    theme: 'dark',
    selectedCoin: 'USDT',
    walletData: {},
    transactions: [],
    isLoading: false
};

let tg = null;

// ==================== TELEGRAM INIT ====================
function initTelegram() {
    if (window.Telegram && window.Telegram.WebApp) {
        tg = window.Telegram.WebApp;
        tg.ready();
        tg.expand();

        const theme = tg.themeParams;
        if (theme) {
            document.documentElement.style.setProperty('--tg-theme-bg-color', theme.bg_color || '#0f0f23');
            document.documentElement.style.setProperty('--tg-theme-text-color', theme.text_color || '#ffffff');
            document.documentElement.style.setProperty('--tg-theme-hint-color', theme.hint_color || '#8b8db2');
            document.documentElement.style.setProperty('--tg-theme-secondary-bg-color', theme.secondary_bg_color || '#1a1a2e');
        }

        tg.onEvent('themeChanged', () => location.reload());

        if (tg.initDataUnsafe && tg.initDataUnsafe.user) {
            AppState.user = tg.initDataUnsafe.user;
        }

        tg.setHeaderColor('secondary_bg_color');
        tg.setBackgroundColor('bg_color');
        tg.MainButton.setText('💰 Quick Deposit');
        tg.MainButton.setParams({ color: '#6366f1', text_color: '#ffffff' });
        tg.MainButton.onClick(() => navigateTo('deposit'));
        tg.BackButton.onClick(() => navigateTo('home'));
        tg.enableClosingConfirmation();
    } else {
        console.log('⚠️ Demo mode - not in Telegram');
        AppState.user = { id: 123456789, first_name: 'Demo', last_name: 'User', username: 'demo_user' };
    }
}

// ==================== API REQUESTS ====================
async function apiRequest(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    if (AppState.token) headers['Authorization'] = `Bearer ${AppState.token}`;
    if (endpoint === '/api/auth/login' && tg) headers['X-Telegram-Init-Data'] = tg.initData;

    try {
        const response = await fetch(url, { ...options, headers });
        if (!response.ok) {
            if (response.status === 401) {
                localStorage.removeItem('bn_token');
                AppState.token = null;
                showToast('Session expired. Please reopen the app.', 'error');
            }
            throw new Error(`HTTP ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// ==================== AUTHENTICATION ====================
async function authenticate() {
    if (!tg || !tg.initData) return;
    try {
        const data = await apiRequest('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ initData: tg.initData })
        });
        if (data.success) {
            AppState.token = data.data.token;
            AppState.user = data.data.user;
            localStorage.setItem('bn_token', data.data.token);
            updateUserInfo();
            showToast('Welcome back!', 'success');
        }
    } catch (error) {
        console.error('Authentication failed:', error);
    }
}

// ==================== DATA LOADING ====================
async function loadDashboardData() {
    if (!AppState.token) return;
    try {
        const [walletData, txData, activityData, statsData] = await Promise.all([
            apiRequest('/api/wallet').catch(() => null),
            apiRequest('/api/wallet/transactions?limit=5').catch(() => null),
            apiRequest('/api/analytics/activity?limit=5').catch(() => null),
            apiRequest('/api/analytics/global').catch(() => null)
        ]);

        if (walletData?.success) {
            AppState.walletData = walletData.data;
            renderCoinBalances(walletData.data);
        } else {
            renderDemoBalances();
        }

        if (txData?.success) {
            AppState.transactions = txData.data;
            renderTransactions(txData.data);
        } else {
            renderDemoTransactions();
        }

        if (activityData?.success) renderActivity(activityData.data);
        else renderDemoActivity();

        if (statsData?.success) updateStatsReal(statsData.data);

    } catch (error) {
        console.error('Dashboard error:', error);
        renderDemoBalances();
        renderDemoTransactions();
        renderDemoActivity();
    }
}

async function loadWalletPage() {
    try {
        const [walletData, txData] = await Promise.all([
            apiRequest('/api/wallet').catch(() => null),
            apiRequest('/api/wallet/transactions').catch(() => null)
        ]);

        if (walletData?.success) {
            renderWalletList(walletData.data);
        }
        if (txData?.success) {
            renderTransactionList(txData.data);
        }
    } catch (error) {
        renderDemoWalletList();
        renderDemoTransactionList();
    }
}

async function loadPlansPage() {
    try {
        const data = await apiRequest('/api/wallet/earning-plans');
        if (data?.success) renderPlans(data.data);
        else renderDemoPlans();
    } catch (error) {
        renderDemoPlans();
    }
}

// ==================== RENDER FUNCTIONS ====================
function renderCoinBalances(data) {
    const container = document.getElementById('coins-list');
    if (!container) return;

    const coins = [
        { key: 'USDT', name: 'Tether', icon: '💵', color: '#26A17B' },
        { key: 'POL', name: 'Polygon', icon: '🔷', color: '#8247E5' },
        { key: 'TRX', name: 'TRON', icon: '⚡', color: '#FF060A' },
        { key: 'BTC', name: 'Bitcoin', icon: '₿', color: '#F7931A' }
    ];

    container.innerHTML = coins.map((coin, i) => {
        const coinData = data[coin.key] || {};
        const balance = (coinData.active_investment || 0) + (coinData.bonus_balance || 0);
        const formatted = coin.key === 'BTC' ? balance.toFixed(8) : balance.toFixed(2);

        return `
            <div class="coin-card stagger-${Math.min(i+1,4)}" data-coin="${coin.key}">
                <div class="coin-icon-large" style="background: ${coin.color}20; color: ${coin.color}">${coin.icon}</div>
                <div class="coin-info">
                    <div class="coin-name">${coin.name}</div>
                    <div class="coin-balance">${formatted} ${coin.key}</div>
                    <div class="coin-invested">Invested: ${coinData.active_investment || 0} ${coin.key}</div>
                </div>
                <div class="coin-bonus">+${coinData.bonus_balance || 0} bonus</div>
            </div>
        `;
    }).join('');
}

function renderDemoBalances() {
    const container = document.getElementById('coins-list');
    if (!container) return;

    const demoData = [
        { key: 'USDT', name: 'Tether', icon: '💵', color: '#26A17B', balance: 125.50, invested: 100, bonus: 25.50 },
        { key: 'POL', name: 'Polygon', icon: '🔷', color: '#8247E5', balance: 350.00, invested: 300, bonus: 50.00 },
        { key: 'TRX', name: 'TRON', icon: '⚡', color: '#FF060A', balance: 2500.00, invested: 2000, bonus: 500.00 },
        { key: 'BTC', name: 'Bitcoin', icon: '₿', color: '#F7931A', balance: 0.0025, invested: 0.002, bonus: 0.0005 }
    ];

    container.innerHTML = demoData.map((coin, i) => `
        <div class="coin-card stagger-${Math.min(i+1,4)}" data-coin="${coin.key}">
            <div class="coin-icon-large" style="background: ${coin.color}20; color: ${coin.color}">${coin.icon}</div>
            <div class="coin-info">
                <div class="coin-name">${coin.name}</div>
                <div class="coin-balance">${coin.balance} ${coin.key}</div>
                <div class="coin-invested">Invested: ${coin.invested} ${coin.key}</div>
            </div>
            <div class="coin-bonus">+${coin.bonus} bonus</div>
        </div>
    `).join('');
}

function renderWalletList(data) {
    const container = document.getElementById('wallet-list');
    if (!container) return;

    const coins = [
        { key: 'USDT', name: 'Tether USD', icon: '💵', color: '#26A17B', network: 'ERC-20 / TRC-20' },
        { key: 'POL', name: 'Polygon', icon: '🔷', color: '#8247E5', network: 'Polygon PoS' },
        { key: 'TRX', name: 'TRON', icon: '⚡', color: '#FF060A', network: 'TRON Network' },
        { key: 'BTC', name: 'Bitcoin', icon: '₿', color: '#F7931A', network: 'Bitcoin Network' }
    ];

    container.innerHTML = coins.map((coin, i) => {
        const coinData = data[coin.key] || {};
        const isRegistered = coinData.registered;
        const address = coinData.address || 'Not registered';

        return `
            <div class="wallet-item stagger-${Math.min(i+1,4)}">
                <div class="wallet-coin-header">
                    <div class="wallet-coin-icon" style="background: ${coin.color}20; color: ${coin.color}">${coin.icon}</div>
                    <div class="wallet-coin-info">
                        <div class="wallet-coin-name">${coin.name}</div>
                        <div class="wallet-coin-network">${coin.network}</div>
                    </div>
                    <div class="wallet-coin-status ${isRegistered ? 'registered' : 'not-registered'}">
                        ${isRegistered ? '✓ Registered' : 'Not Registered'}
                    </div>
                </div>
                <div class="wallet-address-box">
                    <code>${address}</code>
                    ${isRegistered ? `<button class="copy-btn small" onclick="copyToClipboard('${address}')">Copy</button>` : ''}
                </div>
                ${!isRegistered ? `
                    <div class="wallet-register-form">
                        <input type="text" placeholder="Paste your ${coin.key} address" id="reg-${coin.key}" class="reg-input">
                        <button class="secondary-btn" onclick="registerWallet('${coin.key}')">Register</button>
                    </div>
                ` : ''}
                <div class="wallet-balance-row">
                    <span>Balance: <b>${coinData.active_investment || 0} ${coin.key}</b></span>
                    <span>Bonus: <b>${coinData.bonus_balance || 0} ${coin.key}</b></span>
                </div>
            </div>
        `;
    }).join('');
}

function renderDemoWalletList() {
    const container = document.getElementById('wallet-list');
    if (!container) return;

    const demoWallets = [
        { key: 'USDT', name: 'Tether USD', icon: '💵', color: '#26A17B', network: 'ERC-20 / TRC-20', registered: true, address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb', balance: 125.50, bonus: 25.50 },
        { key: 'POL', name: 'Polygon', icon: '🔷', color: '#8247E5', network: 'Polygon PoS', registered: false, address: 'Not registered', balance: 0, bonus: 0 },
        { key: 'TRX', name: 'TRON', icon: '⚡', color: '#FF060A', network: 'TRON Network', registered: true, address: 'TYMCcXJV7RwdHiWoNoKafVr5m6EYp8fjkD', balance: 2500, bonus: 500 },
        { key: 'BTC', name: 'Bitcoin', icon: '₿', color: '#F7931A', network: 'Bitcoin Network', registered: false, address: 'Not registered', balance: 0, bonus: 0 }
    ];

    container.innerHTML = demoWallets.map((coin, i) => `
        <div class="wallet-item stagger-${Math.min(i+1,4)}">
            <div class="wallet-coin-header">
                <div class="wallet-coin-icon" style="background: ${coin.color}20; color: ${coin.color}">${coin.icon}</div>
                <div class="wallet-coin-info">
                    <div class="wallet-coin-name">${coin.name}</div>
                    <div class="wallet-coin-network">${coin.network}</div>
                </div>
                <div class="wallet-coin-status ${coin.registered ? 'registered' : 'not-registered'}">
                    ${coin.registered ? '✓ Registered' : 'Not Registered'}
                </div>
            </div>
            <div class="wallet-address-box">
                <code>${coin.address}</code>
                ${coin.registered ? `<button class="copy-btn small" onclick="copyToClipboard('${coin.address}')">Copy</button>` : ''}
            </div>
            ${!coin.registered ? `
                <div class="wallet-register-form">
                    <input type="text" placeholder="Paste your ${coin.key} address" id="reg-${coin.key}" class="reg-input">
                    <button class="secondary-btn" onclick="registerWallet('${coin.key}')">Register</button>
                </div>
            ` : ''}
            <div class="wallet-balance-row">
                <span>Balance: <b>${coin.balance} ${coin.key}</b></span>
                <span>Bonus: <b>${coin.bonus} ${coin.key}</b></span>
            </div>
        </div>
    `).join('');
}

function renderTransactions(transactions) {
    const container = document.getElementById('transactions-list');
    if (!container) return;

    if (transactions.length === 0) {
        container.innerHTML = '<div class="empty-state">No transactions yet</div>';
        return;
    }

    container.innerHTML = transactions.slice(0, 5).map((tx, i) => `
        <div class="transaction-item stagger-${Math.min(i+1,4)}">
            <div class="tx-icon ${tx.type}">${tx.type === 'deposit' ? '↓' : tx.type === 'withdraw' ? '↑' : '⇄'}</div>
            <div class="tx-info">
                <div class="tx-title">${tx.description || tx.type}</div>
                <div class="tx-time">${formatTime(tx.created_at)}</div>
            </div>
            <div class="tx-amount ${tx.type}">
                <div>${tx.amount > 0 ? '+' : ''}${tx.amount} ${tx.coin}</div>
                <div class="tx-status">${tx.status}</div>
            </div>
        </div>
    `).join('');
}

function renderDemoTransactions() {
    const container = document.getElementById('transactions-list');
    if (!container) return;

    const txs = [
        { type: 'deposit', title: 'Deposit USDT', time: '2 hours ago', amount: '+125.50', coin: 'USDT', status: 'confirmed' },
        { type: 'withdraw', title: 'Withdrawal TRX', time: '1 day ago', amount: '-500.00', coin: 'TRX', status: 'pending' },
        { type: 'deposit', title: 'Deposit POL', time: '3 days ago', amount: '+350.00', coin: 'POL', status: 'confirmed' },
        { type: 'bonus', title: 'Referral Bonus', time: '5 days ago', amount: '+25.00', coin: 'USDT', status: 'confirmed' }
    ];

    container.innerHTML = txs.map((tx, i) => `
        <div class="transaction-item stagger-${Math.min(i+1,4)}">
            <div class="tx-icon ${tx.type}">${tx.type === 'deposit' ? '↓' : tx.type === 'withdraw' ? '↑' : '⇄'}</div>
            <div class="tx-info">
                <div class="tx-title">${tx.title}</div>
                <div class="tx-time">${tx.time}</div>
            </div>
            <div class="tx-amount ${tx.type}">
                <div>${tx.amount} ${tx.coin}</div>
                <div class="tx-status">${tx.status}</div>
            </div>
        </div>
    `).join('');
}

function renderActivity(activities) {
    const container = document.getElementById('activity-list');
    if (!container) return;

    if (activities.length === 0) {
        container.innerHTML = '<div class="empty-state">No recent activity</div>';
        return;
    }

    const icons = { deposit: '💰', withdraw: '🏧', wallet_register: '📝', bonus: '🎁', referral: '👥' };

    container.innerHTML = activities.map((act, i) => `
        <div class="activity-item stagger-${Math.min(i+1,4)}">
            <div class="activity-icon ${act.type}">${icons[act.type] || '📌'}</div>
            <div class="activity-content">
                <div class="activity-title">${act.title}</div>
                <div class="activity-time">${formatTime(act.created_at)}</div>
            </div>
            ${act.amount ? `<div class="activity-amount ${act.amount > 0 ? 'positive' : 'negative'}">${act.amount > 0 ? '+' : ''}${act.amount} ${act.coin}</div>` : ''}
        </div>
    `).join('');
}

function renderDemoActivity() {
    const container = document.getElementById('activity-list');
    if (!container) return;

    const acts = [
        { type: 'deposit', icon: '💰', title: 'Deposit 125 USDT', time: '2 hours ago', amount: 125.50, coin: 'USDT' },
        { type: 'referral', icon: '👥', title: 'New referral joined', time: '5 hours ago' },
        { type: 'bonus', icon: '🎁', title: 'Referral bonus earned', time: '1 day ago', amount: 25.00, coin: 'USDT' },
        { type: 'wallet_register', icon: '📝', title: 'TRX wallet registered', time: '2 days ago' },
        { type: 'withdraw', icon: '🏧', title: 'Withdrawal request submitted', time: '3 days ago', amount: -500.00, coin: 'TRX' }
    ];

    container.innerHTML = acts.map((act, i) => `
        <div class="activity-item stagger-${Math.min(i+1,4)}">
            <div class="activity-icon ${act.type}">${act.icon}</div>
            <div class="activity-content">
                <div class="activity-title">${act.title}</div>
                <div class="activity-time">${act.time}</div>
            </div>
            ${act.amount ? `<div class="activity-amount ${act.amount > 0 ? 'positive' : 'negative'}">${act.amount > 0 ? '+' : ''}${act.amount} ${act.coin}</div>` : ''}
        </div>
    `).join('');
}

function renderPlans(plans) {
    const container = document.getElementById('plans-list');
    if (!container) return;

    const coins = Object.keys(plans);
    let html = '';

    coins.forEach((coin, ci) => {
        const coinPlans = plans[coin];
        const coinInfo = { USDT: { icon: '💵', color: '#26A17B' }, POL: { icon: '🔷', color: '#8247E5' }, TRX: { icon: '⚡', color: '#FF060A' }, BTC: { icon: '₿', color: '#F7931A' } }[coin];

        html += `
            <div class="plan-coin-section">
                <div class="plan-coin-header">
                    <span class="plan-coin-icon" style="color: ${coinInfo.color}">${coinInfo.icon}</span>
                    <span class="plan-coin-name">${coin}</span>
                </div>
                <div class="plan-levels">
                    ${coinPlans.map((plan, i) => `
                        <div class="plan-level level-${plan.level.toLowerCase()}">
                            <div class="plan-badge">${plan.level}</div>
                            <div class="plan-range">${plan.min} - ${plan.max || '∞'} ${coin}</div>
                            <div class="plan-rate">+${plan.rate}% daily</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

function renderDemoPlans() {
    const container = document.getElementById('plans-list');
    if (!container) return;

    const plans = [
        { coin: 'USDT', icon: '💵', color: '#26A17B', levels: [
            { level: 'V1', range: '5 - 16', rate: 17 },
            { level: 'V2', range: '16 - 35', rate: 26 },
            { level: 'V3', range: '35 - 75', rate: 35 },
            { level: 'V4', range: '75+', rate: 70 }
        ]},
        { coin: 'POL', icon: '🔷', color: '#8247E5', levels: [
            { level: 'V1', range: '50 - 150', rate: 17 },
            { level: 'V2', range: '150 - 500', rate: 26 },
            { level: 'V3', range: '500 - 2000', rate: 35 },
            { level: 'V4', range: '2000+', rate: 70 }
        ]}
    ];

    container.innerHTML = plans.map((coin, ci) => `
        <div class="plan-coin-section stagger-${Math.min(ci+1,4)}">
            <div class="plan-coin-header">
                <span class="plan-coin-icon" style="color: ${coin.color}">${coin.icon}</span>
                <span class="plan-coin-name">${coin.coin}</span>
            </div>
            <div class="plan-levels">
                ${coin.levels.map(plan => `
                    <div class="plan-level level-${plan.level.toLowerCase()}">
                        <div class="plan-badge">${plan.level}</div>
                        <div class="plan-range">${plan.range} ${coin.coin}</div>
                        <div class="plan-rate">+${plan.rate}% daily</div>
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('');
}

function updateStatsReal(stats) {
    const ids = ['active-users', 'total-deposits', 'total-txs'];
    const values = [stats.total_users || '1,247', '$' + (stats.total_deposit_amount || '2.4M'), stats.total_deposits || '4,521'];
    ids.forEach((id, i) => { 
        const el = document.getElementById(id); 
        if (el) el.textContent = values[i] || '0'; 
    });
}

// ==================== ACTIONS ====================
async function handleDeposit() {
    const amount = document.getElementById('deposit-amount')?.value;
    const coin = AppState.selectedCoin;

    if (!amount || parseFloat(amount) <= 0) {
        showToast('Please enter a valid amount', 'error');
        return;
    }

    const btn = document.getElementById('deposit-submit');
    const original = btn.innerHTML;
    btn.innerHTML = '⟳ Generating...'; 
    btn.disabled = true;

    try {
        const result = await apiRequest('/api/wallet/deposit', {
            method: 'POST',
            body: JSON.stringify({ coin, amount: parseFloat(amount) })
        });

        if (result.success) {
            const addressEl = document.getElementById('deposit-address');
            const copyBtn = document.getElementById('copy-address-btn');
            if (addressEl) addressEl.textContent = result.data.address;
            if (copyBtn) {
                copyBtn.disabled = false;
                copyBtn.onclick = () => copyToClipboard(result.data.address);
            }
            showToast(`Deposit address generated for ${amount} ${coin}`, 'success');
            if (tg) tg.sendData(JSON.stringify({ action: 'deposit', coin, amount, address: result.data.address }));
        } else {
            showToast(result.error || 'Failed to generate address', 'error');
        }
    } catch (error) {
        showToast('Network error. Please try again.', 'error');
    } finally {
        btn.innerHTML = original; 
        btn.disabled = false;
    }
}

async function handleWithdraw() {
    const amount = document.getElementById('withdraw-amount')?.value;
    const address = document.getElementById('withdraw-address')?.value;
    const coin = AppState.selectedCoin;

    if (!amount || parseFloat(amount) <= 0) {
        showToast('Please enter a valid amount', 'error');
        return;
    }
    if (!address) {
        showToast('Please enter a withdrawal address', 'error');
        return;
    }

    const btn = document.getElementById('withdraw-submit');
    const original = btn.innerHTML;
    btn.innerHTML = '⟳ Processing...'; 
    btn.disabled = true;

    try {
        const result = await apiRequest('/api/wallet/withdraw', {
            method: 'POST',
            body: JSON.stringify({ coin, amount: parseFloat(amount) })
        });

        if (result.success) {
            showToast(`Withdrawal request submitted for ${amount} ${coin}`, 'success');
            if (tg) {
                tg.sendData(JSON.stringify({ action: 'withdraw', coin, amount }));
                tg.showPopup({ title: 'Withdrawal Requested', message: result.data.message, buttons: [{id:'ok',type:'default',text:'OK'}] });
            }
            navigateTo('home');
            loadDashboardData();
        } else {
            showToast(result.error || 'Withdrawal failed', 'error');
        }
    } catch (error) {
        showToast('Network error. Please try again.', 'error');
    } finally {
        btn.innerHTML = original; 
        btn.disabled = false;
    }
}

async function registerWallet(coin) {
    const input = document.getElementById(`reg-${coin}`);
    const address = input?.value?.trim();

    if (!address) {
        showToast('Please enter a wallet address', 'error');
        return;
    }

    try {
        const result = await apiRequest('/api/wallet/register', {
            method: 'POST',
            body: JSON.stringify({ coin, address })
        });

        if (result.success) {
            showToast(`${coin} wallet registered successfully!`, 'success');
            loadWalletPage();
        } else {
            showToast(result.error || 'Registration failed', 'error');
        }
    } catch (error) {
        showToast('Network error. Please try again.', 'error');
    }
}

// ==================== UI HELPERS ====================
function formatTime(ts) {
    if (!ts) return 'Just now';
    const d = new Date(ts);
    const diff = Math.floor((Date.now() - d) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff/60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff/3600)} hours ago`;
    return `${Math.floor(diff/86400)} days ago`;
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast('Copied to clipboard!', 'success');
    }).catch(() => {
        showToast('Failed to copy', 'error');
    });
}

function showToast(msg, type = 'success', duration = 3000) {
    const toast = document.getElementById('toast');
    const msgEl = document.getElementById('toast-message');
    const iconEl = document.getElementById('toast-icon');
    toast.className = `toast ${type}`;
    msgEl.textContent = msg;
    iconEl.textContent = { success: '✓', error: '✕', warning: '!' }[type] || '✓';
    setTimeout(() => toast.classList.remove('hidden'), 10);
    setTimeout(() => toast.classList.add('hidden'), duration);
}

// ==================== NAVIGATION ====================
function navigateTo(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
    const main = document.getElementById('main-content');
    const nav = document.getElementById('bottom-nav');

    if (page === 'home') {
        main.classList.remove('hidden');
        nav.style.display = 'flex';
        AppState.currentPage = 'home';
        document.querySelectorAll('.nav-item').forEach(i => { 
            i.classList.remove('active'); 
            if (i.dataset.nav === 'home') i.classList.add('active'); 
        });
        if (tg) { tg.MainButton.show(); tg.BackButton.hide(); }
        loadDashboardData();
    } else {
        main.classList.add('hidden');
        const p = document.getElementById(page + '-page');
        if (p) {
            p.classList.remove('hidden');
            AppState.currentPage = page;
            document.querySelectorAll('.nav-item').forEach(i => { 
                i.classList.remove('active'); 
                if (i.dataset.nav === page) i.classList.add('active'); 
            });
            if (tg) { tg.MainButton.hide(); tg.BackButton.show(); }
            if (page === 'wallet') loadWalletPage();
            if (page === 'plans') loadPlansPage();
        }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateUserInfo() {
    const user = AppState.user;
    if (!user) return;
    const nameEl = document.getElementById('welcome-name');
    const img = document.getElementById('avatar-img');
    const fallback = document.getElementById('avatar-fallback');
    if (nameEl) nameEl.textContent = `Welcome back, ${user.first_name}${user.last_name ? ' ' + user.last_name : ''}`;
    if (user.photo_url && img) { 
        img.src = user.photo_url; 
        img.classList.add('visible'); 
        fallback.style.display = 'none'; 
    }
    else if (fallback) fallback.textContent = ((user.first_name?.[0] || 'B') + (user.last_name?.[0] || 'N')).toUpperCase();
}

// ==================== EVENT LISTENERS ====================
function setupEventListeners() {
    // Quick action buttons
    document.querySelectorAll('.action-btn').forEach(b => {
        b.addEventListener('click', () => navigateTo(b.dataset.action));
    });

    // View all buttons
    document.querySelectorAll('.view-all-btn').forEach(b => {
        b.addEventListener('click', () => navigateTo(b.dataset.action));
    });

    // Bottom nav
    document.querySelectorAll('.nav-item').forEach(i => {
        i.addEventListener('click', () => {
            const nav = i.dataset.nav;
            if (nav === 'deposit') navigateTo('deposit');
            else if (nav === 'home') navigateTo('home');
            else navigateTo(nav);
        });
    });

    // Back buttons
    document.querySelectorAll('.back-btn').forEach(b => {
        b.addEventListener('click', () => navigateTo('home'));
    });

    // Settings
    document.getElementById('settings-btn')?.addEventListener('click', () => navigateTo('settings'));

    // Notifications
    document.getElementById('notification-btn')?.addEventListener('click', () => {
        showToast('3 new notifications', 'warning');
        if (tg) tg.showPopup({ title: 'Notifications', message: '• Deposit confirmed\n• Withdrawal processed\n• Referral bonus earned' });
    });

    // Deposit coin selector
    document.querySelectorAll('#deposit-coin-selector .coin-chip').forEach(c => {
        c.addEventListener('click', () => {
            document.querySelectorAll('#deposit-coin-selector .coin-chip').forEach(x => x.classList.remove('active'));
            c.classList.add('active');
            AppState.selectedCoin = c.dataset.coin;
            updateDepositUI();
        });
    });

    // Withdraw coin selector
    document.querySelectorAll('#withdraw-coin-selector .coin-chip').forEach(c => {
        c.addEventListener('click', () => {
            document.querySelectorAll('#withdraw-coin-selector .coin-chip').forEach(x => x.classList.remove('active'));
            c.classList.add('active');
            AppState.selectedCoin = c.dataset.coin;
            updateWithdrawUI();
        });
    });

    // Submit buttons
    document.getElementById('deposit-submit')?.addEventListener('click', handleDeposit);
    document.getElementById('withdraw-submit')?.addEventListener('click', handleWithdraw);

    // Settings toggles
    document.getElementById('toggle-dark')?.addEventListener('change', e => {
        document.body.classList.toggle('light-mode', e.target.checked);
    });
    document.getElementById('toggle-notif')?.addEventListener('change', e => {
        showToast(`Notifications ${e.target.checked ? 'enabled' : 'disabled'}`, 'success');
    });
}

function updateDepositUI() {
    const coin = AppState.selectedCoin;
    const mins = { USDT: 5, POL: 35, TRX: 15, BTC: 0.00005 };
    const networks = { USDT: 'USDT (ERC-20/TRC-20)', POL: 'POL (Polygon PoS)', TRX: 'TRX (TRON Network)', BTC: 'BTC (Bitcoin Network)' };

    document.getElementById('deposit-coin-label').textContent = coin;
    document.getElementById('deposit-min-hint').textContent = `Minimum: ${mins[coin]} ${coin}`;
    document.getElementById('deposit-network').textContent = networks[coin];
    document.getElementById('deposit-address').textContent = 'Select amount to generate address';
    document.getElementById('copy-address-btn').disabled = true;
}

function updateWithdrawUI() {
    const coin = AppState.selectedCoin;
    const mins = { USDT: 5, POL: 50, TRX: 15, BTC: 0.00005 };

    document.getElementById('withdraw-coin-label').textContent = coin;
    document.getElementById('withdraw-min-hint').textContent = `Minimum: ${mins[coin]} ${coin}`;

    const walletData = AppState.walletData[coin] || {};
    const balance = (walletData.active_investment || 0) + (walletData.bonus_balance || 0);
    document.getElementById('withdraw-balance').textContent = `${balance} ${coin}`;
}

// ==================== INITIALIZATION ====================
async function initApp() {
    initTelegram();
    setupEventListeners();

    setTimeout(async () => {
        if (tg && tg.initData) await authenticate();
        await loadDashboardData();

        document.getElementById('loading-screen').classList.add('hidden');
        document.getElementById('main-content').classList.remove('hidden');

        // Animate elements
        document.querySelectorAll('.stat-card, .action-btn').forEach((el, i) => {
            el.style.opacity = '0'; 
            el.style.transform = 'translateY(20px)';
            setTimeout(() => { 
                el.style.transition = 'all 0.5s ease'; 
                el.style.opacity = '1'; 
                el.style.transform = 'translateY(0)'; 
            }, 100 + i * 80);
        });
    }, 2000);

    console.log('✅ BlockchainNest Mini App v2.0 initialized');
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}

window.BlockchainNest = { state: AppState, navigate: navigateTo, toast: showToast, api: apiRequest, tg: () => tg };
