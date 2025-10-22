# 🚀 Guide de Migration SABC Blog - Améliorations Production

Ce guide détaille les 3 améliorations majeures implémentées pour optimiser votre blog SABC :

1. **Migration PostgreSQL** pour la production
2. **Stockage images Cloudinary** 
3. **Système de backup automatique**

## 📋 Résumé des Changements

### ✅ **Nouvelles Dépendances**
```json
{
  "pg": "^8.11.3",
  "cloudinary": "^1.41.0", 
  "multer-storage-cloudinary": "^4.0.0",
  "node-cron": "^3.0.3"
}
```

### ✅ **Nouveaux Fichiers**
- `config/database.js` - Gestionnaire multi-DB (PostgreSQL/SQLite)
- `config/cloudinary.js` - Configuration stockage cloud
- `scripts/migrate-postgres.js` - Migration PostgreSQL
- `scripts/backup.js` - Système de backup automatique
- `scripts/restore.js` - Restauration de backups
- `.env.example` - Variables d'environnement complètes

### ✅ **Fichiers Modifiés**
- `models/Article.js` - Compatible PostgreSQL + SQLite
- `models/TeamMember.js` - Compatible PostgreSQL + SQLite
- `routes/articles.js` - Upload Cloudinary
- `routes/members.js` - Upload Cloudinary
- `middleware/auth.js` - Compatible PostgreSQL
- `server.js` - Initialisation avancée
- `package.json` - Nouveaux scripts

---

## 🔧 **1. CONFIGURATION INITIALE**

### Installation des dépendances
```bash
npm install
```

### Configuration des variables d'environnement
Copiez `.env.example` vers `.env` et configurez :

```bash
# Base de données (choisir l'une des options)
# Option A: PostgreSQL (recommandé pour production)
DATABASE_URL=postgresql://username:password@localhost:5432/sabc_blog

# Option B: SQLite (développement uniquement)
# Laisser DATABASE_URL vide

# Cloudinary (optionnel mais recommandé)
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Administration
ADMIN_PASSWORD=votre-mot-de-passe-securise
SESSION_SECRET=votre-clé-session-super-secrète

# Backup automatique
ENABLE_BACKUPS=true
BACKUP_CRON=0 2 * * *
MAX_BACKUPS=7
```

---

## 🐘 **2. MIGRATION POSTGRESQL**

### 2.1 Préparation
1. **Installer PostgreSQL** sur votre serveur
2. **Créer une base de données** :
   ```sql
   CREATE DATABASE sabc_blog;
   CREATE USER sabc_user WITH PASSWORD 'secure_password';
   GRANT ALL PRIVILEGES ON DATABASE sabc_blog TO sabc_user;
   ```

### 2.2 Migration automatique
```bash
# Migration avec création des tables PostgreSQL
npm run migrate:postgres
```

### 2.3 Migration manuelle des données existantes
Si vous avez des données SQLite existantes :

```bash
# 1. Exporter données SQLite
npm run backup

# 2. Configurer PostgreSQL dans .env
# DATABASE_URL=postgresql://sabc_user:password@localhost:5432/sabc_blog

# 3. Créer les tables PostgreSQL
npm run migrate:postgres

# 4. Restaurer les données
npm run restore
# Choisir le backup JSON le plus récent
```

### 2.4 Vérification
```bash
# Démarrer le serveur
npm start

# Vérifier dans les logs :
# ✅ Base de données: PostgreSQL
```

---

## ☁️ **3. CONFIGURATION CLOUDINARY**

