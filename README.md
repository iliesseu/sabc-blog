# 🎓 SABC Blog - Site Web Complet avec Administration

Site web moderne pour l'association SABC de l'Université Paris 1 Panthéon-Sorbonne avec panel d'administration intégré.

## ✨ Fonctionnalités

### 🌐 Site Public
- ✅ Design moderne et responsive
- ✅ Animation 3D au chargement
- ✅ Navigation fluide entre sections
- ✅ Actualités dynamiques avec article à la une
- ✅ Trombinoscope de l'équipe
- ✅ Formulaire de contact
- ✅ Optimisé pour mobile et desktop

### 🔧 Panel d'Administration
- ✅ Authentification sécurisée (bcrypt + sessions)
- ✅ Gestion complète des actualités (CRUD)
- ✅ Upload d'images avec optimisation automatique
- ✅ Gestion des membres de l'équipe
- ✅ Statistiques et analytics
- ✅ Configuration du site
- ✅ Interface moderne et intuitive

### 🛡️ Sécurité
- ✅ Protection CSRF
- ✅ Chiffrement des mots de passe (bcrypt)
- ✅ Limitation du taux de requêtes
- ✅ Sanitisation des données (XSS protection)
- ✅ Headers de sécurité (Helmet.js)
- ✅ Validation des données côté serveur

### 📊 Base de données
- ✅ SQLite pour le développement
- ✅ Migrations automatiques
- ✅ Données d'exemple incluses
- ✅ Backup/restore intégré

## 🚀 Installation & Démarrage

### Prérequis
- Node.js 18+ 
- npm ou yarn

### Installation locale

1. **Cloner le projet**
   ```bash
   git clone https://github.com/votre-username/sabc-blog.git
   cd sabc-blog
   ```

2. **Installer les dépendances**
   ```bash
   npm install
   ```

3. **Configuration**
   ```bash
   cp .env.example .env
   # Modifier les variables d'environnement selon vos besoins
   ```

4. **Démarrer en développement**
   ```bash
   npm run dev
   ```

5. **Accès**
   - Site public : http://localhost:3000
   - Administration : http://localhost:3000/admin
   - Mot de passe par défaut : `1234`

## 🌍 Déploiement

### Vercel (Recommandé)

1. **Installation Vercel CLI**
   ```bash
   npm i -g vercel
   ```

2. **Déploiement**
   ```bash
   vercel --prod
   ```

3. **Configuration des variables d'environnement sur Vercel**
   ```bash
   vercel env add SESSION_SECRET
   vercel env add ADMIN_PASSWORD
   vercel env add ADMIN_EMAIL
   ```

### VPS/Serveur dédié

1. **Cloner sur le serveur**
   ```bash
   git clone https://github.com/votre-username/sabc-blog.git
   cd sabc-blog
   npm install --production
   ```

2. **Configuration**
   ```bash
   cp .env.example .env
   # Configurer les variables pour la production
   ```

3. **Démarrage avec PM2**
   ```bash
   npm install -g pm2
   pm2 start server.js --name "sabc-blog"
   pm2 startup
   pm2 save
   ```

4. **Nginx (optionnel)**
   ```nginx
   server {
       listen 80;
       server_name votre-domaine.fr;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

## 📝 Utilisation

### Administration

1. **Connexion**
   - Aller sur `/admin`
   - Utilisateur : `admin`
   - Mot de passe : défini dans `.env`

2. **Gestion des articles**
   - Créer, modifier, supprimer des actualités
   - Définir l'article à la une
   - Upload d'images avec optimisation
   - Statut brouillon/publié

3. **Gestion de l'équipe**
   - Ajouter/modifier les membres
   - Upload de photos de profil
   - Réorganiser l'ordre d'affichage

4. **Configuration**
   - Modifier les informations du site
   - Changer les mots de passe
   - Exporter/importer des données

### API

Le système expose une API RESTful :

#### Articles
- `GET /api/articles` - Liste des articles
- `GET /api/articles/featured` - Article à la une
- `GET /api/articles/:id` - Article spécifique
- `POST /api/articles` - Créer un article (admin)
- `PUT /api/articles/:id` - Modifier un article (admin)
- `DELETE /api/articles/:id` - Supprimer un article (admin)

#### Membres
- `GET /api/members` - Liste des membres
- `GET /api/members/:id` - Membre spécifique
- `POST /api/members` - Créer un membre (admin)
- `PUT /api/members/:id` - Modifier un membre (admin)
- `DELETE /api/members/:id` - Supprimer un membre (admin)

#### Configuration
- `GET /api/config` - Configuration publique du site

## 🛠️ Structure du projet

```
sabc-blog/
├── server.js                 # Serveur Express principal
├── package.json              # Dépendances et scripts
├── vercel.json               # Configuration Vercel
├── .env.example              # Variables d'environnement
├── 
├── database/                 # Base de données
│   ├── init.js              # Initialisation et migrations
│   └── sabc.db              # Fichier SQLite
├── 
├── models/                   # Modèles de données
│   ├── Article.js           # Modèle Article
│   └── TeamMember.js        # Modèle Membre
├── 
├── routes/                   # Routes API
│   ├── articles.js          # Routes articles
│   ├── members.js           # Routes membres
│   ├── admin.js             # Routes admin
│   └── config.js            # Routes configuration
├── 
├── middleware/               # Middlewares
│   └── auth.js              # Authentification
├── 
├── public/                   # Fichiers statiques
│   ├── index.html           # Site public
│   ├── styles.css           # Styles CSS
│   ├── script.js            # JavaScript principal
│   ├── js/                  # Scripts JavaScript
│   │   ├── api-client.js    # Client API
│   │   └── data-manager.js  # Gestionnaire de données
│   └── admin/               # Interface admin
│       ├── index.html       # Dashboard admin
│       ├── login.html       # Page de connexion
│       ├── admin.css        # Styles admin
│       └── admin.js         # JavaScript admin
└── 
└── scripts/                  # Scripts utilitaires
    ├── migrate.js           # Migrations DB
    └── seed.js              # Données d'exemple
```

## 🔧 Développement

### Scripts disponibles

```bash
npm start          # Démarrage production
npm run dev        # Démarrage développement (nodemon)
npm run migrate    # Exécuter les migrations
npm run seed       # Insérer des données d'exemple
```

### Ajout de fonctionnalités

1. **Nouvelle route API**
   - Créer dans `/routes/`
   - Ajouter au serveur principal
   - Documenter dans README

2. **Nouveau modèle**
   - Créer dans `/models/`
   - Ajouter les migrations dans `/database/init.js`
   - Créer les routes correspondantes

3. **Interface admin**
   - Modifier `/public/admin/index.html`
   - Ajouter la logique dans `/public/admin/admin.js`
   - Styliser dans `/public/admin/admin.css`

## 📄 Licence

MIT License - Voir [LICENSE](LICENSE)

## 🤝 Contribution

1. Fork le projet
2. Créer une branche feature (`git checkout -b feature/nouvelle-fonctionnalite`)
3. Commit les changements (`git commit -am 'Ajouter nouvelle fonctionnalité'`)
4. Push vers la branche (`git push origin feature/nouvelle-fonctionnalite`)
5. Ouvrir une Pull Request

## 📞 Support

**Email** : ilias.khafague1@gmail.com

---

**Développé avec ❤️ pour l'association SABC - Université Paris 1 Panthéon-Sorbonne**