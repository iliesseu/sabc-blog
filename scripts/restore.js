const fs = require('fs').promises;
const path = require('path');
const { dbManager, isPostgreSQL } = require('../config/database');

class RestoreManager {
    constructor() {
        this.backupDir = path.join(__dirname, '../backups');
    }

    async listBackups() {
        try {
            const files = await fs.readdir(this.backupDir);
            
            const backups = [];
            
            for (const file of files) {
                if (file.startsWith('sabc_backup_') || file.startsWith('sabc_data_export_')) {
                    const filePath = path.join(this.backupDir, file);
                    const stats = await fs.stat(filePath);
                    
                    backups.push({
                        name: file,
                        path: filePath,
                        size: stats.size,
                        created: stats.mtime,
                        type: file.includes('data_export') ? 'json' : 'database'
                    });
                }
            }
            
            // Trier par date de création (plus récent en premier)
            backups.sort((a, b) => b.created - a.created);
            
            return backups;
        } catch (error) {
            console.error('❌ Erreur lecture backups:', error);
            return [];
        }
    }

    async restoreFromJSON(filePath) {
        try {
            console.log(`🔄 Restauration depuis JSON: ${filePath}`);
            
            // Lire le fichier JSON
            const jsonData = await fs.readFile(filePath, 'utf8');
            const data = JSON.parse(jsonData);
            
            console.log(`📊 Données trouvées:`);
            console.log(`   - Articles: ${data.articles?.length || 0}`);
            console.log(`   - Membres équipe: ${data.team_members?.length || 0}`);
            console.log(`   - Configuration: ${data.site_config?.length || 0}`);
            console.log(`   - Analytics: ${data.analytics?.length || 0}`);

            // Confirmer avant restauration
            const readline = require('readline');
            const rl = readline.createInterface({
                input: process.stdin,
                output: process.stdout
            });

            const confirm = await new Promise(resolve => {
                rl.question('⚠️ Cette opération va remplacer toutes les données actuelles. Continuer? (y/N): ', resolve);
            });
            rl.close();

            if (confirm.toLowerCase() !== 'y' && confirm.toLowerCase() !== 'yes') {
                console.log('❌ Restauration annulée par l\'utilisateur');
                return false;
            }

            // Commencer la restauration
            console.log('🔄 Début de la restauration...');

            // Vider les tables existantes
            await this.clearTables();

            // Restaurer les données
            if (data.articles?.length > 0) {
                await this.restoreArticles(data.articles);
            }

            if (data.team_members?.length > 0) {
                await this.restoreTeamMembers(data.team_members);
            }

            if (data.site_config?.length > 0) {
                await this.restoreSiteConfig(data.site_config);
            }

            if (data.analytics?.length > 0) {
                await this.restoreAnalytics(data.analytics);
            }

            console.log('✅ Restauration JSON terminée avec succès!');
            return true;

        } catch (error) {
            console.error('❌ Erreur restauration JSON:', error);
            throw error;
        }
    }

    async restoreFromDatabase(filePath) {
        try {
            console.log(`🔄 Restauration base de données: ${filePath}`);

            if (isPostgreSQL()) {
                return await this.restorePostgreSQL(filePath);
            } else {
                return await this.restoreSQLite(filePath);
            }
        } catch (error) {
            console.error('❌ Erreur restauration base de données:', error);
            throw error;
        }
    }

    async restorePostgreSQL(sqlFile) {
        const { spawn } = require('child_process');
        
        return new Promise((resolve, reject) => {
            const psql = spawn('psql', [
                process.env.DATABASE_URL || process.env.POSTGRES_URL,
                '--file', sqlFile,
                '--quiet'
            ]);

            let errorOutput = '';
            psql.stderr.on('data', (data) => {
                errorOutput += data.toString();
            });

            psql.on('close', (code) => {
                if (code === 0) {
                    console.log('✅ Restauration PostgreSQL terminée');
                    resolve(true);
                } else {
                    console.error('❌ Erreur psql:', errorOutput);
                    reject(new Error(`psql failed with code ${code}: ${errorOutput}`));
                }
            });

            psql.on('error', (error) => {
                console.error('❌ Erreur spawn psql:', error);
                reject(error);
            });
        });
    }

