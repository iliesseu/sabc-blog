# 🚀 GUIDE DE DÉPLOIEMENT RAPIDE - SABC BLOG

**Date:** 22 octobre 2025  
**Status:** ✅ Prêt pour le déploiement

---

## ✅ ÉTAPES COMPLÉTÉES

- [x] ✅ `.gitignore` créé et configuré
- [x] ✅ Dépôt Git local initialisé
- [x] ✅ Commit initial effectué (37 fichiers, 12,129 lignes)
- [x] ✅ Fichiers sensibles protégés (.env, credentials, database)

---

## 📋 PROCHAINES ÉTAPES

### ÉTAPE 3 : Créer le dépôt GitHub (5 minutes)

1. **Aller sur GitHub** : https://github.com/new
2. **Créer un nouveau repository** :
   - **Nom** : `sabc-blog` (ou votre choix)
   - **Description** : `Site web officiel de l'association SABC`
   - **Visibilité** : `Private` (recommandé) ou `Public`
   - ⚠️ **NE PAS** cocher "Add README" (vous en avez déjà un)
   - ⚠️ **NE PAS** cocher "Add .gitignore" (déjà créé)
   - Cliquer sur **"Create repository"**

3. **Copier l'URL du repository** (GitHub vous la donnera après création)
   - Format : `https://github.com/VOTRE-USERNAME/sabc-blog.git`

4. **Dans le terminal PowerShell**, exécuter ces commandes :
   ```powershell
   # Remplacer URL par votre URL GitHub
   git remote add origin https://github.com/VOTRE-USERNAME/sabc-blog.git
   git branch -M main
   git push -u origin main
   ```

---

### ÉTAPE 4 : Configuration Cloudinary (5 minutes)

