document.addEventListener('DOMContentLoaded', async function() {
    console.log('🚀 Initialisation du site SABC...');
    
    // Initialiser les services
    try {
        await dataManager.init();
        console.log('✅ DataManager initialisé');
    } catch (error) {
        console.error('❌ Erreur initialisation DataManager:', error);
    }
    
    // Charger le contenu dynamique
    loadDynamicContent();
    
    // Gestion du loader 3D
    const loader = document.getElementById('loader');
    const progressBar = document.querySelector('.progress-bar');
    
    // Simuler le chargement avec animation de progression
    let progress = 0;
    const progressInterval = setInterval(() => {
        progress += Math.random() * 15;
        if (progress > 90) progress = 90;
        
        if (progressBar) {
            progressBar.style.width = progress + '%';
        }
    }, 100);
    
    // Finaliser le chargement après que les données soient chargées
    setTimeout(() => {
        clearInterval(progressInterval);
        if (progressBar) progressBar.style.width = '100%';
        
        setTimeout(() => {
            loader.classList.add('hidden');
            // Déclencher les animations d'entrée
            animateOnScroll();
        }, 500);
    }, 2000);

    // Navigation principale
    const navLinks = document.querySelectorAll('.nav-link');
    const sections = document.querySelectorAll('.section');
    const menuToggle = document.querySelector('.menu-toggle');
    const mainNav = document.querySelector('.main-nav');

    // Gestion du menu mobile
    if (menuToggle) {
        menuToggle.addEventListener('click', function() {
            mainNav.classList.toggle('active');
            this.classList.toggle('active');
        });
    }

    // Navigation entre sections avec gestion d'historique
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            
            const targetId = this.getAttribute('href').substring(1);
            navigateToSection(targetId);
        });
    });

    function navigateToSection(targetId) {
        // Mettre à jour les classes actives
        navLinks.forEach(navLink => navLink.classList.remove('active'));
        const targetLink = document.querySelector(`[href="#${targetId}"]`);
        if (targetLink) targetLink.classList.add('active');
        
        sections.forEach(section => section.classList.remove('active'));
        const targetSection = document.getElementById(targetId);
        if (targetSection) {
            targetSection.classList.add('active');
        }
        
        // Fermer le menu mobile après navigation
        if (mainNav) mainNav.classList.remove('active');
        if (menuToggle) menuToggle.classList.remove('active');
        
        // Scroll en haut avec animation
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });

        // Réinitialiser les animations pour la nouvelle section
        setTimeout(() => {
            animateOnScroll();
            if (targetId === 'apropos') {
                animateStats();
            }
        }, 300);

        // Mettre à jour l'URL sans recharger la page
        history.pushState({ section: targetId }, '', `#${targetId}`);
    }

    // Gérer le retour en arrière du navigateur
    window.addEventListener('popstate', function(e) {
        const section = e.state?.section || 'actualites';
        navigateToSection(section);
    });

    // Gérer l'URL initiale
    const initialSection = window.location.hash.substring(1) || 'actualites';
    if (initialSection && initialSection !== 'actualites') {
        setTimeout(() => navigateToSection(initialSection), 100);
    }

    // Gestion du formulaire de contact
    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
        contactForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const formData = {
                name: document.getElementById('name').value.trim(),
                email: document.getElementById('email').value.trim(),
                subject: document.getElementById('subject').value.trim(),
                message: document.getElementById('message').value.trim()
            };
            
            // Validation côté client
            if (!formData.name || !formData.email || !formData.subject || !formData.message) {
                showNotification('Veuillez remplir tous les champs', 'error');
                return;
            }

            if (!isValidEmail(formData.email)) {
                showNotification('Veuillez saisir une adresse email valide', 'error');
                return;
            }
            
            // Animation du bouton
            const submitBtn = this.querySelector('.btn-primary');
            const originalText = submitBtn.innerHTML;
            submitBtn.innerHTML = '<span>Envoi en cours...</span>';
            submitBtn.disabled = true;
            
            try {
                // Simuler l'envoi d'email (à implémenter avec un service backend)
                await new Promise(resolve => setTimeout(resolve, 1500));
                
                showNotification('Message envoyé avec succès ! Nous vous répondrons rapidement.', 'success');
                contactForm.reset();
                
                // Réinitialiser les labels flottants
                document.querySelectorAll('.form-group label').forEach(label => {
                    label.style.transform = '';
                    label.style.top = '';
                    label.style.fontSize = '';
                    label.style.color = '';
                });
                
            } catch (error) {
                console.error('Erreur envoi formulaire:', error);
                showNotification('Erreur lors de l\'envoi du message. Veuillez réessayer ou nous contacter directement.', 'error');
            } finally {
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
            }
        });
    }

    // Gestion des labels flottants du formulaire
    const formInputs = document.querySelectorAll('.form-group input, .form-group textarea');
    formInputs.forEach(input => {
        // État initial
        updateFloatingLabel(input);
        
        // Événements
        input.addEventListener('focus', () => updateFloatingLabel(input, true));
        input.addEventListener('blur', () => updateFloatingLabel(input));
        input.addEventListener('input', () => updateFloatingLabel(input));
    });

    function updateFloatingLabel(input, focused = false) {
        const label = input.parentNode.querySelector('label');
        if (!label) return;

        const hasValue = input.value.trim().length > 0;
        const shouldFloat = focused || hasValue;

        if (shouldFloat) {
            label.style.transform = 'translateY(-12px) scale(0.75)';
            label.style.color = focused ? '#00386e' : '#666';
        } else {
            label.style.transform = 'translateY(0) scale(1)';
            label.style.color = '#999';
        }
    }

    // Validation email
    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // Animation des cartes au scroll
    function animateOnScroll() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry, index) => {
                if (entry.isIntersecting) {
                    setTimeout(() => {
                        entry.target.classList.add('animate-in');
                    }, index * 100);
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        });

        // Observer tous les éléments animables dans la section active
        const activeSection = document.querySelector('.section.active');
        if (activeSection) {
            const animatedElements = activeSection.querySelectorAll(
                '.news-card, .member-card, .contact-item, .about-card, .featured-article'
            );
            
            animatedElements.forEach(el => {
                el.classList.remove('animate-in');
                observer.observe(el);
            });
        }
    }

    // Animation des statistiques
    function animateStats() {
        const statNumbers = document.querySelectorAll('.stat-number');
        
        statNumbers.forEach(stat => {
            const target = parseInt(stat.getAttribute('data-count'));
            const duration = 2000;
            const increment = target / (duration / 16);
            let current = 0;
            
            const updateCount = () => {
                current += increment;
                if (current < target) {
                    stat.textContent = Math.floor(current);
                    requestAnimationFrame(updateCount);
                } else {
                    stat.textContent = target;
                }
            };
            
            // Observer pour déclencher l'animation
            const observer = new IntersectionObserver((entries) => {
                if (entries[0].isIntersecting) {
                    updateCount();
                    observer.disconnect();
                }
            });
            
            observer.observe(stat);
        });
    }

    // Effet parallaxe léger sur le header
    let lastScrollY = window.scrollY;
    const header = document.querySelector('.main-header');
    
    window.addEventListener('scroll', throttle(() => {
        const currentScrollY = window.scrollY;
        
        if (currentScrollY > lastScrollY && currentScrollY > 100) {
            header.style.transform = 'translateY(-100%)';
        } else {
            header.style.transform = 'translateY(0)';
        }
        
        lastScrollY = currentScrollY;
    }, 16)); // ~60fps

    // Animation du cube 3D au survol
    const cube = document.querySelector('.cube');
    if (cube) {
        let mouseX = 0;
        let mouseY = 0;
        let isLoading = true;
        
        document.addEventListener('mousemove', (e) => {
            if (!isLoading) return;
            
            mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
            mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
        });
        
        function animateCube() {
            if (cube && isLoading) {
                cube.style.transform = `
                    rotateX(${mouseY * 30}deg) 
                    rotateY(${mouseX * 30}deg)
                `;
            }
            requestAnimationFrame(animateCube);
        }
        
        animateCube();
        
        // Arrêter l'animation interactive quand le loader disparaît
        setTimeout(() => { isLoading = false; }, 3000);
    }

    // Gestion du rechargement des données
    let lastDataCheck = Date.now();
    setInterval(async () => {
        try {
            const now = Date.now();
            if (now - lastDataCheck > 5 * 60 * 1000) { // Toutes les 5 minutes
                console.log('🔄 Vérification des mises à jour...');
                await dataManager.reload();
                loadDynamicContent();
                lastDataCheck = now;
            }
        } catch (error) {
            console.warn('Erreur lors de la vérification des mises à jour:', error);
        }
    }, 60000); // Vérifier toutes les minutes

    console.log('✅ Site SABC initialisé avec succès');
});

