const bcrypt = require('bcrypt');
const { queryOne, execute, isPostgreSQL } = require('../config/database');
const { body, validationResult } = require('express-validator');

const authMiddleware = {
    // Middleware to check if user is authenticated
    requireAuth: (req, res, next) => {
        console.log('🔐 AuthMiddleware - Vérification:', {
            url: req.url,
            sessionExists: !!req.session,
            sessionAuthenticated: req.session?.authenticated,
            sessionUserId: req.session?.userId,
            timestamp: new Date().toISOString()
        });
        
        if (req.session && req.session.authenticated) {
            console.log('✅ AuthMiddleware - Authentification valide');
            return next();
        } else {
            console.log('❌ AuthMiddleware - Authentification échouée, redirection vers login');
            if (req.headers.accept && req.headers.accept.includes('application/json')) {
                return res.status(401).json({ 
                    error: 'Non autorisé',
                    requireAuth: true 
                });
            } else {
                return res.redirect('/admin/login');
            }
        }
    },

    // Check if user is authenticated (for API responses)
    checkAuth: (req, res, next) => {
        req.isAuthenticated = Boolean(req.session && req.session.authenticated);
        next();
    },

    // Validation rules for login
    validateLoginInput: [
        body('username').notEmpty().withMessage('Nom d\'utilisateur requis').trim(),
        body('password').notEmpty().withMessage('Mot de passe requis')
    ],

    // Login function
    login: async (username, password) => {
        try {
            const queryText = isPostgreSQL()
                ? 'SELECT * FROM admin_users WHERE username = $1'
                : 'SELECT * FROM admin_users WHERE username = ?';
            
            const user = await queryOne(queryText, [username]);

            if (!user) {
                throw new Error('Utilisateur non trouvé');
            }

            const isValid = await bcrypt.compare(password, user.password_hash);
            
            if (!isValid) {
                throw new Error('Mot de passe incorrect');
            }

            // Update last login
            const updateQuery = isPostgreSQL()
                ? 'UPDATE admin_users SET last_login = CURRENT_TIMESTAMP WHERE id = $1'
                : 'UPDATE admin_users SET last_login = CURRENT_TIMESTAMP WHERE id = ?';
            
            try {
                await execute(updateQuery, [user.id]);
            } catch (updateErr) {
                console.error('Erreur mise à jour last_login:', updateErr);
            }

            return {
                id: user.id,
                username: user.username,
                email: user.email,
                last_login: user.last_login
            };
        } catch (error) {
            throw error;
        }
    },

    // Get user info
    getUserInfo: async (userId) => {
        try {
            const queryText = isPostgreSQL()
                ? 'SELECT id, username, email, last_login, created_at FROM admin_users WHERE id = $1'
                : 'SELECT id, username, email, last_login, created_at FROM admin_users WHERE id = ?';
            
            const user = await queryOne(queryText, [userId]);
            
            if (!user) {
                throw new Error('Utilisateur non trouvé');
            }

            return user;
        } catch (error) {
            throw error;
        }
    },

    // Change password function
    changePassword: async (userId, oldPassword, newPassword) => {
        try {
            const queryText = isPostgreSQL()
                ? 'SELECT password_hash FROM admin_users WHERE id = $1'
                : 'SELECT password_hash FROM admin_users WHERE id = ?';
            
            const user = await queryOne(queryText, [userId]);

            if (!user) {
                throw new Error('Utilisateur non trouvé');
            }

            const isValidOldPassword = await bcrypt.compare(oldPassword, user.password_hash);
            
            if (!isValidOldPassword) {
                throw new Error('Ancien mot de passe incorrect');
            }

            // Hash new password
            const hashedNewPassword = await bcrypt.hash(newPassword, 12);

            // Update password
            const updateQuery = isPostgreSQL()
                ? 'UPDATE admin_users SET password_hash = $1 WHERE id = $2'
                : 'UPDATE admin_users SET password_hash = ? WHERE id = ?';
            
            await execute(updateQuery, [hashedNewPassword, userId]);

            return true;
        } catch (error) {
            throw error;
        }
    },

    // Create new admin user (for setup)
    createAdminUser: async (username, password, email) => {
        try {
            // Check if user already exists
            const existingQuery = isPostgreSQL()
                ? 'SELECT id FROM admin_users WHERE username = $1'
                : 'SELECT id FROM admin_users WHERE username = ?';
            
            const existing = await queryOne(existingQuery, [username]);
            
            if (existing) {
                throw new Error('Utilisateur déjà existant');
            }

            // Hash password
            const hashedPassword = await bcrypt.hash(password, 12);

            // Create user
            const createQuery = isPostgreSQL()
                ? 'INSERT INTO admin_users (username, password_hash, email) VALUES ($1, $2, $3) RETURNING id'
                : 'INSERT INTO admin_users (username, password_hash, email) VALUES (?, ?, ?)';
            
            const result = await execute(createQuery, [username, hashedPassword, email]);
            
            const userId = isPostgreSQL() ? result.rows[0].id : result.insertId;
            
            return userId;
        } catch (error) {
            throw error;
        }
    },

    // Logout function
    logout: async (req) => {
        return new Promise((resolve) => {
            if (req.session) {
                req.session.destroy((err) => {
                    if (err) {
                        console.error('Erreur destruction session:', err);
                    }
                    resolve();
                });
            } else {
                resolve();
            }
        });
    }
};

module.exports = authMiddleware;