**Pourquoi ?** Pour stocker les images de vos articles dans le cloud (gratuit jusqu'à 25GB)

1. **Créer un compte** : https://cloudinary.com/users/register/free
   - Email, mot de passe, nom
   - Confirmer l'email

2. **Récupérer les credentials** :
   - Aller sur le Dashboard : https://cloudinary.com/console
   - Noter ces 3 informations :
     ```
     Cloud Name: _______________
     API Key: _______________
     API Secret: _______________
     ```

3. **Garder ces infos** pour l'étape Vercel

---

### ÉTAPE 5 : Configuration PostgreSQL (5 minutes)

**Pourquoi ?** Base de données production (SQLite ne fonctionne pas sur Vercel)

#### OPTION A : Supabase (Recommandé - Gratuit 500MB)

1. **Créer un compte** : https://supabase.com/dashboard/sign-up
2. **Créer un nouveau projet** :
   - Name: `sabc-blog`
   - Database Password: `[créer un mot de passe fort]`
   - Region: `West EU (Frankfurt)` (ou le plus proche)
   - Cliquer "Create new project" (prend 2-3 minutes)

3. **Récupérer l'URL de connexion** :
   - Aller dans **Settings** > **Database**
   - Section **Connection string** > **URI**
   - Copier l'URL qui ressemble à :
     ```
     postgresql://postgres:[VOTRE-MDP]@db.xxxxxxxxxxxxx.supabase.co:5432/postgres
     ```

#### OPTION B : Neon (Alternative - Gratuit 3GB)

1. **Créer un compte** : https://neon.tech/
2. **Créer un projet** :
   - Project name: `sabc-blog`
   - Region: `AWS eu-central-1` (Frankfurt)
3. **Copier l'URL** affichée (format PostgreSQL)

#### OPTION C : Railway (Alternative - $5/mois après essai)

1. **Créer un compte** : https://railway.app/
2. **New Project** > **Provision PostgreSQL**
3. **Variables** > Copier `DATABASE_URL`

---

### ÉTAPE 6 : Déploiement sur Vercel (10 minutes)

1. **Créer un compte Vercel** : https://vercel.com/signup
   - Se connecter avec GitHub (recommandé)

2. **Import du projet** :
   - Cliquer "Add New Project"
   - Sélectionner votre repository GitHub `sabc-blog`
   - Cliquer "Import"

3. **Configuration des variables d'environnement** :
   - Dans "Environment Variables", ajouter :

   ```
   # OBLIGATOIRES
   NODE_ENV=production
   DATABASE_URL=postgresql://...  (votre URL Supabase/Neon)
   SESSION_SECRET=votre-secret-aleatoire-minimum-32-caracteres
   ADMIN_PASSWORD=votre-mot-de-passe-admin-securise
   ADMIN_EMAIL=admin@sabc.com

   # CLOUDINARY (Recommandé)
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=123456789012345
   CLOUDINARY_API_SECRET=AbCdEfGhIjKlMnOpQrStUvWxYz

   # OPTIONNELS
   ENABLE_BACKUPS=true
   BACKUP_CRON=0 2 * * *
   MAX_BACKUPS=7
   ```

4. **Déployer** :
   - Cliquer "Deploy"
   - Attendre 2-3 minutes
   - Vercel va :
     - ✅ Installer les dépendances
     - ✅ Exécuter `npm run migrate:postgres` (créer les tables)
     - ✅ Démarrer le serveur

5. **Obtenir l'URL** :
   - Après déploiement, Vercel vous donne une URL :
     ```
     https://sabc-blog-xxx.vercel.app
     ```

---

### ÉTAPE 7 : Tests Post-Déploiement (5 minutes)

1. **Site public** :
   - Aller sur `https://votre-site.vercel.app`
   - ✅ Le site doit s'afficher
   - ✅ Pas d'erreur console (F12)

2. **Panel admin** :
   - Aller sur `https://votre-site.vercel.app/admin`
   - ✅ Redirection vers `/admin/login`
   - ✅ Se connecter avec :
     - Username: `admin`
     - Password: `[celui configuré dans ADMIN_PASSWORD]`

3. **Test création article** :
   - ✅ Créer un nouvel article
   - ✅ Uploader une image (doit aller sur Cloudinary)
   - ✅ Publier l'article
   - ✅ Vérifier qu'il apparaît sur le site public

4. **Test équipe** :
   - ✅ Ajouter un membre de l'équipe
   - ✅ Vérifier l'affichage

---

## 🎯 COMMANDES UTILES

### Pousser des modifications sur GitHub
```powershell
git add .
git commit -m "Description des changements"
git push
```

### Redéployer sur Vercel
Vercel redéploie automatiquement à chaque `git push` ! 🎉

### Voir les logs Vercel
1. Dashboard Vercel
2. Votre projet
3. Onglet "Deployments"
4. Cliquer sur le déploiement
5. "Functions" > Voir les logs

---

## 🆘 DÉPANNAGE

### Erreur "Database connection failed"
- Vérifier `DATABASE_URL` dans Vercel
- Vérifier que PostgreSQL est démarré (Supabase/Neon)
- Tester la connexion depuis un client PostgreSQL

### Erreur "Cloudinary upload failed"
- Vérifier les 3 variables Cloudinary
- Images fonctionneront en local sans Cloudinary
- En production, Cloudinary est obligatoire

### Site ne s'affiche pas
- Vérifier les logs Vercel
- Vérifier que `NODE_ENV=production`
- Vérifier que toutes les variables obligatoires sont configurées

### Impossible de se connecter admin
- Vérifier `ADMIN_PASSWORD` dans Vercel
- Essayer avec username: `admin`
- Réinitialiser en modifiant `ADMIN_PASSWORD` et redéployer

---

## 📞 CONTACT ET SUPPORT

- **Documentation complète** : Voir `DOCUMENTATION_COMPLETE.md`
- **Aide mémoire** : Voir `AIDE_MEMOIRE.txt`
- **Migration** : Voir `MIGRATION_GUIDE.md`

---

## 🎉 FÉLICITATIONS !

Une fois ces étapes terminées, votre blog SABC sera :
- ✅ **En ligne 24h/24** dans le monde entier
- ✅ **Sécurisé** avec HTTPS automatique
- ✅ **Performant** avec CDN global de Vercel
- ✅ **Évolutif** et facile à maintenir
- ✅ **Gratuit** (dans les limites des plans gratuits)

**Votre site sera accessible à l'URL** : `https://votre-site.vercel.app`

---

**Bonne chance ! 🚀**
