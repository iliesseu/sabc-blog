/**
 * Interface d'administration SABC
 * Gère toutes les fonctionnalités du panel admin
 */
class AdminPanel {
    constructor() {
        this.currentUser = null;
        this.currentData = {
            articles: [],
            members: [],
            stats: {},
            config: {}
        };
        this.currentFilter = 'all';
        this.init();
    }

    async init() {
        console.log('🚀 Initialisation du panel admin...');
        
        // Attendre un peu pour que la session soit bien établie
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Vérifier l'authentification
        try {
            const response = await apiClient.getCurrentUser();
            if (response.success) {
                this.currentUser = response.user;
                this.setupInterface();
                this.bindEvents();
                await this.loadInitialData();
            } else {
                throw new Error('Authentification échouée');
            }
        } catch (error) {
            console.error('Erreur authentification:', error);
            // Essayer une seconde fois avant de rediriger
            try {
                await new Promise(resolve => setTimeout(resolve, 1000));
                const retryResponse = await apiClient.getCurrentUser();
                if (retryResponse.success) {
                    this.currentUser = retryResponse.user;
                    this.setupInterface();
                    this.bindEvents();
                    await this.loadInitialData();
                    console.log('✅ Panel admin initialisé (après retry)');
                    return;
                }
            } catch (retryError) {
                console.error('Seconde tentative échouée:', retryError);
            }
            window.location.href = '/admin/login';
            return;
        }
        console.log('✅ Panel admin initialisé');
    }

    setupInterface() {
        // Afficher les informations utilisateur
        const userElement = document.getElementById('currentUser');
        if (userElement && this.currentUser) {
            userElement.textContent = this.currentUser.username || 'Admin';
        }

        // Activer la première section
        this.showSection('dashboard');
    }

