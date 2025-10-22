const { dbManager } = require('../config/database');
const bcrypt = require('bcrypt');

async function createPostgreSQLTables() {
    console.log('🐘 Création des tables PostgreSQL...');

    const tables = [
        // Articles table
        `CREATE TABLE IF NOT EXISTS articles (
            id SERIAL PRIMARY KEY,
            title VARCHAR(200) NOT NULL,
            excerpt TEXT,
            content TEXT NOT NULL,
            image_url TEXT,
            author VARCHAR(100) DEFAULT 'SABC Association',
            published BOOLEAN DEFAULT true,
            featured BOOLEAN DEFAULT false,
            view_count INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Team members table
        `CREATE TABLE IF NOT EXISTS team_members (
            id SERIAL PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            role VARCHAR(100) NOT NULL,
            bio TEXT,
            image_url TEXT,
            email VARCHAR(255),
            linkedin VARCHAR(255),
            order_index INTEGER DEFAULT 0,
            active BOOLEAN DEFAULT true,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Admin users table
        `CREATE TABLE IF NOT EXISTS admin_users (
            id SERIAL PRIMARY KEY,
            username VARCHAR(50) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            email VARCHAR(255),
            last_login TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Site configuration table
        `CREATE TABLE IF NOT EXISTS site_config (
            id SERIAL PRIMARY KEY,
            key VARCHAR(100) UNIQUE NOT NULL,
            value TEXT,
            description TEXT,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Analytics table
        `CREATE TABLE IF NOT EXISTS analytics (
            id SERIAL PRIMARY KEY,
            event_type VARCHAR(50) NOT NULL,
            page VARCHAR(255),
            ip_address INET,
            user_agent TEXT,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`
    ];

    // Créer les tables
    for (const tableSQL of tables) {
        try {
            await dbManager.execute(tableSQL);
            console.log('✅ Table créée');
        } catch (error) {
            console.error('❌ Erreur création table:', error);
            throw error;
        }
    }

    // Créer les index
    const indexes = [
        'CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published)',
        'CREATE INDEX IF NOT EXISTS idx_articles_featured ON articles(featured)', 
        'CREATE INDEX IF NOT EXISTS idx_articles_created ON articles(created_at)',
        'CREATE INDEX IF NOT EXISTS idx_members_active ON team_members(active)',
        'CREATE INDEX IF NOT EXISTS idx_members_order ON team_members(order_index)',
        'CREATE INDEX IF NOT EXISTS idx_analytics_timestamp ON analytics(timestamp)'
    ];

    for (const indexSQL of indexes) {
        try {
            await dbManager.execute(indexSQL);
            console.log('✅ Index créé');
        } catch (error) {
            console.warn('⚠️ Index déjà existant:', error.message);
        }
    }

    // Créer trigger pour updated_at
    const triggers = [
        `CREATE OR REPLACE FUNCTION update_updated_at_column()
         RETURNS TRIGGER AS $$
         BEGIN
            NEW.updated_at = CURRENT_TIMESTAMP;
            RETURN NEW;
         END;
         $$ language 'plpgsql'`,

        `DROP TRIGGER IF EXISTS update_articles_updated_at ON articles`,
        `CREATE TRIGGER update_articles_updated_at
         BEFORE UPDATE ON articles
         FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`,

        `DROP TRIGGER IF EXISTS update_team_members_updated_at ON team_members`,
        `CREATE TRIGGER update_team_members_updated_at
         BEFORE UPDATE ON team_members  
         FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`,

        `DROP TRIGGER IF EXISTS update_site_config_updated_at ON site_config`,
        `CREATE TRIGGER update_site_config_updated_at
         BEFORE UPDATE ON site_config
         FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`
    ];

    for (const triggerSQL of triggers) {
        try {
            await dbManager.execute(triggerSQL);
            console.log('✅ Trigger créé');
        } catch (error) {
            console.warn('⚠️ Trigger:', error.message);
        }
    }
}

async function seedInitialData() {
    console.log('🌱 Insertion des données initiales...');

    // Vérifier si l'admin existe
    const adminExists = await dbManager.queryOne(
        'SELECT id FROM admin_users WHERE username = $1',
        ['admin']
    );

    if (!adminExists) {
        const hashedPassword = await bcrypt.hash(
            process.env.ADMIN_PASSWORD || '1234',
            12
        );

        await dbManager.execute(
            'INSERT INTO admin_users (username, password_hash, email) VALUES ($1, $2, $3)',
            ['admin', hashedPassword, process.env.ADMIN_EMAIL || 'admin@sabc.com']
        );
        console.log('✅ Utilisateur admin créé');
    }

    // Configuration initiale
    const configs = [
        ['site_name', 'SABC Association', 'Nom du site'],
        ['site_description', 'Association SABC - Université Paris 1 Panthéon-Sorbonne', 'Description du site'],
        ['contact_email', 'contact@sabc.com', 'Email de contact'],
        ['social_facebook', '', 'Lien Facebook'],
        ['social_instagram', '', 'Lien Instagram'],
        ['social_linkedin', '', 'Lien LinkedIn']
    ];

    for (const [key, value, description] of configs) {
        const exists = await dbManager.queryOne(
            'SELECT id FROM site_config WHERE key = $1',
            [key]
        );

        if (!exists) {
            await dbManager.execute(
                'INSERT INTO site_config (key, value, description) VALUES ($1, $2, $3)',
                [key, value, description]
            );
        }
    }

    console.log('✅ Configuration initiale créée');
}

async function main() {
    try {
        await dbManager.init();
        await createPostgreSQLTables();
        await seedInitialData();
        console.log('🎉 Migration PostgreSQL terminée avec succès !');
        process.exit(0);
    } catch (error) {
        console.error('❌ Erreur migration:', error);
        process.exit(1);
    }
}

if (require.main === module) {
    main();
}

module.exports = { createPostgreSQLTables, seedInitialData };