    async restoreSQLite(dbFile) {
        try {
            const targetFile = path.join(__dirname, '../database/sabc.db');
            
            // Créer une sauvegarde de la DB actuelle
            const backupCurrent = `${targetFile}.backup.${Date.now()}`;
            try {
                await fs.copyFile(targetFile, backupCurrent);
                console.log(`💾 Sauvegarde actuelle créée: ${backupCurrent}`);
            } catch (error) {
                console.warn('⚠️ Impossible de sauvegarder DB actuelle:', error.message);
            }

            // Restaurer la DB
            await fs.copyFile(dbFile, targetFile);
            console.log('✅ Restauration SQLite terminée');
            
            return true;
        } catch (error) {
            console.error('❌ Erreur restauration SQLite:', error);
            throw error;
        }
    }

    async clearTables() {
        console.log('🗑️ Vidage des tables...');
        
        try {
            // Ordre de suppression pour respecter les contraintes
            const tables = ['analytics', 'articles', 'team_members', 'site_config'];
            
            for (const table of tables) {
                const query = isPostgreSQL() 
                    ? `TRUNCATE TABLE ${table} RESTART IDENTITY CASCADE`
                    : `DELETE FROM ${table}`;
                
                await dbManager.execute(query);
                console.log(`   ✓ Table ${table} vidée`);
            }
        } catch (error) {
            console.error('❌ Erreur vidage tables:', error);
            throw error;
        }
    }

    async restoreArticles(articles) {
        console.log(`📝 Restauration ${articles.length} articles...`);
        
        for (const article of articles) {
            try {
                if (isPostgreSQL()) {
                    const query = `
                        INSERT INTO articles (id, title, excerpt, content, image_url, author, published, featured, view_count, created_at, updated_at)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                    `;
                    const params = [
                        article.id, article.title, article.excerpt, article.content,
                        article.image_url, article.author, article.published, article.featured,
                        article.view_count, article.created_at, article.updated_at
                    ];
                    await dbManager.execute(query, params);
                } else {
                    const query = `
                        INSERT INTO articles (id, title, excerpt, content, image_url, author, published, featured, view_count, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `;
                    const params = [
                        article.id, article.title, article.excerpt, article.content,
                        article.image_url, article.author, article.published ? 1 : 0, 
                        article.featured ? 1 : 0, article.view_count, article.created_at, article.updated_at
                    ];
                    await dbManager.execute(query, params);
                }
            } catch (error) {
                console.warn(`⚠️ Erreur restauration article ${article.id}:`, error.message);
            }
        }
        
        console.log('   ✓ Articles restaurés');
    }

    async restoreTeamMembers(members) {
        console.log(`👥 Restauration ${members.length} membres équipe...`);
        
        for (const member of members) {
            try {
                if (isPostgreSQL()) {
                    const query = `
                        INSERT INTO team_members (id, name, role, bio, image_url, email, linkedin, order_index, active, created_at, updated_at)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                    `;
                    const params = [
                        member.id, member.name, member.role, member.bio, member.image_url,
                        member.email, member.linkedin, member.order_index, member.active,
                        member.created_at, member.updated_at
                    ];
                    await dbManager.execute(query, params);
                } else {
                    const query = `
                        INSERT INTO team_members (id, name, role, bio, image_url, email, linkedin, order_index, active, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `;
                    const params = [
                        member.id, member.name, member.role, member.bio, member.image_url,
                        member.email, member.linkedin, member.order_index, member.active ? 1 : 0,
                        member.created_at, member.updated_at
                    ];
                    await dbManager.execute(query, params);
                }
            } catch (error) {
                console.warn(`⚠️ Erreur restauration membre ${member.id}:`, error.message);
            }
        }
        
        console.log('   ✓ Membres équipe restaurés');
    }

