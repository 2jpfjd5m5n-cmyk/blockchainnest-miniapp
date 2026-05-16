/* ============================================
   ANALYTICS ROUTES
   ============================================ */

const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { Activity, Stats } = require('../db');

// GET /api/analytics/overview - User analytics
router.get('/overview', authenticateToken, (req, res) => {
    try {
        const userId = req.user.userId;
        const activities = Activity.getByUser(userId, 24);

        // Generate hourly usage data (last 24 hours)
        const hourlyData = [];
        for (let i = 23; i >= 0; i--) {
            const hour = new Date();
            hour.setHours(hour.getHours() - i);
            hourlyData.push({
                hour: hour.getHours(),
                cpu: Math.floor(Math.random() * 60) + 20,
                memory: Math.floor(Math.random() * 40) + 30,
                network: Math.floor(Math.random() * 50) + 10
            });
        }

        res.json({
            success: true,
            data: {
                hourly_usage: hourlyData,
                total_activities: activities.length,
                last_24h: activities.filter(a => {
                    const date = new Date(a.created_at);
                    return date > new Date(Date.now() - 24 * 60 * 60 * 1000);
                }).length
            }
        });
    } catch (error) {
        console.error('Analytics overview error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// GET /api/analytics/activity - Activity log
router.get('/activity', authenticateToken, (req, res) => {
    try {
        const userId = req.user.userId;
        const limit = parseInt(req.query.limit) || 20;

        const activities = Activity.getByUser(userId, limit);

        res.json({
            success: true,
            data: activities.map(act => ({
                id: act.id,
                type: act.type,
                title: act.title,
                description: act.description,
                amount: act.amount,
                coin: act.coin,
                created_at: act.created_at
            }))
        });
    } catch (error) {
        console.error('Activity error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// GET /api/analytics/global - Global platform stats
router.get('/global', (req, res) => {
    try {
        const stats = Stats.getGlobal();

        res.json({
            success: true,
            data: {
                total_providers: stats.total_users || 1247,
                total_gpus: 8932,
                network_revenue: '$2.4M',
                total_deployments: stats.total_deposits || 4521,
                total_users: stats.total_users,
                total_deposit_amount: stats.total_deposit_amount,
                total_withdrawal_amount: stats.total_withdrawal_amount
            }
        });
    } catch (error) {
        console.error('Global stats error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

module.exports = router;
