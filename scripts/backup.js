const fs = require('fs').promises;
const path = require('path');
const { dbManager, isPostgreSQL } = require('../config/database');
const { cloudinary } = require('../config/cloudinary');
const cron = require('node-cron');

class BackupManager {
    constructor() {
        this.backupDir = path.join(__dirname, '../backups');
        this.maxBackups = process.env.MAX_BACKUPS || 7; // Garder 7 backups par défaut
    }

    async init() {
        // Créer le dossier de backup s'il n'existe pas
        try {
            await fs.mkdir(this.backupDir, { recursive: true });
            console.log('📁 Dossier backups initialisé');
        } catch (error) {
            console.error('❌ Erreur création dossier backup:', error);
        }
    }

    async createDatabaseBackup() {
        try {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const backupName = `sabc_backup_${timestamp}`;
            
            if (isPostgreSQL()) {
                return await this.createPostgreSQLBackup(backupName);
            } else {
                return await this.createSQLiteBackup(backupName);
            }
        } catch (error) {
            console.error('❌ Erreur backup base de données:', error);
            throw error;
        }
    }

    async createPostgreSQLBackup(backupName) {
        const { spawn } = require('child_process');
        const backupFile = path.join(this.backupDir, `${backupName}.sql`);
        
        return new Promise((resolve, reject) => {
            const pgDump = spawn('pg_dump', [
                process.env.DATABASE_URL || process.env.POSTGRES_URL,
                '--no-password',
                '--format=plain',
                '--no-owner',
                '--no-privileges'
            ]);

            const writeStream = require('fs').createWriteStream(backupFile);
            pgDump.stdout.pipe(writeStream);

            let errorOutput = '';
            pgDump.stderr.on('data', (data) => {
                errorOutput += data.toString();
            });

            pgDump.on('close', (code) => {
                if (code === 0) {
                    console.log(`✅ Backup PostgreSQL créé: ${backupFile}`);
                    resolve(backupFile);
                } else {
                    console.error('❌ Erreur pg_dump:', errorOutput);
                    reject(new Error(`pg_dump failed with code ${code}: ${errorOutput}`));
                }
            });

            pgDump.on('error', (error) => {
                console.error('❌ Erreur spawn pg_dump:', error);
                reject(error);
            });
        });
    }

    async createSQLiteBackup(backupName) {
        const sqliteFile = path.join(__dirname, '../database/sabc.db');
        const backupFile = path.join(this.backupDir, `${backupName}.db`);
        
        try {
            await fs.copyFile(sqliteFile, backupFile);
            console.log(`✅ Backup SQLite créé: ${backupFile}`);
            return backupFile;
        } catch (error) {
            console.error('❌ Erreur copie SQLite:', error);
            throw error;
        }
    }

    async createDataExport() {
        try {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const exportName = `sabc_data_export_${timestamp}.json`;
            const exportFile = path.join(this.backupDir, exportName);

            // Exporter toutes les données en JSON
            const data = {
                timestamp: new Date().toISOString(),
                version: '1.0',
                articles: [],
                team_members: [],
                site_config: [],
                analytics: []
            };

            // Export articles
            const articlesResult = await dbManager.query('SELECT * FROM articles ORDER BY created_at DESC');
            data.articles = articlesResult.rows;

            // Export team members
            const membersResult = await dbManager.query('SELECT * FROM team_members ORDER BY order_index ASC');
            data.team_members = membersResult.rows;

            // Export site config
            const configResult = await dbManager.query('SELECT * FROM site_config ORDER BY key ASC');
            data.site_config = configResult.rows;

            // Export analytics (derniers 30 jours seulement)
            const analyticsQuery = isPostgreSQL() 
                ? 'SELECT * FROM analytics WHERE timestamp > NOW() - INTERVAL \'30 days\' ORDER BY timestamp DESC'
                : 'SELECT * FROM analytics WHERE timestamp > datetime(\'now\', \'-30 days\') ORDER BY timestamp DESC';
            
            const analyticsResult = await dbManager.query(analyticsQuery);
            data.analytics = analyticsResult.rows;

            // Sauvegarder en JSON
            await fs.writeFile(exportFile, JSON.stringify(data, null, 2), 'utf8');
            console.log(`✅ Export JSON créé: ${exportFile}`);
            
            return exportFile;
        } catch (error) {
            console.error('❌ Erreur export données:', error);
            throw error;
        }
    }