    bindEvents() {
        // Navigation sidebar
        document.querySelectorAll('.menu-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.dataset.section;
                if (section) {
                    this.showSection(section);
                }
            });
        });

        // Menu mobile
        const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
        const sidebar = document.querySelector('.sidebar');
        
        if (mobileMenuBtn && sidebar) {
            mobileMenuBtn.addEventListener('click', () => {
                sidebar.classList.toggle('show');
            });
        }

        // Fermeture modals
        document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
            btn.addEventListener('click', () => this.closeModal());
        });

        // Fermeture modal en cliquant à l'extérieur
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) this.closeModal();
            });
        });

        // Forms
        this.bindFormEvents();

        // Upload d'images
        this.setupImageUploads();

        // Filtres articles
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.filterArticles(e.target.dataset.filter);
            });
        });
    }

    bindFormEvents() {
        // Article form
        const articleForm = document.getElementById('articleForm');
        if (articleForm) {
            articleForm.addEventListener('submit', (e) => this.handleArticleSubmit(e));
        }

        // Member form
        const memberForm = document.getElementById('memberForm');
        if (memberForm) {
            memberForm.addEventListener('submit', (e) => this.handleMemberSubmit(e));
        }

        // Site config form
        const siteConfigForm = document.getElementById('siteConfigForm');
        if (siteConfigForm) {
            siteConfigForm.addEventListener('submit', (e) => this.handleSiteConfigSubmit(e));
        }

        // Password form
        const passwordForm = document.getElementById('passwordForm');
        if (passwordForm) {
            passwordForm.addEventListener('submit', (e) => this.handlePasswordSubmit(e));
        }
    }

    setupImageUploads() {
        // Article image
        const articleImageArea = document.getElementById('articleImageUpload');
        const articleImageFile = document.getElementById('articleImageFile');
        const articleImagePreview = document.getElementById('articleImagePreview');

        if (articleImageArea && articleImageFile && articleImagePreview) {
            this.setupImageUpload(articleImageArea, articleImageFile, articleImagePreview, 'article');
        }

        // Member image
        const memberImageArea = document.getElementById('memberImageUpload');
        const memberImageFile = document.getElementById('memberImageFile');
        const memberImagePreview = document.getElementById('memberImagePreview');

        if (memberImageArea && memberImageFile && memberImagePreview) {
            this.setupImageUpload(memberImageArea, memberImageFile, memberImagePreview, 'member');
        }
    }

    setupImageUpload(area, fileInput, preview, type) {
        // Click handler
        area.addEventListener('click', () => fileInput.click());

        // File change handler
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.handleImageFile(file, preview, area, type);
            }
        });

        // Drag and drop
        area.addEventListener('dragover', (e) => {
            e.preventDefault();
            area.classList.add('drag-over');
        });

        area.addEventListener('dragleave', () => {
            area.classList.remove('drag-over');
        });

        area.addEventListener('drop', (e) => {
            e.preventDefault();
            area.classList.remove('drag-over');
            
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                this.handleImageFile(file, preview, area, type);
            }
        });
    }

    async handleImageFile(file, preview, area, type) {
        try {
            // Validation
            if (!file.type.startsWith('image/')) {
                throw new Error('Seuls les fichiers image sont autorisés');
            }

            const maxSize = type === 'member' ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
            if (file.size > maxSize) {
                throw new Error(`Le fichier est trop volumineux (max ${maxSize / 1024 / 1024}MB)`);
            }

            // Afficher la preview
            const reader = new FileReader();
            reader.onload = (e) => {
                preview.src = e.target.result;
                preview.classList.add('show');
                area.classList.add('has-image');
                area.querySelector('.upload-placeholder').style.display = 'none';
            };
            reader.readAsDataURL(file);

            // Upload vers le serveur
            this.showLoading(`Upload de l'image...`);
            const imageUrl = await apiClient.handleFileUpload(file, type);
            
            // Stocker l'URL pour la soumission du formulaire
            area.dataset.imageUrl = imageUrl;
            
            this.hideLoading();
            this.showNotification('Image uploadée avec succès', 'success');

        } catch (error) {
            console.error('Erreur upload image:', error);
            this.hideLoading();
            this.showNotification(error.message, 'error');
        }
    }

    async loadInitialData() {
        try {
            this.showLoading('Chargement des données...');
            
            // Charger toutes les données en parallèle
            const [articlesResponse, membersResponse, statsResponse] = await Promise.all([
                apiClient.getArticles(false), // Inclure les brouillons pour l'admin
                apiClient.getMembers(),
                apiClient.getStats()
            ]);

            console.log('📊 Réponse API articles:', articlesResponse);
            this.currentData.articles = articlesResponse.articles || articlesResponse || [];
            this.currentData.members = membersResponse.members || membersResponse || [];
            this.currentData.stats = statsResponse.stats || statsResponse || {};
            console.log('📊 Articles stockés:', this.currentData.articles);

            // Charger la config
            try {
                const configResponse = await apiClient.getAdminConfig();
                this.currentData.config = configResponse.config || [];
            } catch (error) {
                console.warn('Erreur chargement config:', error);
            }

            this.updateInterface();
            this.hideLoading();
            
        } catch (error) {
            console.error('Erreur chargement données:', error);
            this.hideLoading();
            this.showNotification('Erreur lors du chargement des données', 'error');
        }
    }

    updateInterface() {
        this.updateDashboard();
        this.renderArticles();
        this.renderMembers();
        this.updateSettings();
    }

    updateDashboard() {
        const stats = this.currentData.stats;
        
        // Mettre à jour les statistiques
        this.updateStat('totalArticles', stats.articles?.total || 0);
        this.updateStat('publishedArticles', stats.articles?.published || 0);
        this.updateStat('totalMembers', stats.members?.active || 0);
        this.updateStat('totalViews', stats.views?.total || 0);

        // Articles récents
        const recentArticles = this.currentData.articles
            .sort((a, b) => new Date(b.created_at || b.updated_at || Date.now()) - new Date(a.created_at || a.updated_at || Date.now()))
            .slice(0, 5);

        const recentContainer = document.getElementById('recentArticles');
        if (recentContainer) {
            if (recentArticles.length > 0) {
                recentContainer.innerHTML = recentArticles.map(article => `
                    <div class="recent-item">
                        <h4>${article.title}</h4>
                        <p>${article.author || 'SABC Association'} • ${apiClient.formatDate(article.created_at) || 'Date inconnue'}</p>
                        <small class="status-badge ${article.published ? 'published' : 'draft'}">
                            ${article.published ? 'Publié' : 'Brouillon'}
                        </small>
                    </div>
                `).join('');
            } else {
                recentContainer.innerHTML = '<p>Aucun article récent</p>';
            }
        }
    }

    updateStat(elementId, value) {
        const element = document.getElementById(elementId);
        if (element) {
            // Animation du compteur
            const current = parseInt(element.textContent) || 0;
            const target = value;
            const duration = 1000;
            const increment = (target - current) / (duration / 16);
            
            let currentValue = current;
            const updateCounter = () => {
                currentValue += increment;
                if ((increment > 0 && currentValue < target) || (increment < 0 && currentValue > target)) {
                    element.textContent = Math.floor(currentValue);
                    requestAnimationFrame(updateCounter);
                } else {
                    element.textContent = target;
                }
            };
            
            updateCounter();
        }
    }

    renderArticles() {
        const container = document.getElementById('articlesList');
        if (!container) return;

        let articles = this.currentData.articles;

        // Appliquer le filtre
        if (this.currentFilter === 'published') {
            articles = articles.filter(article => article.published);
        } else if (this.currentFilter === 'draft') {
            articles = articles.filter(article => !article.published);
        }

        if (articles.length === 0) {
            container.innerHTML = '<p>Aucun article trouvé.</p>';
            return;
        }

        container.innerHTML = articles.map(article => `
            <div class="article-item">
                <img src="${article.image_url || article.image || '/uploads/default-article.svg'}" 
                     alt="${article.title}" 
                     class="article-image" 
                     loading="lazy"
                     onerror="this.src='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iMjUwIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjI1MCIgZmlsbD0iI2VkOWIyNyIvPjx0ZXh0IHg9IjIwMCIgeT0iMTMwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjIwIj5BUlRJQ0xFPC90ZXh0Pjwvc3ZnPg=='">
                <div class="article-content">
                    <h3>${article.title}</h3>
                    <div class="article-meta">
                        <span>Par ${article.author || 'SABC Association'}</span>
                        <span>•</span>
                        <span>${apiClient.formatDate(article.created_at) || article.date}</span>
                        <span>•</span>
                        <span class="status-badge ${article.published ? 'published' : 'draft'}">
                            ${article.published ? 'Publié' : 'Brouillon'}
                        </span>
                        ${article.featured ? '<span class="status-badge featured">À la une</span>' : ''}
                    </div>
                    <p class="article-excerpt">${article.excerpt || ''}</p>
                    <div class="article-actions">
                        <button class="btn btn-primary" onclick="adminPanel.editArticle(${article.id})">
                            <i class="fas fa-edit"></i> Modifier
                        </button>
                        ${!article.featured ? `
                            <button class="btn btn-success" onclick="adminPanel.toggleFeatured(${article.id}, true)">
                                <i class="fas fa-star"></i> À la une
                            </button>
                        ` : `
                            <button class="btn btn-secondary" onclick="adminPanel.toggleFeatured(${article.id}, false)">
                                <i class="fas fa-star"></i> Retirer
                            </button>
                        `}
                        <button class="btn btn-danger" onclick="adminPanel.deleteArticle(${article.id})">
                            <i class="fas fa-trash"></i> Supprimer
                        </button>
                    </div>
                </div>
            </div>
        `).join('');
    }

    renderMembers() {
        const container = document.getElementById('membersList');
        if (!container) return;

        const members = this.currentData.members;
        
        if (members.length === 0) {
            container.innerHTML = '<p>Aucun membre trouvé.</p>';
            return;
        }

        container.innerHTML = members.map(member => `
            <div class="member-item">
                <img src="${member.image_url || member.image || '/uploads/default-member.jpg'}" 
                     alt="${member.name}" 
                     class="member-avatar" 
                     loading="lazy"
                     onerror="this.src='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48cmVjdCB3aWR0aD0iMzAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iIzAwMzg2ZSIvPjx0ZXh0IHg9IjE1MCIgeT0iMTcwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjQ4Ij5NPC90ZXh0Pjwvc3ZnPg=='"
                <h3>${member.name}</h3>
                <div class="member-role">${member.role}</div>
                <p class="member-bio">${member.bio || ''}</p>
                <div class="member-actions">
                    <button class="btn btn-primary" onclick="adminPanel.editMember(${member.id})">
                        <i class="fas fa-edit"></i> Modifier
                    </button>
                    <button class="btn btn-danger" onclick="adminPanel.deleteMember(${member.id})">
                        <i class="fas fa-trash"></i> Supprimer
                    </button>
                </div>
            </div>
        `).join('');
    }

    updateSettings() {
        // Charger la configuration du site
        const config = this.currentData.config;
        
        // Parcourir la config et mettre à jour les champs
        if (Array.isArray(config)) {
            config.forEach(item => {
                const field = document.getElementById(this.getFieldId(item.key));
                if (field) {
                    field.value = item.value || '';
                }
            });
        }
    }

    getFieldId(configKey) {
        const keyMap = {
            'site_name': 'siteName',
            'site_description': 'siteDescription',
            'contact_email': 'contactEmail',
            'contact_phone': 'contactPhone',
            'contact_address': 'contactAddress'
        };
        return keyMap[configKey] || configKey;
    }

    // Navigation
    showSection(sectionName) {
        // Mettre à jour la navigation
        document.querySelectorAll('.menu-item').forEach(item => {
            item.classList.toggle('active', item.dataset.section === sectionName);
        });

        // Mettre à jour le titre
        const titles = {
            'dashboard': 'Tableau de bord',
            'articles': 'Gestion des actualités',
            'members': 'Gestion de l\'équipe',
            'settings': 'Paramètres'
        };
        
        const pageTitle = document.getElementById('pageTitle');
        if (pageTitle) {
            pageTitle.textContent = titles[sectionName] || sectionName;
        }

        // Afficher la section
        document.querySelectorAll('.content-section').forEach(section => {
            section.classList.toggle('active', section.id === sectionName);
        });

        // Fermer le menu mobile
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            sidebar.classList.remove('show');
        }
    }

    // Modals
    openArticleModal(articleId = null) {
        console.log('🔍 Ouverture modal article, ID:', articleId);
        
        const modal = document.getElementById('articleModal');
        const form = document.getElementById('articleForm');
        const title = document.getElementById('articleModalTitle');

        console.log('📋 Éléments trouvés:', {
            modal: !!modal,
            form: !!form,
            title: !!title
        });

        if (!modal || !form || !title) {
            console.error('❌ Éléments de modal manquants');
            return;
        }

        // Reset form
        form.reset();
        this.resetImageUpload('article');

        if (articleId) {
            title.textContent = 'Modifier l\'article';
            const article = this.currentData.articles.find(a => a.id === articleId);
            if (article) {
                document.getElementById('articleId').value = article.id;
                document.getElementById('articleTitle').value = article.title;
                document.getElementById('articleAuthor').value = article.author || '';
                document.getElementById('articleExcerpt').value = article.excerpt || '';
                document.getElementById('articleContent').value = article.content || '';
                document.getElementById('articlePublished').checked = article.published;
                document.getElementById('articleFeatured').checked = article.featured;
                
                // Charger l'image
                if (article.image_url || article.image) {
                    this.setImagePreview('article', article.image_url || article.image);
                }
            }
        } else {
            title.textContent = 'Nouvel article';
            document.getElementById('articlePublished').checked = true;
        }

        console.log('✅ Affichage de la modal article');
        modal.classList.add('show');
        
        // Vérifier que la modal est bien visible
        setTimeout(() => {
            const isVisible = modal.classList.contains('show') && getComputedStyle(modal).display !== 'none';
            console.log('👀 Modal visible?', isVisible);
        }, 100);
    }

    openMemberModal(memberId = null) {
        const modal = document.getElementById('memberModal');
        const form = document.getElementById('memberForm');
        const title = document.getElementById('memberModalTitle');

        if (!modal || !form || !title) return;

        // Reset form
        form.reset();
        this.resetImageUpload('member');

        if (memberId) {
            title.textContent = 'Modifier le membre';
            const member = this.currentData.members.find(m => m.id === memberId);
            if (member) {
                document.getElementById('memberId').value = member.id;
                document.getElementById('memberName').value = member.name;
                document.getElementById('memberRole').value = member.role;
                document.getElementById('memberBio').value = member.bio || '';
                document.getElementById('memberEmail').value = member.email || '';
                document.getElementById('memberLinkedin').value = member.linkedin || '';
                document.getElementById('memberOrder').value = member.order_index || member.order || 0;
                
                // Charger l'image
                if (member.image_url || member.image) {
                    this.setImagePreview('member', member.image_url || member.image);
                }
            }
        } else {
            title.textContent = 'Nouveau membre';
            document.getElementById('memberOrder').value = this.currentData.members.length;
        }

        modal.classList.add('show');
    }

    closeModal() {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('show');
        });
    }

    resetImageUpload(type) {
        const area = document.getElementById(`${type}ImageUpload`);
        const preview = document.getElementById(`${type}ImagePreview`);
        
        if (area && preview) {
            area.classList.remove('has-image');
            area.dataset.imageUrl = '';
            preview.classList.remove('show');
            preview.src = '';
            area.querySelector('.upload-placeholder').style.display = 'block';
        }
    }

    setImagePreview(type, imageUrl) {
        const area = document.getElementById(`${type}ImageUpload`);
        const preview = document.getElementById(`${type}ImagePreview`);
        
        if (area && preview) {
            area.classList.add('has-image');
            area.dataset.imageUrl = imageUrl;
            preview.src = imageUrl;
            preview.classList.add('show');
            area.querySelector('.upload-placeholder').style.display = 'none';
        }
    }

    // Form handlers
    async handleArticleSubmit(e) {
        e.preventDefault();
        
        try {
            this.showLoading('Sauvegarde en cours...');
            
            const formData = {
                title: document.getElementById('articleTitle').value,
                author: document.getElementById('articleAuthor').value || 'SABC Association',
                excerpt: document.getElementById('articleExcerpt').value,
                content: document.getElementById('articleContent').value,
                published: document.getElementById('articlePublished').checked,
                featured: document.getElementById('articleFeatured').checked
            };

            // Ajouter l'image si uploadée
            const imageArea = document.getElementById('articleImageUpload');
            if (imageArea.dataset.imageUrl) {
                formData.image_url = imageArea.dataset.imageUrl;
            }

            const articleId = document.getElementById('articleId').value;
            
            if (articleId) {
                // Modification
                await apiClient.updateArticle(articleId, formData);
                this.showNotification('Article modifié avec succès', 'success');
            } else {
                // Création
                await apiClient.createArticle(formData);
                this.showNotification('Article créé avec succès', 'success');
            }

            this.closeModal();
            await this.loadInitialData();
            
        } catch (error) {
            console.error('Erreur sauvegarde article:', error);
            this.showNotification(error.message || 'Erreur lors de la sauvegarde', 'error');
        } finally {
            this.hideLoading();
        }
    }

    formatLinkedInUrl(input) {
        if (!input) return '';
        
        // Si c'est déjà une URL complète, la retourner
        if (input.startsWith('http://') || input.startsWith('https://')) {
            return input;
        }
        
        // Si c'est juste un nom d'utilisateur ou une partie d'URL
        if (input.includes('linkedin.com')) {
            return 'https://' + input;
        }
        
        // Si c'est juste un nom d'utilisateur, construire l'URL complète
        return input ? `https://www.linkedin.com/in/${input}` : '';
    }

    async handleMemberSubmit(e) {
        e.preventDefault();
        
        try {
            this.showLoading('Sauvegarde en cours...');
            
            const formData = {
                name: document.getElementById('memberName').value.trim(),
                role: document.getElementById('memberRole').value.trim(),
                bio: document.getElementById('memberBio').value.trim(),
                email: document.getElementById('memberEmail').value.trim(),
                linkedin: this.formatLinkedInUrl(document.getElementById('memberLinkedin').value.trim()),
                order_index: parseInt(document.getElementById('memberOrder').value) || 0,
                active: true  // Par défaut, les membres sont actifs
            };

            // Ajouter l'image si uploadée
            const imageArea = document.getElementById('memberImageUpload');
            if (imageArea.dataset.imageUrl) {
                formData.image_url = imageArea.dataset.imageUrl;
            }

            const memberId = document.getElementById('memberId').value;
            
            if (memberId) {
                // Modification
                await apiClient.updateMember(memberId, formData);
                this.showNotification('Membre modifié avec succès', 'success');
            } else {
                // Création
                await apiClient.createMember(formData);
                this.showNotification('Membre créé avec succès', 'success');
            }

            this.closeModal();
            await this.loadInitialData();
            
        } catch (error) {
            console.error('Erreur sauvegarde membre:', error);
            this.showNotification(error.message || 'Erreur lors de la sauvegarde', 'error');
        } finally {
            this.hideLoading();
        }
    }

    async handleSiteConfigSubmit(e) {
        e.preventDefault();
        
        try {
            this.showLoading('Sauvegarde de la configuration...');
            
            const configs = [
                {
                    key: 'site_name',
                    value: document.getElementById('siteName').value,
                    description: 'Nom du site'
                },
                {
                    key: 'site_description',
                    value: document.getElementById('siteDescription').value,
                    description: 'Description du site'
                },
                {
                    key: 'contact_email',
                    value: document.getElementById('contactEmail').value,
                    description: 'Email de contact'
                },
                {
                    key: 'contact_phone',
                    value: document.getElementById('contactPhone').value,
                    description: 'Téléphone de contact'
                },
                {
                    key: 'contact_address',
                    value: document.getElementById('contactAddress').value,
                    description: 'Adresse de contact'
                }
            ];

            await apiClient.updateConfig(configs);
            this.showNotification('Configuration sauvegardée avec succès', 'success');
            
        } catch (error) {
            console.error('Erreur sauvegarde config:', error);
            this.showNotification(error.message || 'Erreur lors de la sauvegarde', 'error');
        } finally {
            this.hideLoading();
        }
    }

    async handlePasswordSubmit(e) {
        e.preventDefault();
        
        try {
            this.showLoading('Modification du mot de passe...');
            
            const oldPassword = document.getElementById('oldPassword').value;
            const newPassword = document.getElementById('newPassword').value;

            await apiClient.changePassword(oldPassword, newPassword);
            
            // Reset form
            document.getElementById('passwordForm').reset();
            
            this.showNotification('Mot de passe modifié avec succès', 'success');
            
        } catch (error) {
            console.error('Erreur changement mot de passe:', error);
            this.showNotification(error.message || 'Erreur lors de la modification', 'error');
        } finally {
            this.hideLoading();
        }
    }

    // Actions
    editArticle(articleId) {
        this.openArticleModal(articleId);
    }

    editMember(memberId) {
        this.openMemberModal(memberId);
    }

    async deleteArticle(articleId) {
        if (!confirm('Êtes-vous sûr de vouloir supprimer cet article ?')) {
            return;
        }

        try {
            this.showLoading('Suppression en cours...');
            await apiClient.deleteArticle(articleId);
            this.showNotification('Article supprimé avec succès', 'success');
            await this.loadInitialData();
        } catch (error) {
            console.error('Erreur suppression article:', error);
            this.showNotification(error.message || 'Erreur lors de la suppression', 'error');
        } finally {
            this.hideLoading();
        }
    }

    async deleteMember(memberId) {
        if (!confirm('Êtes-vous sûr de vouloir supprimer ce membre ?')) {
            return;
        }

        try {
            this.showLoading('Suppression en cours...');
            await apiClient.deleteMember(memberId);
            this.showNotification('Membre supprimé avec succès', 'success');
            await this.loadInitialData();
        } catch (error) {
            console.error('Erreur suppression membre:', error);
            this.showNotification(error.message || 'Erreur lors de la suppression', 'error');
        } finally {
            this.hideLoading();
        }
    }

    async toggleFeatured(articleId, featured) {
        try {
            await apiClient.setArticleFeatured(articleId, featured);
            this.showNotification(featured ? 'Article mis à la une' : 'Article retiré de la une', 'success');
            await this.loadInitialData();
        } catch (error) {
            console.error('Erreur toggle featured:', error);
            this.showNotification(error.message || 'Erreur lors de la modification', 'error');
        }
    }

    filterArticles(filter) {
        this.currentFilter = filter;
        
        // Mettre à jour les boutons de filtre
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filter);
        });
        
        this.renderArticles();
    }

    // Utilities
    showLoading(message = 'Chargement...') {
        // Créer ou mettre à jour l'overlay de loading
        let overlay = document.getElementById('loadingOverlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'loadingOverlay';
            overlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 9999;
                color: white;
                font-weight: 500;
            `;
            document.body.appendChild(overlay);
        }
        
        overlay.innerHTML = `
            <div style="text-align: center;">
                <div class="loading" style="margin-bottom: 1rem; border-top-color: white;"></div>
                ${message}
            </div>
        `;
        overlay.style.display = 'flex';
    }

    hideLoading() {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.style.display = 'none';
        }
    }

    showNotification(message, type = 'info') {
        // Créer la notification
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            max-width: 400px;
            background: white;
            padding: 1rem 1.5rem;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            transform: translateX(420px);
            transition: transform 0.3s ease;
            z-index: 10000;
            border-left: 4px solid ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
        `;
        
        notification.innerHTML = `
            <div style="display: flex; align-items: center; gap: 0.75rem;">
                <div style="font-size: 1.25rem;">
                    ${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}
                </div>
                <div style="flex: 1;">
                    <div style="font-weight: 500; color: #1f2937;">${message}</div>
                </div>
                <button onclick="this.parentElement.parentElement.remove()" 
                        style="background: none; border: none; font-size: 1.25rem; cursor: pointer; color: #6b7280;">
                    ×
                </button>
            </div>
        `;
        
        document.body.appendChild(notification);
        
        // Animation d'entrée
        setTimeout(() => {
            notification.style.transform = 'translateX(0)';
        }, 10);
        
        // Suppression automatique
        setTimeout(() => {
            notification.style.transform = 'translateX(420px)';
            setTimeout(() => {
                if (notification.parentElement) {
                    notification.remove();
                }
            }, 300);
        }, 5000);
    }

    async refreshData() {
        await this.loadInitialData();
        this.showNotification('Données actualisées', 'success');
    }

    // Debug function pour vérifier l'état de la navigation
    debugNavigation() {
        console.log('🔍 État de la navigation admin:', {
            currentUser: this.currentUser,
            currentData: this.currentData,
            articlesCount: this.currentData.articles?.length || 0,
            membersCount: this.currentData.members?.length || 0,
            modalsPresent: {
                articleModal: !!document.getElementById('articleModal'),
                memberModal: !!document.getElementById('memberModal')
            },
            globalFunctions: {
                showSection: typeof window.showSection,
                openArticleModal: typeof window.openArticleModal,
                openMemberModal: typeof window.openMemberModal,
                logout: typeof window.logout,
                refreshData: typeof window.refreshData
            }
        });
    }
}

