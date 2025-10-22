/**
 * Gestionnaire de données pour le site SABC
 * Charge les données depuis l'API backend
 */
class DataManager {
    constructor() {
        this.data = {
            news: null,
            members: null,
            config: null
        };
        this.initialized = false;
        this.cache = new Map();
        this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
    }

    async init() {
        try {
            await this.loadAllData();
            this.initialized = true;
            console.log('✅ DataManager initialisé avec succès');
            return true;
        } catch (error) {
            console.error('❌ Erreur lors de l\'initialisation du DataManager:', error);
            this.loadFallbackData();
            this.initialized = true;
            return false;
        }
    }

    async loadAllData() {
        try {
            console.log('🔄 Chargement des données depuis l\'API...');
            
            // Load data in parallel
            const [articlesResponse, membersResponse, configResponse] = await Promise.all([
                apiClient.getArticles(),
                apiClient.getMembers(),
                apiClient.getConfig()
            ]);

            // Process articles data
            const featuredResponse = await apiClient.getFeaturedArticle();
            
            // Format article dates
            const articles = (articlesResponse.articles || []).map(article => ({
                ...article,
                date: apiClient.formatDate(article.created_at) || article.date,
                image: article.image_url || article.image || this.getDefaultImage('project')
            }));

            const featured = featuredResponse.featured ? {
                ...featuredResponse.featured,
                date: apiClient.formatDate(featuredResponse.featured.created_at) || featuredResponse.featured.date,
                image: featuredResponse.featured.image_url || featuredResponse.featured.image || this.getDefaultImage('featured')
            } : null;
            
            this.data.news = {
                featured: featured,
                articles: articles
            };

            // Format member data
            const members = (membersResponse.members || []).map(member => ({
                ...member,
                image: member.image_url || member.image || this.getDefaultImage('member', member.name?.charAt(0) || '?'),
                order: member.order_index || 0
            }));

            this.data.members = {
                members: members
            };

            this.data.config = configResponse.config || {};

            console.log('✅ Données chargées depuis l\'API');
            
            // Cache the data
            this.cacheData();
            
        } catch (error) {
            console.error('📋 Erreur de chargement API, tentative de cache...', error);
            
            // Try to load from cache
            if (!this.loadFromCache()) {
                throw error;
            }
        }
    }

    cacheData() {
        const timestamp = Date.now();
        const cachedData = {
            timestamp,
            news: this.data.news,
            members: this.data.members,
            config: this.data.config
        };
        
        try {
            localStorage.setItem('sabc_cache', JSON.stringify(cachedData));
        } catch (e) {
            console.warn('Impossible de sauvegarder en cache:', e);
        }
    }

    loadFromCache() {
        try {
            const cached = localStorage.getItem('sabc_cache');
            if (!cached) return false;

            const cachedData = JSON.parse(cached);
            const age = Date.now() - cachedData.timestamp;

            // Use cache if less than timeout
            if (age < this.cacheTimeout) {
                this.data.news = cachedData.news;
                this.data.members = cachedData.members;
                this.data.config = cachedData.config;
                console.log('📋 Données chargées depuis le cache');
                return true;
            }
        } catch (e) {
            console.warn('Erreur lecture cache:', e);
        }
        return false;
    }

    loadFallbackData() {
        console.log('📋 Chargement des données par défaut...');
        
        this.data.news = {
            featured: {
                id: 1,
                date: "15 Juillet 2025",
                title: "Assemblée Générale Annuelle 2025",
                excerpt: "L'assemblée générale annuelle de l'association SABC se tiendra dans le prestigieux amphithéâtre Richelieu de la Sorbonne.",
                image: this.getDefaultImage('featured'),
                content: "L'assemblée générale annuelle de l'association SABC se tiendra dans le prestigieux amphithéâtre Richelieu de la Sorbonne.",
                author: "Bureau SABC",
                published: true
            },
            articles: [
                {
                    id: 2,
                    date: "10 Juillet 2025",
                    title: "Nouveau Projet Communautaire",
                    excerpt: "Lancement d'un projet innovant en partenariat avec l'université pour améliorer la vie étudiante sur le campus.",
                    image: this.getDefaultImage('project'),
                    content: "Nous sommes fiers d'annoncer le lancement de notre nouveau projet communautaire.",
                    author: "Marie Leclerc",
                    published: true,
                    order: 1
                }
            ]
        };

        this.data.members = {
            members: [
                {
                    id: 1,
                    name: "Marie Leclerc",
                    role: "Présidente",
                    bio: "Doctorante en sciences politiques, passionnée par l'engagement associatif et le développement durable.",
                    image: this.getDefaultImage('member', 'ML'),
                    email: "marie.leclerc@sabc-paris1.fr",
                    linkedin: "#",
                    order: 1
                }
            ]
        };

        this.data.config = {
            admin: {
                email: "ilias.khafague1@gmail.com"
            },
            site: {
                name: "SABC Association",
                university: "Université Paris 1 Panthéon-Sorbonne"
            }
        };
    }

