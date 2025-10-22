const express = require('express');
const path = require('path');
const session = require('express-session');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const { initDatabase } = require('./config/database');
const { testCloudinaryConnection } = require('./config/cloudinary');
const { BackupManager } = require('./scripts/backup');
const authMiddleware = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 5000;

// Security middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com"],
            imgSrc: ["'self'", "data:", "blob:", "https://res.cloudinary.com", "https://via.placeholder.com"],
            scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
            scriptSrcAttr: ["'self'", "'unsafe-inline'"],
        },
    },
}));

app.use(compression());
app.use(cors());

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // limit each IP to 1000 requests per windowMs (très généreux pour debug)
    message: 'Trop de requêtes depuis cette IP, veuillez réessayer plus tard.'
});

const adminLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1000, // 1000 tentatives per 15 minutes (très généreux pour debug)
    message: 'Trop de tentatives de connexion, veuillez réessayer plus tard.'
});

app.use('/api/', limiter);
app.use('/admin/login', adminLimiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'sabc-secret-key-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Static files
app.use(express.static('public'));

// API Routes
app.use('/api/articles', require('./routes/articles'));
app.use('/api/members', require('./routes/members'));
app.use('/api/config', require('./routes/config'));
app.use('/admin', require('./routes/admin'));

// Main route - serve the blog
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Admin routes
app.get('/admin', authMiddleware.requireAuth, (req, res) => {
    console.log('🏠 GET /admin - Accès au panel admin:', new Date().toISOString());
    res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html'));
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint non trouvé' });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Erreur serveur:', err);
    res.status(500).json({ 
        error: process.env.NODE_ENV === 'production' 
            ? 'Erreur serveur interne' 
            : err.message 
    });
});

// Initialize database and start server
async function startServer() {
    try {
        console.log('🔄 Initialisation du serveur SABC...');
        
        // Initialiser la base de données
        await initDatabase();
        console.log('✅ Base de données initialisée');
        
        // Tester la connexion Cloudinary
        const cloudinaryActive = await testCloudinaryConnection();
        if (cloudinaryActive) {
            console.log('☁️ Cloudinary configuré et connecté');
        } else {
            console.log('📂 Stockage local utilisé pour les images');
        }
        
        // Initialiser le système de backup
        if (process.env.NODE_ENV === 'production' && process.env.ENABLE_BACKUPS !== 'false') {
            const backupManager = new BackupManager();
            backupManager.startScheduledBackups();
            console.log('💾 Système de backup automatique activé');
        }
        
        app.listen(PORT, () => {
            console.log('🎉 ====================================');
            console.log(`🚀 Serveur SABC démarré sur le port ${PORT}`);
            console.log(`📱 Site public: http://localhost:${PORT}`);
            console.log(`⚙️  Admin: http://localhost:${PORT}/admin`);
            console.log(`🔑 Mot de passe admin: ${process.env.ADMIN_PASSWORD || '1234'}`);
            console.log(`🗄️  Base de données: ${process.env.DATABASE_URL ? 'PostgreSQL' : 'SQLite'}`);
            console.log(`☁️  Images: ${cloudinaryActive ? 'Cloudinary' : 'Local'}`);
            console.log('🎉 ====================================');
        });
    } catch (error) {
        console.error('❌ Erreur au démarrage:', error);
        process.exit(1);
    }
}

startServer();

module.exports = app;