### 3.1 Création du compte
1. Aller sur [cloudinary.com](https://cloudinary.com)
2. Créer un compte gratuit
3. Noter vos identifiants Dashboard

### 3.2 Configuration
Ajouter dans `.env` :
```bash
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=your-api-secret
```

### 3.3 Test de connexion
```bash
npm start

# Vérifier dans les logs :
# ✅ Connexion Cloudinary réussie
# ☁️ Images: Cloudinary
```

### 3.4 Migration des images existantes
Les nouvelles images seront automatiquement uploadées sur Cloudinary. Pour migrer les images existantes :

1. Uploader manuellement via l'admin
2. Ou utiliser le script de migration (à développer si nécessaire)

---

## 💾 **4. SYSTÈME DE BACKUP**

### 4.1 Backup manuel
```bash
# Backup complet (DB + export JSON)
npm run backup

# Les fichiers sont créés dans ./backups/
```

### 4.2 Backup automatique
Le système démarre automatiquement en production :
```bash
# Configuré par défaut à 2h du matin tous les jours
BACKUP_CRON=0 2 * * *
```

### 4.3 Restauration
```bash
# Lister et restaurer depuis backup
npm run restore

# Suivre les instructions interactives
```

### 4.4 Stockage backup sur Cloudinary
Les backups sont automatiquement uploadés sur Cloudinary si configuré. Dossier : `sabc-blog/backups/`

---

## 🚀 **5. DÉPLOIEMENT PRODUCTION**

### 5.1 Vercel (Recommandé)

1. **Installer Vercel CLI**
   ```bash
   npm install -g vercel
   ```

2. **Configurer PostgreSQL**
   - Créer une base PostgreSQL (Supabase, Railway, etc.)
   - Noter l'URL de connexion

3. **Déployer**
   ```bash
   vercel --prod
   ```

4. **Variables d'environnement Vercel**
   ```bash
   vercel env add DATABASE_URL
   vercel env add SESSION_SECRET
   vercel env add ADMIN_PASSWORD
   vercel env add CLOUDINARY_CLOUD_NAME
   vercel env add CLOUDINARY_API_KEY
   vercel env add CLOUDINARY_API_SECRET
   ```

5. **Redéployer**
   ```bash
   vercel --prod
   ```

### 5.2 VPS/Serveur dédié

1. **Cloner le projet**
   ```bash
   git clone votre-repo
   cd sabc-api
   npm install --production
   ```

2. **Configuration**
   ```bash
   cp .env.example .env
   # Éditer .env avec vos valeurs production
   ```

3. **Migration base de données**
   ```bash
   npm run migrate:postgres
   ```

4. **Démarrage avec PM2**
   ```bash
   npm install -g pm2
   pm2 start server.js --name "sabc-blog"
   pm2 startup
   pm2 save
   ```

---

## 🔍 **6. VÉRIFICATION ET TESTS**

### 6.1 Checklist post-migration
- [ ] ✅ Serveur démarre sans erreur
- [ ] ✅ Base de données connectée (PostgreSQL ou SQLite)
- [ ] ✅ Cloudinary connecté (si configuré)
- [ ] ✅ Upload d'images fonctionne
- [ ] ✅ Backup automatique programmé (en production)
- [ ] ✅ Admin panel accessible
- [ ] ✅ Site public fonctionne

### 6.2 Test des fonctionnalités
1. **Upload images** : Créer un article avec image
2. **Gestion équipe** : Ajouter un membre avec photo
3. **Backup** : Lancer `npm run backup`
4. **Performance** : Vérifier vitesse de chargement

---

## 🆘 **7. DÉPANNAGE**

### Erreurs PostgreSQL
```bash
# Erreur de connexion
Error: connect ECONNREFUSED
# Solution: Vérifier DATABASE_URL et serveur PostgreSQL

# Erreur permissions
Error: permission denied for table
# Solution: Vérifier les permissions utilisateur DB
```

### Erreurs Cloudinary
```bash
# Erreur API
Error: Invalid API key
# Solution: Vérifier CLOUDINARY_API_KEY et API_SECRET

# Fallback local
# Si Cloudinary échoue, l'upload local fonctionne automatiquement
```

### Erreurs de backup
```bash
# Erreur pg_dump
pg_dump: command not found
# Solution: Installer PostgreSQL client tools

# Permissions dossier
Error: EACCES: permission denied, mkdir 'backups'
# Solution: chmod 755 ./backups
```

---

## 📊 **8. COMPARAISON AVANT/APRÈS**

| Aspect | Avant | Après |
|--------|-------|-------|
| **Base de données** | SQLite seulement | SQLite + PostgreSQL |
| **Images** | Stockage local | Local + Cloudinary |
| **Backup** | Manuel | Automatique + Cloud |
| **Scalabilité** | Limitée | Production-ready |
| **Performances** | Bonnes | Excellentes |
| **Sécurité** | Standard | Renforcée |
| **Maintenance** | Manuelle | Automatisée |

---

## 🎯 **9. PROCHAINES ÉTAPES RECOMMANDÉES**

1. **CDN** : Configurer Cloudinary en CDN pour les images
2. **Monitoring** : Ajouter des logs et monitoring d'erreurs
3. **SSL** : Assurer HTTPS en production
4. **Cache** : Implémenter cache Redis si nécessaire
5. **Tests** : Ajouter tests unitaires et d'intégration

---

## 📞 **10. SUPPORT**

En cas de problème :

1. **Vérifier les logs** : `npm start` et noter les erreurs
2. **Variables d'environnement** : Vérifier `.env`
3. **Dépendances** : `npm install` si erreurs de modules
4. **Base de données** : Vérifier connexion et permissions

**Contact** : Les améliorations sont implémentées et prêtes pour la production !

---

✨ **Félicitations ! Votre blog SABC est maintenant optimisé pour la production mondiale avec PostgreSQL, Cloudinary et backup automatique !** 🎉