// *** ANCIENNES FONCTIONS SUPPRIMÉES - VOIR NOUVELLES VERSIONS DANS initializeAdmin() ***

// *** ANCIENNES FONCTIONS DEBUG SUPPRIMÉES - VOIR NOUVELLES VERSIONS DANS initializeAdmin() ***

// Test functions globales (définie avant initializeAdmin pour éviter les erreurs)
window.testNavigation = () => {
    console.log('🧪 Test des fonctions de navigation:');
    console.log('- showSection:', typeof window.showSection);
    console.log('- openArticleModal:', typeof window.openArticleModal);
    console.log('- openMemberModal:', typeof window.openMemberModal);
    console.log('- logout:', typeof window.logout);
    console.log('- refreshData:', typeof window.refreshData);
};

// Fonction d'initialisation ultra-debug
function initializeAdmin() {
    console.log('🚀 === DÉBUT INITIALISATION ADMIN ===');
    
    try {
        // 1. Vérifier que le DOM est chargé
        console.log('📋 1. DOM Ready State:', document.readyState);
        
        // 2. Vérifier que les éléments critiques existent
        const criticalElements = [
            'articleModal',
            'memberModal', 
            'articleForm',
            'memberForm'
        ];
        
        console.log('📋 2. Vérification éléments critiques:');
        criticalElements.forEach(id => {
            const element = document.getElementById(id);
            console.log(`   - ${id}:`, !!element);
        });
        
        // 3. Créer AdminPanel
        console.log('📋 3. Création AdminPanel...');
        window.adminPanel = new AdminPanel();
        console.log('   ✅ AdminPanel créé:', !!window.adminPanel);
        
        // 4. Créer les fonctions globales
        console.log('📋 4. Création fonctions globales...');
        
        window.showSection = function(sectionName) {
            console.log('🔄 showSection appelée avec:', sectionName);
            if (window.adminPanel) {
                return window.adminPanel.showSection(sectionName);
            }
        };
        
        window.openArticleModal = function(articleId = null) {
            console.log('🔄 openArticleModal appelée avec:', articleId);
            if (window.adminPanel) {
                return window.adminPanel.openArticleModal(articleId);
            }
        };
        
        window.openMemberModal = function(memberId = null) {
            console.log('🔄 openMemberModal appelée avec:', memberId);
            if (window.adminPanel) {
                return window.adminPanel.openMemberModal(memberId);
            }
        };
        
        window.refreshData = async function() {
            console.log('🔄 refreshData appelée');
            if (window.adminPanel) {
                return await window.adminPanel.refreshData();
            }
        };
        
        window.logout = async function() {
            console.log('🚪 logout appelée');
            if (confirm('Êtes-vous sûr de vouloir vous déconnecter ?')) {
                try {
                    console.log('🔄 Appel API logout...');
                    const response = await apiClient.logout();
                    console.log('✅ Réponse logout:', response);
                    
                    if (window.adminPanel) {
                        window.adminPanel.currentUser = null;
                        window.adminPanel.currentData = {
                            articles: [],
                            members: [],
                            stats: {},
                            config: {}
                        };
                    }
                    
                    console.log('🔄 Redirection vers login...');
                    window.location.href = '/admin/login';
                } catch (error) {
                    console.error('❌ Erreur déconnexion:', error);
                    console.log('🔄 Redirection forcée vers login...');
                    window.location.href = '/admin/login';
                }
            }
        };
        
        // 5. Vérifier les fonctions globales
        console.log('📋 5. Vérification fonctions globales:');
        const globalFunctions = ['showSection', 'openArticleModal', 'openMemberModal', 'refreshData', 'logout'];
        globalFunctions.forEach(funcName => {
            console.log(`   - ${funcName}:`, typeof window[funcName]);
        });
        
        // 6. Tester un appel de fonction
        console.log('📋 6. Test appel fonction...');
        try {
            window.testNavigation();
        } catch (error) {
            console.error('❌ Erreur test navigation:', error);
        }
        
        // 7. Attacher les event listeners aux boutons avec onclick
        console.log('📋 7. Attachement des event listeners aux boutons...');
        
        // Attendre un peu que le DOM soit complètement prêt
        setTimeout(() => {
            // Remplacer les onclick inline par des event listeners
            document.querySelectorAll('button[onclick]').forEach(button => {
                const onclickAttr = button.getAttribute('onclick');
                if (onclickAttr) {
                    button.removeAttribute('onclick');
                    button.addEventListener('click', function(e) {
                        e.preventDefault();
                        try {
                            // Utiliser Function au lieu d'eval pour plus de sécurité
                            const func = new Function(onclickAttr);
                            func.call(this);
                        } catch (error) {
                            console.error('Erreur lors de l\'exécution du onclick:', error);
                        }
                    });
                }
            });
            
            console.log('✅ Event listeners attachés');
        }, 100);
        
        console.log('🎉 === INITIALISATION ADMIN TERMINÉE ===');
        
        // Exposer les fonctions de debug
        window.debugAdmin = () => {
            if (window.adminPanel) {
                window.adminPanel.debugNavigation();
            }
        };
        
        window.testButtons = () => {
            console.log('🧪 Test des boutons:');
            const buttons = document.querySelectorAll('button[onclick]');
            console.log(`Trouvé ${buttons.length} boutons avec onclick`);
            buttons.forEach((btn, index) => {
                console.log(`  ${index + 1}. "${btn.textContent.trim()}" → onclick: ${btn.getAttribute('onclick')}`);
            });
        };
        
        console.log('ℹ️ Fonctions disponibles: debugAdmin(), testNavigation(), testButtons()');
        
    } catch (error) {
        console.error('💥 ERREUR CRITIQUE lors de l\'initialisation:', error);
        console.error(error.stack);
    }
}

// Initialisation robuste
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeAdmin);
} else {
    // DOM déjà chargé
    setTimeout(initializeAdmin, 100);
}