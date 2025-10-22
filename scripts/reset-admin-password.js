/**
 * Script pour réinitialiser le mot de passe administrateur
 * Usage: node scripts/reset-admin-password.js [nouveau-mot-de-passe]
 */

const bcrypt = require('bcrypt');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
require('dotenv').config();

const DB_PATH = path.join(__dirname, '../database/sabc.db');

async function resetAdminPassword() {
    return new Promise(async (resolve, reject) => {
        // Récupérer le nouveau mot de passe depuis les arguments ou utiliser celui du .env
        const newPassword = process.argv[2] || process.env.ADMIN_PASSWORD || 'Admin2025!';
        
        console.log('🔄 Réinitialisation du mot de passe administrateur...');
        console.log(`📝 Nouveau mot de passe: ${newPassword}`);
        
        try {
            // Hasher le nouveau mot de passe
            const hashedPassword = await bcrypt.hash(newPassword, 12);
            
            // Ouvrir la base de données
            const db = new sqlite3.Database(DB_PATH, (err) => {
                if (err) {
                    console.error('❌ Erreur connexion base de données:', err.message);
                    reject(err);
                    return;
                }
                console.log('✅ Connexion base de données établie');
            });
            
            // Mettre à jour le mot de passe
            db.run(
                'UPDATE admin_users SET password_hash = ? WHERE username = ?',
                [hashedPassword, 'admin'],
                function(err) {
                    if (err) {
                        console.error('❌ Erreur mise à jour mot de passe:', err.message);
                        reject(err);
                        return;
                    }
                    
                    if (this.changes === 0) {
                        console.log('⚠️ Aucun utilisateur admin trouvé, création...');
                        
                        // Créer l'utilisateur admin s'il n'existe pas
                        db.run(
                            'INSERT INTO admin_users (username, password_hash, email) VALUES (?, ?, ?)',
                            ['admin', hashedPassword, process.env.ADMIN_EMAIL || 'admin@sabc.com'],
                            function(insertErr) {
                                if (insertErr) {
                                    console.error('❌ Erreur création utilisateur:', insertErr.message);
                                    reject(insertErr);
                                } else {
                                    console.log('✅ Utilisateur admin créé avec succès');
                                    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                                    console.log('🎉 MOT DE PASSE CONFIGURÉ AVEC SUCCÈS !');
                                    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                                    console.log(`👤 Nom d'utilisateur: admin`);
                                    console.log(`🔑 Mot de passe: ${newPassword}`);
                                    console.log(`📧 Email: ${process.env.ADMIN_EMAIL || 'admin@sabc.com'}`);
                                    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                                    console.log('🌐 Accédez au panel admin: http://localhost:3000/admin');
                                    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                                }
                                db.close();
                                resolve();
                            }
                        );
                    } else {
                        console.log('✅ Mot de passe mis à jour avec succès');
                        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                        console.log('🎉 MOT DE PASSE RÉINITIALISÉ AVEC SUCCÈS !');
                        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                        console.log(`👤 Nom d'utilisateur: admin`);
                        console.log(`🔑 Nouveau mot de passe: ${newPassword}`);
                        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                        console.log('🌐 Accédez au panel admin: http://localhost:3000/admin');
                        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                        db.close();
                        resolve();
                    }
                }
            );
            
        } catch (error) {
            console.error('❌ Erreur:', error.message);
            reject(error);
        }
    });
}

// Exécuter le script
resetAdminPassword()
    .then(() => {
        console.log('✅ Opération terminée');
        process.exit(0);
    })
    .catch((error) => {
        console.error('❌ Échec de l\'opération:', error);
        process.exit(1);
    });