// Fonction pour charger le contenu dynamique
function loadDynamicContent() {
    if (!dataManager.initialized) {
        console.warn('DataManager non initialisé, rechargement dans 1 seconde...');
        setTimeout(loadDynamicContent, 1000);
        return;
    }
    
    console.log('🔄 Mise à jour du contenu dynamique...');
    
    try {
        // Actualités à la une
        const featuredContainer = document.querySelector('.news-featured');
        if (featuredContainer) {
            const featuredContent = dataManager.renderFeaturedArticle();
            featuredContainer.innerHTML = featuredContent || '<p>Aucun article à la une.</p>';
        }
        
        // Grille des actualités
        const newsGrid = document.querySelector('.news-grid');
        if (newsGrid) {
            const articlesContent = dataManager.renderArticles();
            newsGrid.innerHTML = articlesContent;
        }
        
        // Équipe
        const teamGrid = document.querySelector('.team-grid');
        if (teamGrid) {
            const membersContent = dataManager.renderMembers();
            teamGrid.innerHTML = membersContent;
        }
        
        // Configuration du site
        const config = dataManager.getConfig();
        if (config.site) {
            document.title = `${config.site.name} - ${config.site.university}`;
            
            // Mettre à jour les informations de contact si présentes
            updateContactInfo(config.site);
        }
        
        console.log('✅ Contenu mis à jour avec succès');
    } catch (error) {
        console.error('❌ Erreur lors de la mise à jour du contenu:', error);
    }
}

