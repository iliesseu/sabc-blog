const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcrypt');

const DB_PATH = path.join(__dirname, 'sabc.db');

let db = null;

function getDB() {
    if (!db) {
        db = new sqlite3.Database(DB_PATH, (err) => {
            if (err) {
                console.error('❌ Erreur connexion DB:', err.message);
            } else {
                console.log('✅ Connexion SQLite établie');
            }
        });
        
        // Enable foreign keys
        db.run('PRAGMA foreign_keys = ON');
    }
    return db;
}

async function initDatabase() {
    return new Promise((resolve, reject) => {
        const database = getDB();
        
        // Create tables
        const createTables = `
            -- Articles table
            CREATE TABLE IF NOT EXISTS articles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                excerpt TEXT,
                content TEXT NOT NULL,
                image_url TEXT,
                author TEXT DEFAULT 'SABC Association',
                published BOOLEAN DEFAULT 1,
                featured BOOLEAN DEFAULT 0,
                view_count INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            -- Team members table
            CREATE TABLE IF NOT EXISTS team_members (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                role TEXT NOT NULL,
                bio TEXT,
                image_url TEXT,
                email TEXT,
                linkedin TEXT,
                order_index INTEGER DEFAULT 0,
                active BOOLEAN DEFAULT 1,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            -- Admin users table
            CREATE TABLE IF NOT EXISTS admin_users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                email TEXT,
                last_login DATETIME,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            -- Site configuration table
            CREATE TABLE IF NOT EXISTS site_config (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                key TEXT UNIQUE NOT NULL,
                value TEXT,
                description TEXT,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            -- Analytics table
            CREATE TABLE IF NOT EXISTS analytics (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_type TEXT NOT NULL,
                page TEXT,
                ip_address TEXT,
                user_agent TEXT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            -- Create indexes for better performance
            CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published);
            CREATE INDEX IF NOT EXISTS idx_articles_featured ON articles(featured);
            CREATE INDEX IF NOT EXISTS idx_articles_created ON articles(created_at);
            CREATE INDEX IF NOT EXISTS idx_members_active ON team_members(active);
            CREATE INDEX IF NOT EXISTS idx_members_order ON team_members(order_index);
            CREATE INDEX IF NOT EXISTS idx_analytics_timestamp ON analytics(timestamp);
        `;

        database.exec(createTables, async (err) => {
            if (err) {
                console.error('❌ Erreur création tables:', err);
                reject(err);
            } else {
                console.log('✅ Tables créées avec succès');
                
                try {
                    await seedInitialData(database);
                    resolve();
                } catch (seedErr) {
                    reject(seedErr);
                }
            }
        });
    });
}

async function seedInitialData(database) {
    return new Promise(async (resolve, reject) => {
        // Check if admin user exists
        database.get('SELECT COUNT(*) as count FROM admin_users', async (err, row) => {
            if (err) {
                reject(err);
                return;
            }

            if (row.count === 0) {
                // Create default admin user
                const defaultPassword = process.env.ADMIN_PASSWORD || '1234';
                const hashedPassword = await bcrypt.hash(defaultPassword, 12);
                
                database.run(
                    'INSERT INTO admin_users (username, password_hash, email) VALUES (?, ?, ?)',
                    ['admin', hashedPassword, process.env.ADMIN_EMAIL || 'ilias.khafague1@gmail.com'],
                    (err) => {
                        if (err) {
                            reject(err);
                        } else {
                            console.log('✅ Utilisateur admin créé');
                        }
                    }
                );
            }

            // Insert default site configuration
            const defaultConfigs = [
                ['site_name', 'SABC Association', 'Nom du site'],
                ['site_description', 'Association étudiante de l\'Université Paris 1 Panthéon-Sorbonne', 'Description du site'],
                ['contact_email', 'contact@sabc-paris1.fr', 'Email de contact'],
                ['contact_phone', '+33 1 44 07 80 00', 'Téléphone de contact'],
                ['contact_address', '12 Place du Panthéon, 75005 Paris, France', 'Adresse'],
                ['university', 'Université Paris 1 Panthéon-Sorbonne', 'Université'],
            ];

            const insertConfig = database.prepare('INSERT OR IGNORE INTO site_config (key, value, description) VALUES (?, ?, ?)');
            
            defaultConfigs.forEach(([key, value, description]) => {
                insertConfig.run(key, value, description);
            });
            
            insertConfig.finalize();

            // Insert sample data if tables are empty
            database.get('SELECT COUNT(*) as count FROM articles', (err, row) => {
                if (err) {
                    reject(err);
                    return;
                }

                if (row.count === 0) {
                    insertSampleArticles(database);
                }
            });

            database.get('SELECT COUNT(*) as count FROM team_members', (err, row) => {
                if (err) {
                    reject(err);
                    return;
                }

                if (row.count === 0) {
                    insertSampleMembers(database);
                }

                resolve();
            });
        });
    });
}