    async uploadToCloudinary(filePath) {
        try {
            if (!process.env.CLOUDINARY_CLOUD_NAME) {
                console.log('ℹ️ Cloudinary non configuré, backup local uniquement');
                return null;
            }

            const fileName = path.basename(filePath);
            const result = await cloudinary.uploader.upload(filePath, {
                resource_type: 'raw',
                folder: 'sabc-blog/backups',
                public_id: fileName.replace(/\.[^/.]+$/, ''), // Remove extension
                overwrite: false
            });

            console.log(`☁️ Backup uploadé sur Cloudinary: ${result.secure_url}`);
            return result.secure_url;
        } catch (error) {
            console.warn('⚠️ Erreur upload Cloudinary backup:', error.message);
            return null;
        }
    }

    async cleanOldBackups() {
        try {
            const files = await fs.readdir(this.backupDir);
            
            // Filtrer et trier les fichiers de backup
            const backupFiles = files
                .filter(file => file.startsWith('sabc_backup_') || file.startsWith('sabc_data_export_'))
                .map(file => ({
                    name: file,
                    path: path.join(this.backupDir, file),
                    stats: null
                }));

            // Obtenir les stats de chaque fichier
            for (const file of backupFiles) {
                try {
                    file.stats = await fs.stat(file.path);
                } catch (error) {
                    console.warn(`⚠️ Impossible de lire stats de ${file.name}:`, error.message);
                }
            }

            // Trier par date de modification (plus récent en premier)
            const validFiles = backupFiles
                .filter(file => file.stats)
                .sort((a, b) => b.stats.mtime - a.stats.mtime);

            // Supprimer les anciens backups
            if (validFiles.length > this.maxBackups) {
                const filesToDelete = validFiles.slice(this.maxBackups);
                
                for (const file of filesToDelete) {
                    try {
                        await fs.unlink(file.path);
                        console.log(`🗑️ Ancien backup supprimé: ${file.name}`);
                    } catch (error) {
                        console.warn(`⚠️ Erreur suppression ${file.name}:`, error.message);
                    }
                }
            }

            console.log(`✅ Nettoyage terminé. ${validFiles.length} backups conservés.`);
        } catch (error) {
            console.error('❌ Erreur nettoyage backups:', error);
        }
    }

    async performFullBackup() {
        console.log('🔄 Démarrage backup complet...');
        
        try {
            await this.init();

            // Backup base de données
            const dbBackupFile = await this.createDatabaseBackup();
            
            // Export JSON
            const jsonExportFile = await this.createDataExport();

            // Upload vers Cloudinary si configuré
            const cloudinaryUrls = [];
            if (dbBackupFile) {
                const dbUrl = await this.uploadToCloudinary(dbBackupFile);
                if (dbUrl) cloudinaryUrls.push(dbUrl);
            }
            
            if (jsonExportFile) {
                const jsonUrl = await this.uploadToCloudinary(jsonExportFile);
                if (jsonUrl) cloudinaryUrls.push(jsonUrl);
            }

            // Nettoyer les anciens backups
            await this.cleanOldBackups();

            console.log('✅ Backup complet terminé avec succès!');
            
            return {
                success: true,
                localFiles: [dbBackupFile, jsonExportFile].filter(Boolean),
                cloudinaryUrls,
                timestamp: new Date().toISOString()
            };

        } catch (error) {
            console.error('❌ Erreur backup complet:', error);
            return {
                success: false,
                error: error.message,
                timestamp: new Date().toISOString()
            };
        }
    }

    startScheduledBackups() {
        // Backup quotidien à 2h du matin
        const cronPattern = process.env.BACKUP_CRON || '0 2 * * *';
        
        console.log(`⏰ Programmation backups automatiques: ${cronPattern}`);
        
        cron.schedule(cronPattern, async () => {
            console.log('🔄 Exécution backup automatique...');
            await this.performFullBackup();
        }, {
            scheduled: true,
            timezone: "Europe/Paris"
        });

        console.log('✅ Backups automatiques programmés');
    }
}

// Fonction pour utilisation CLI
async function runBackup() {
    const backupManager = new BackupManager();
    const result = await backupManager.performFullBackup();
    
    if (result.success) {
        console.log('🎉 Backup terminé avec succès!');
        console.log('📁 Fichiers locaux:', result.localFiles);
        if (result.cloudinaryUrls.length > 0) {
            console.log('☁️ URLs Cloudinary:', result.cloudinaryUrls);
        }
    } else {
        console.error('❌ Backup échoué:', result.error);
        process.exit(1);
    }
}

// Export pour utilisation
module.exports = { BackupManager, runBackup };

// Exécution CLI
if (require.main === module) {
    runBackup().catch(error => {
        console.error('❌ Erreur script backup:', error);
        process.exit(1);
    });
}