// Fonction pour mettre à jour les informations de contact
function updateContactInfo(siteConfig) {
    if (siteConfig.email) {
        const emailElements = document.querySelectorAll('[data-contact="email"]');
        emailElements.forEach(el => el.textContent = siteConfig.email);
    }
    
    if (siteConfig.phone) {
        const phoneElements = document.querySelectorAll('[data-contact="phone"]');
        phoneElements.forEach(el => el.textContent = siteConfig.phone);
    }
    
    if (siteConfig.address) {
        const addressElements = document.querySelectorAll('[data-contact="address"]');
        addressElements.forEach(el => el.innerHTML = siteConfig.address);
    }
}

// Fonction pour afficher la modal d'article
async function showArticleModal(articleId, isFeatured = false) {
    try {
        // Charger l'article complet via l'API
        const response = await apiClient.getArticle(articleId);
        
        if (!response.success || !response.article) {
            showNotification('Article non trouvé', 'error');
            return;
        }
        
        const article = response.article;
        
        // Créer la modal si elle n'existe pas
        let modal = document.getElementById('articleModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'articleModal';
            modal.className = 'modal-article';
            document.body.appendChild(modal);
        }
        
        modal.innerHTML = `
            <div class="modal-article-content">
                <div class="modal-article-header" style="background-image: url('${article.image}')">
                    <button class="modal-close-article" onclick="closeArticleModal()">&times;</button>
                    <div class="modal-article-info">
                        <div class="article-date">${article.date}</div>
                        <h2>${article.title}</h2>
                        <div class="article-author">Par ${article.author || 'SABC Association'}</div>
                        <div class="article-views">${article.view_count || 0} lecture${(article.view_count || 0) > 1 ? 's' : ''}</div>
                    </div>
                </div>
                <div class="modal-article-body">
                    ${article.content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('')}
                </div>
            </div>
        `;
        
        modal.style.display = 'block';
        
        // Fermer en cliquant à l'extérieur
        modal.onclick = (e) => {
            if (e.target === modal) closeArticleModal();
        };
        
        // Empêcher le scroll de la page
        document.body.style.overflow = 'hidden';
        
    } catch (error) {
        console.error('Erreur chargement article:', error);
        showNotification('Erreur lors du chargement de l\'article', 'error');
    }
}