function insertSampleArticles(database) {
    const sampleArticles = [
        {
            title: 'Assemblée Générale Annuelle 2025',
            excerpt: 'L\'assemblée générale annuelle de l\'association SABC se tiendra dans le prestigieux amphithéâtre Richelieu de la Sorbonne.',
            content: 'L\'assemblée générale annuelle de l\'association SABC se tiendra dans le prestigieux amphithéâtre Richelieu de la Sorbonne. Cet événement majeur rassemblera tous les membres actifs pour faire le bilan de l\'année écoulée et définir les orientations stratégiques pour l\'année à venir.\n\nAu programme :\n- Rapport d\'activité du président\n- Présentation des comptes par la trésorière\n- Vote du budget prévisionnel\n- Élection du nouveau bureau\n- Présentation des nouveaux projets\n\nLa participation de tous les membres est vivement encouragée pour cette assemblée qui déterminera l\'avenir de notre association.',
            image_url: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4MDAiIGhlaWdodD0iNDAwIiB2aWV3Qm94PSIwIDAgODAwIDQwMCI+CiAgICAgICAgICAgICAgICA8cmVjdCB3aWR0aD0iODAwIiBoZWlnaHQ9IjQwMCIgZmlsbD0iIzAwMzg2ZSIvPgogICAgICAgICAgICAgICAgPHRleHQgeD0iNDAwIiB5PSIyMTAiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZpbGw9IndoaXRlIiBmb250LWZhbWlseT0iQXJpYWwsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMzIiIGZvbnQtd2VpZ2h0PSJib2xkIj7DgCBMQSBVTkU8L3RleHQ+CiAgICAgICAgICAgIDwvc3ZnPg==',
            author: 'Bureau SABC',
            published: 1,
            featured: 1
        },
        {
            title: 'Nouveau Projet Communautaire',
            excerpt: 'Lancement d\'un projet innovant en partenariat avec l\'université pour améliorer la vie étudiante sur le campus.',
            content: 'Nous sommes fiers d\'annoncer le lancement de notre nouveau projet communautaire en partenariat avec l\'Université Paris 1 Panthéon-Sorbonne. Ce projet vise à créer des espaces de collaboration et d\'échange pour améliorer significativement la vie étudiante sur notre campus.',
            image_url: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iMjUwIiB2aWV3Qm94PSIwIDAgNDAwIDI1MCI+CiAgICAgICAgICAgICAgICA8cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjI1MCIgZmlsbD0iI2VkOWIyNyIvPgogICAgICAgICAgICAgICAgPHRleHQgeD0iMjAwIiB5PSIxMzAiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZpbGw9IndoaXRlIiBmb250LWZhbWlseT0iQXJpYWwsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMjAiIGZvbnQtd2VpZ2h0PSJib2xkIj5QUk9KRVRQPC90ZXh0PgogICAgICAgICAgICA8L3N2Zz4=',
            author: 'Marie Leclerc',
            published: 1,
            featured: 0
        }
    ];

    const insertArticle = database.prepare(`
        INSERT INTO articles (title, excerpt, content, image_url, author, published, featured) 
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    sampleArticles.forEach(article => {
        insertArticle.run(
            article.title, 
            article.excerpt, 
            article.content, 
            article.image_url, 
            article.author, 
            article.published, 
            article.featured
        );
    });

    insertArticle.finalize();
    console.log('✅ Données d\'exemple (articles) insérées');
}

function insertSampleMembers(database) {
    const sampleMembers = [
        {
            name: 'Marie Leclerc',
            role: 'Présidente',
            bio: 'Doctorante en sciences politiques, passionnée par l\'engagement associatif et le développement durable.',
            image_url: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48cmVjdCB3aWR0aD0iMzAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iIzAwMzg2ZSIvPjx0ZXh0IHg9IjE1MCIgeT0iMTcwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjQ4Ij5NTDwvdGV4dD48L3N2Zz4=',
            email: 'marie.leclerc@sabc-paris1.fr',
            order_index: 1
        },
        {
            name: 'Pierre Dubois',
            role: 'Vice-Président',
            bio: 'Master en gestion de projet, expert en coordination d\'événements universitaires d\'envergure.',
            image_url: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48cmVjdCB3aWR0aD0iMzAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iI2VkOWIyNyIvPjx0ZXh0IHg9IjE1MCIgeT0iMTcwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjQ4Ij5QRDwvdGV4dD48L3N2Zz4=',
            email: 'pierre.dubois@sabc-paris1.fr',
            order_index: 2
        }
    ];

    const insertMember = database.prepare(`
        INSERT INTO team_members (name, role, bio, image_url, email, order_index) 
        VALUES (?, ?, ?, ?, ?, ?)
    `);

    sampleMembers.forEach(member => {
        insertMember.run(
            member.name, 
            member.role, 
            member.bio, 
            member.image_url, 
            member.email, 
            member.order_index
        );
    });

    insertMember.finalize();
    console.log('✅ Données d\'exemple (membres) insérées');
}

function closeDB() {
    if (db) {
        db.close((err) => {
            if (err) {
                console.error('❌ Erreur fermeture DB:', err.message);
            } else {
                console.log('✅ Connexion DB fermée');
            }
        });
        db = null;
    }
}

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🔄 Arrêt en cours...');
    closeDB();
    process.exit(0);
});

module.exports = {
    getDB,
    initDatabase,
    closeDB
};