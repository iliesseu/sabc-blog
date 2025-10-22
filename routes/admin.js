const express = require('express');
const path = require('path');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Admin login page
router.get('/login', (req, res) => {
    console.log('📝 GET /admin/login - Affichage page login:', new Date().toISOString());
    if (req.session && req.session.authenticated) {
        console.log('🔄 Redirection vers /admin car déjà connecté');
        return res.redirect('/admin');
    }
    res.sendFile(path.join(__dirname, '../public/admin/login.html'));
});

// Admin login endpoint
router.post('/login', authMiddleware.validateLoginInput, async (req, res) => {
    try {
        console.log('🔄 POST /admin/login - Tentative de connexion:', new Date().toISOString());
        const { username, password } = req.body;
        
        const user = await authMiddleware.login(username, password);
        
        // Set session
        req.session.authenticated = true;
        req.session.userId = user.id;
        req.session.username = user.username;
        
        // Force session save before responding
        req.session.save((err) => {
            if (err) {
                console.error('Erreur sauvegarde session:', err);
                return res.status(500).json({
                    success: false,
                    error: 'Erreur de session'
                });
            }
            
            res.json({
                success: true,
                message: 'Connexion réussie',
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email
                }
            });
        });
    } catch (error) {
        console.error('Erreur login:', error);
        res.status(401).json({
            success: false,
            error: error.message
        });
    }
});

// Admin logout endpoint
router.post('/logout', (req, res) => {
    authMiddleware.logout(req).then(() => {
        res.json({
            success: true,
            message: 'Déconnexion réussie'
        });
    });
});

// Get current user info
router.get('/user', authMiddleware.requireAuth, async (req, res) => {
    try {
        console.log('👤 GET /admin/user - Récupération info utilisateur:', new Date().toISOString());
        console.log('Session:', req.session?.authenticated, req.session?.userId);
        const user = await authMiddleware.getUserInfo(req.session.userId);
        res.json({
            success: true,
            user: user
        });
    } catch (error) {
        console.error('Erreur récupération utilisateur:', error);
        res.status(500).json({
            success: false,
            error: 'Erreur lors de la récupération des informations utilisateur'
        });
    }
});

// Change password
router.post('/change-password', authMiddleware.requireAuth, async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;
        
        if (!oldPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                error: 'Ancien et nouveau mot de passe requis'
            });
        }

        await authMiddleware.changePassword(req.session.userId, oldPassword, newPassword);
        
        res.json({
            success: true,
            message: 'Mot de passe modifié avec succès'
        });
    } catch (error) {
        console.error('Erreur changement mot de passe:', error);
        res.status(400).json({
            success: false,
            error: error.message
        });
    }
});

// Dashboard stats endpoint
router.get('/stats', authMiddleware.requireAuth, async (req, res) => {
    try {
        const { getDB } = require('../database/init');
        const db = getDB();
        
        // Get various statistics
        const stats = await new Promise((resolve, reject) => {
            const queries = [
                'SELECT COUNT(*) as total FROM articles',
                'SELECT COUNT(*) as published FROM articles WHERE published = 1',
                'SELECT COUNT(*) as draft FROM articles WHERE published = 0',
                'SELECT COUNT(*) as featured FROM articles WHERE featured = 1',
                'SELECT COUNT(*) as total FROM team_members',
                'SELECT COUNT(*) as active FROM team_members WHERE active = 1',
                'SELECT SUM(view_count) as total_views FROM articles'
            ];
            
            const results = {};
            let completed = 0;
            
            queries.forEach((query, index) => {
                db.get(query, (err, row) => {
                    if (err) {
                        console.error('Erreur stats query:', err);
                        results[index] = { error: true };
                    } else {
                        results[index] = row;
                    }
                    
                    completed++;
                    if (completed === queries.length) {
                        resolve(results);
                    }
                });
            });
        });
        
        res.json({
            success: true,
            stats: {
                articles: {
                    total: stats[0]?.total || 0,
                    published: stats[1]?.published || 0,
                    draft: stats[2]?.draft || 0,
                    featured: stats[3]?.featured || 0
                },
                members: {
                    total: stats[4]?.total || 0,
                    active: stats[5]?.active || 0
                },
                views: {
                    total: stats[6]?.total_views || 0
                }
            }
        });
    } catch (error) {
        console.error('Erreur récupération stats:', error);
        res.status(500).json({
            success: false,
            error: 'Erreur lors de la récupération des statistiques'
        });
    }
});

// Analytics endpoint
router.get('/analytics', authMiddleware.requireAuth, async (req, res) => {
    try {
        const { getDB } = require('../database/init');
        const db = getDB();
        
        // Get analytics data for the last 30 days
        const analytics = await new Promise((resolve, reject) => {
            const query = `
                SELECT 
                    DATE(timestamp) as date,
                    event_type,
                    COUNT(*) as count
                FROM analytics 
                WHERE timestamp >= datetime('now', '-30 days')
                GROUP BY DATE(timestamp), event_type
                ORDER BY date DESC
            `;
            
            db.all(query, (err, rows) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
        
        res.json({
            success: true,
            analytics: analytics
        });
    } catch (error) {
        console.error('Erreur récupération analytics:', error);
        res.status(500).json({
            success: false,
            error: 'Erreur lors de la récupération des analytics'
        });
    }
});

// Site configuration endpoints
router.get('/config', authMiddleware.requireAuth, async (req, res) => {
    try {
        const { getDB } = require('../database/init');
        const db = getDB();
        
        const configs = await new Promise((resolve, reject) => {
            db.all('SELECT * FROM site_config ORDER BY key', (err, rows) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
        
        res.json({
            success: true,
            config: configs
        });
    } catch (error) {
        console.error('Erreur récupération config:', error);
        res.status(500).json({
            success: false,
            error: 'Erreur lors de la récupération de la configuration'
        });
    }
});

router.post('/config', authMiddleware.requireAuth, async (req, res) => {
    try {
        const { configs } = req.body;
        
        if (!Array.isArray(configs)) {
            return res.status(400).json({
                success: false,
                error: 'Format de configuration invalide'
            });
        }
        
        const { getDB } = require('../database/init');
        const db = getDB();
        
        // Update configurations
        await new Promise((resolve, reject) => {
            const stmt = db.prepare('INSERT OR REPLACE INTO site_config (key, value, description) VALUES (?, ?, ?)');
            
            let completed = 0;
            let hasError = false;
            
            configs.forEach(config => {
                stmt.run([config.key, config.value, config.description], (err) => {
                    if (err && !hasError) {
                        hasError = true;
                        stmt.finalize();
                        reject(err);
                        return;
                    }
                    
                    completed++;
                    if (completed === configs.length && !hasError) {
                        stmt.finalize();
                        resolve();
                    }
                });
            });
        });
        
        res.json({
            success: true,
            message: 'Configuration mise à jour avec succès'
        });
    } catch (error) {
        console.error('Erreur mise à jour config:', error);
        res.status(500).json({
            success: false,
            error: 'Erreur lors de la mise à jour de la configuration'
        });
    }
});

module.exports = router;