    async restoreSiteConfig(configs) {
        console.log(`⚙️ Restauration ${configs.length} paramètres de configuration...`);
        
        for (const config of configs) {
            try {
                if (isPostgreSQL()) {
                    const query = `
                        INSERT INTO site_config (id, key, value, description, updated_at)
                        VALUES ($1, $2, $3, $4, $5)
                    `;
                    const params = [config.id, config.key, config.value, config.description, config.updated_at];
                    await dbManager.execute(query, params);
                } else {
                    const query = `
                        INSERT INTO site_config (id, key, value, description, updated_at)
                        VALUES (?, ?, ?, ?, ?)
                    `;
                    const params = [config.id, config.key, config.value, config.description, config.updated_at];
                    await dbManager.execute(query, params);
                }
            } catch (error) {
                console.warn(`⚠️ Erreur restauration config ${config.key}:`, error.message);
            }
        }
        
        console.log('   ✓ Configuration restaurée');
    }

    async restoreAnalytics(analytics) {
        console.log(`📊 Restauration ${analytics.length} entrées analytics...`);
        
        for (const entry of analytics) {
            try {
                if (isPostgreSQL()) {
                    const query = `
                        INSERT INTO analytics (id, event_type, page, ip_address, user_agent, timestamp)
                        VALUES ($1, $2, $3, $4, $5, $6)
                    `;
                    const params = [entry.id, entry.event_type, entry.page, entry.ip_address, entry.user_agent, entry.timestamp];
                    await dbManager.execute(query, params);
                } else {
                    const query = `
                        INSERT INTO analytics (id, event_type, page, ip_address, user_agent, timestamp)
                        VALUES (?, ?, ?, ?, ?, ?)
                    `;
                    const params = [entry.id, entry.event_type, entry.page, entry.ip_address, entry.user_agent, entry.timestamp];
                    await dbManager.execute(query, params);
                }
            } catch (error) {
                console.warn(`⚠️ Erreur restauration analytics ${entry.id}:`, error.message);
            }
        }
        
        console.log('   ✓ Analytics restaurées');
    }
}

// Fonction pour utilisation CLI
async function runRestore() {
    const restoreManager = new RestoreManager();
    const backups = await restoreManager.listBackups();
    
    if (backups.length === 0) {
        console.log('❌ Aucun backup trouvé dans le dossier backups/');
        return;
    }

    console.log('📋 Backups disponibles:');
    backups.forEach((backup, index) => {
        const size = (backup.size / 1024 / 1024).toFixed(2);
        console.log(`   ${index + 1}. ${backup.name} (${size}MB, ${backup.type}, ${backup.created.toLocaleString()})`);
    });

    const readline = require('readline');
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const choice = await new Promise(resolve => {
        rl.question('Choisir un backup à restaurer (numéro): ', resolve);
    });
    rl.close();

    const index = parseInt(choice) - 1;
    if (index < 0 || index >= backups.length) {
        console.log('❌ Choix invalide');
        return;
    }

    const selectedBackup = backups[index];
    console.log(`🔄 Restauration de: ${selectedBackup.name}`);

    try {
        if (selectedBackup.type === 'json') {
            await restoreManager.restoreFromJSON(selectedBackup.path);
        } else {
            await restoreManager.restoreFromDatabase(selectedBackup.path);
        }
        
        console.log('🎉 Restauration terminée avec succès!');
    } catch (error) {
        console.error('❌ Erreur durant la restauration:', error);
    }
}

// Export pour utilisation
module.exports = { RestoreManager, runRestore };

// Exécution CLI
if (require.main === module) {
    runRestore().catch(error => {
        console.error('❌ Erreur script restore:', error);
        process.exit(1);
    });
}