    getDefaultImage(type, param = '') {
        const images = {
            featured: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4MDAiIGhlaWdodD0iNDAwIj48cmVjdCB3aWR0aD0iODAwIiBoZWlnaHQ9IjQwMCIgZmlsbD0iIzAwMzg2ZSIvPjx0ZXh0IHg9IjQwMCIgeT0iMjEwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjMyIj7DgCBMQSBVTkU8L3RleHQ+PC9zdmc+",
            project: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iMjUwIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjI1MCIgZmlsbD0iI2VkOWIyNyIvPjx0ZXh0IHg9IjIwMCIgeT0iMTMwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjIwIj5QUk9KRVRQPC90ZXh0Pjwvc3ZnPg==",
            member: `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#00386e"/><text x="150" y="170" text-anchor="middle" fill="white" font-family="Arial" font-size="48">${param || '?'}</text></svg>`)}`
        };
        
        return images[type] || images.member;
    }

    // Getters pour les données
    getFeaturedArticle() {
        return this.data.news?.featured || null;
    }

    getArticles() {
        if (!this.data.news?.articles) return [];
        return this.data.news.articles
            .filter(article => article.published)
            .sort((a, b) => new Date(b.created_at || b.date) - new Date(a.created_at || a.date));
    }

    getMembers() {
        if (!this.data.members?.members) return [];
        return this.data.members.members
            .filter(member => member.active !== false)
            .sort((a, b) => (a.order || 999) - (b.order || 999));
    }

    getConfig() {
        return this.data.config || {};
    }

    // Méthodes pour rendre les données dans le HTML
    renderFeaturedArticle() {
        const featured = this.getFeaturedArticle();
        if (!featured) return '';

        return `
            <article class="featured-article">
                <div class="featured-image">
                    <img src="${featured.image}" alt="${featured.title}" loading="lazy"
                         onerror="this.src='${this.getDefaultImage('featured')}'">
                    <div class="featured-badge">À la une</div>
                </div>
                <div class="featured-content">
                    <span class="article-date">${featured.date}</span>
                    <h3>${featured.title}</h3>
                    <p>${featured.excerpt}</p>
                    <a href="/article.html?id=${featured.id}" class="btn btn-primary">En savoir plus</a>
                </div>
            </article>
        `;
    }

    renderArticles() {
        const articles = this.getArticles();
        if (articles.length === 0) return '<p>Aucune actualité disponible.</p>';

        return articles.map(article => `
            <article class="news-card modern">
                <div class="card-image">
                    <img src="${article.image}" alt="${article.title}" loading="lazy"
                         onerror="this.src='${this.getDefaultImage('project')}'">
                </div>
                <div class="card-content">
                    <span class="card-date">${article.date}</span>
                    <h3>${article.title}</h3>
                    <p>${article.excerpt}</p>
                    <a href="/article.html?id=${article.id}" class="card-link">Lire la suite →</a>
                </div>
            </article>
        `).join('');
    }

    renderMembers() {
        const members = this.getMembers();
        if (members.length === 0) return '<p>Aucun membre à afficher.</p>';

        return members.map(member => `
            <div class="member-card elegant">
                <div class="member-image">
                    <img src="${member.image}" alt="${member.name}" loading="lazy"
                         onerror="this.src='${this.getDefaultImage('member', member.name.charAt(0))}'">
                    <div class="member-overlay">
                        <div class="social-links">
                            ${member.linkedin ? `<a href="${member.linkedin}" aria-label="LinkedIn" target="_blank">in</a>` : ''}
                            ${member.email ? `<a href="#" onclick="showContactModal('${member.name.replace(/'/g, "\\'")}', '${member.role.replace(/'/g, "\\'")}', '${member.email.replace(/'/g, "\\'")}')" aria-label="Email">@</a>` : ''}
                        </div>
                    </div>
                </div>
                <div class="member-info">
                    <h3>${member.name}</h3>
                    <p class="member-role">${member.role}</p>
                    <p class="member-bio">${member.bio}</p>
                </div>
            </div>
        `).join('');
    }

    getArticleById(id, isFeatured = false) {
        if (isFeatured && this.data.news?.featured?.id == id) {
            return this.data.news.featured;
        }
        return this.data.news?.articles?.find(article => article.id == id) || null;
    }

    // Méthode pour recharger les données
    async reload() {
        try {
            await this.loadAllData();
            return true;
        } catch (error) {
            console.error('Erreur rechargement données:', error);
            return false;
        }
    }

    // Méthode pour invalider le cache
    clearCache() {
        try {
            localStorage.removeItem('sabc_cache');
            console.log('Cache vidé');
        } catch (e) {
            console.warn('Erreur vidage cache:', e);
        }
    }

    // Vérifier la synchronisation avec l'API
    async checkSync() {
        try {
            const response = await fetch('/api/articles?limit=1');
            const data = await response.json();
            
            if (data.success) {
                console.log('✅ Synchronisation API OK');
                return true;
            } else {
                console.warn('⚠️ Problème de synchronisation API');
                return false;
            }
        } catch (error) {
            console.error('❌ Erreur de synchronisation:', error);
            return false;
        }
    }

    // Forcer la synchronisation
    async forceSync() {
        this.clearCache();
        return await this.reload();
    }
}

// Instance globale
const dataManager = new DataManager();