function closeArticleModal() {
    const modal = document.getElementById('articleModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

// Fonctions pour gérer le popup de contact
function showContactModal(name, role, email) {
    event.preventDefault(); // Empêcher le comportement par défaut du lien
    
    const modal = document.getElementById('contactModal');
    if (!modal) return;
    
    // Remplir les informations
    document.getElementById('modalMemberName').textContent = name;
    document.getElementById('modalMemberRole').textContent = role;
    
    const emailLink = document.getElementById('modalMemberEmail');
    emailLink.textContent = email;
    emailLink.href = `mailto:${email}`;
    
    // Afficher la modal
    modal.classList.add('show');
    
    // Empêcher le scroll de la page
    document.body.style.overflow = 'hidden';
    
    // Fermer en cliquant à l'extérieur
    modal.onclick = (e) => {
        if (e.target === modal) {
            closeContactModal();
        }
    };
    
    // Fermer avec la touche Escape
    document.addEventListener('keydown', function escapeHandler(e) {
        if (e.key === 'Escape') {
            closeContactModal();
            document.removeEventListener('keydown', escapeHandler);
        }
    });
}

function closeContactModal() {
    const modal = document.getElementById('contactModal');
    if (modal) {
        modal.classList.remove('show');
    }
    document.body.style.overflow = 'auto';
}

// Système de notifications amélioré
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <div class="notification-icon">
                ${type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️'}
            </div>
            <span class="notification-message">${message}</span>
            <button class="notification-close">&times;</button>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    // Animation d'entrée
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);
    
    // Fermeture automatique
    const autoCloseTimer = setTimeout(() => {
        closeNotification(notification);
    }, type === 'error' ? 7000 : 5000);
    
    // Fermeture manuelle
    notification.querySelector('.notification-close').addEventListener('click', () => {
        clearTimeout(autoCloseTimer);
        closeNotification(notification);
    });
    
    function closeNotification(notif) {
        notif.classList.remove('show');
        setTimeout(() => {
            if (notif.parentNode) {
                notif.remove();
            }
        }, 300);
    }
}

// Fonction utilitaire de throttling
function throttle(func, limit) {
    let inThrottle;
    return function() {
        const args = arguments;
        const context = this;
        if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    }
}

// Gestion des erreurs globales
window.addEventListener('error', function(e) {
    console.error('Erreur JavaScript:', e.error);
    // Ne pas afficher de notification pour éviter le spam
});

window.addEventListener('unhandledrejection', function(e) {
    console.error('Promise rejetée:', e.reason);
    e.preventDefault();
});

// Ajout des styles pour les nouvelles fonctionnalités
const additionalStyles = document.createElement('style');
additionalStyles.textContent = `
    .modal-article {
        display: none;
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        z-index: 1000;
        overflow-y: auto;
    }
    
    .modal-article-content {
        background: white;
        margin: 2rem auto;
        padding: 0;
        border-radius: 12px;
        max-width: 800px;
        width: 90%;
        max-height: 90vh;
        overflow: hidden;
    }
    
    .modal-article-header {
        position: relative;
        height: 300px;
        background-size: cover;
        background-position: center;
        display: flex;
        align-items: end;
    }
    
    .modal-article-header::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: linear-gradient(to bottom, transparent, rgba(0,0,0,0.7));
    }
    
    .modal-article-info {
        position: relative;
        z-index: 1;
        color: white;
        padding: 2rem;
    }
    
    .modal-close-article {
        position: absolute;
        top: 1rem;
        right: 1rem;
        background: rgba(255, 255, 255, 0.9);
        border: none;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        cursor: pointer;
        font-size: 1.5rem;
        z-index: 2;
        transition: background 0.3s ease;
    }
    
    .modal-close-article:hover {
        background: white;
    }
    
    .modal-article-body {
        padding: 2rem;
        max-height: calc(90vh - 300px);
        overflow-y: auto;
        line-height: 1.8;
    }
    
    .article-views {
        font-size: 0.9rem;
        opacity: 0.8;
        margin-top: 0.5rem;
    }
    
    .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        max-width: 400px;
        background: white;
        border-radius: 12px;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
        transform: translateX(420px);
        transition: transform 0.3s ease;
        z-index: 2000;
        overflow: hidden;
    }
    
    .notification.show {
        transform: translateX(0);
    }
    
    .notification-content {
        display: flex;
        align-items: center;
        padding: 1.5rem;
        gap: 1rem;
    }
    
    .notification-icon {
        font-size: 1.5rem;
        flex-shrink: 0;
    }
    
    .notification-message {
        flex: 1;
        line-height: 1.4;
    }
    
    .notification.success {
        border-left: 4px solid #4CAF50;
    }
    
    .notification.error {
        border-left: 4px solid #f44336;
    }
    
    .notification.warning {
        border-left: 4px solid #ff9800;
    }
    
    .notification.info {
        border-left: 4px solid #2196F3;
    }
    
    .notification-close {
        background: none;
        border: none;
        font-size: 1.5rem;
        cursor: pointer;
        color: #999;
        transition: color 0.3s ease;
        padding: 0;
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
    }
    
    .notification-close:hover {
        color: #333;
    }
    
    .animate-in {
        animation: fadeInUp 0.6s ease forwards;
    }
    
    @keyframes fadeInUp {
        from {
            opacity: 0;
            transform: translateY(30px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
    
    /* Amélioration des labels flottants */
    .form-group {
        position: relative;
        margin-bottom: 1.5rem;
    }
    
    .form-group label {
        position: absolute;
        top: 1rem;
        left: 1rem;
        color: #999;
        transition: all 0.3s ease;
        pointer-events: none;
        background: white;
        padding: 0 0.5rem;
        border-radius: 4px;
    }
    
    .form-group input:focus + label,
    .form-group textarea:focus + label,
    .form-group input:not(:placeholder-shown) + label,
    .form-group textarea:not(:placeholder-shown) + label {
        transform: translateY(-12px) scale(0.75);
        color: #00386e;
    }
`;
document.head.appendChild(additionalStyles);