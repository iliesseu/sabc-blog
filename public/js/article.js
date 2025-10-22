// Gestion de l'affichage des articles détaillés
document.addEventListener('DOMContentLoaded', async () => {
    // Récupérer l'ID de l'article depuis l'URL
    const urlParams = new URLSearchParams(window.location.search);
    const articleId = urlParams.get('id');
    
    if (!articleId) {
        // Si pas d'ID, rediriger vers la page d'accueil
        window.location.href = '/';
        return;
    }
    
    try {
        // Charger l'article depuis l'API
        const response = await fetch(`/api/articles/${articleId}`);
        
        if (!response.ok) {
            throw new Error('Article non trouvé');
        }
        
        const data = await response.json();
        const article = data.article || data;
        
        // Mettre à jour le contenu de la page
        displayArticle(article);
        
        // Charger les articles similaires
        loadRelatedArticles(articleId);
        
    } catch (error) {
        console.error('Erreur lors du chargement de l\'article:', error);
        // Afficher un message d'erreur
        document.getElementById('articleContent').innerHTML = `
            <div style="text-align: center; padding: 3rem;">
                <h2 style="color: var(--primary-blue);">Article non trouvé</h2>
                <p style="color: var(--text-secondary); margin: 1rem 0;">L'article que vous recherchez n'existe pas ou a été supprimé.</p>
                <a href="/" class="btn btn-primary" style="margin-top: 2rem;">Retour à l'accueil</a>
            </div>
        `;
    }
});

function displayArticle(article) {
    // Mettre à jour le titre de la page
    document.title = `${article.title} - SABC Association`;
    
    // Mettre à jour les métadonnées
    document.getElementById('articleDate').textContent = formatDate(article.created_at || article.date);
    document.getElementById('articleAuthor').textContent = article.author || 'SABC Association';
    document.getElementById('articleCategory').textContent = article.category || 'Actualités';
    
    // Mettre à jour le titre et la description
    document.getElementById('articleTitle').textContent = article.title;
    document.getElementById('articleExcerpt').textContent = article.excerpt || article.content.substring(0, 200) + '...';
    
    // Mettre à jour l'image
    const articleImage = document.getElementById('articleImage');
    const imageUrl = article.image_url || article.image || 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5MDAiIGhlaWdodD0iNTAwIj48cmVjdCB3aWR0aD0iOTAwIiBoZWlnaHQ9IjUwMCIgZmlsbD0iIzAwMzg2ZSIvPjx0ZXh0IHg9IjQ1MCIgeT0iMjYwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjI4Ij5TQUJDIEFzc29jaWF0aW9uPC90ZXh0Pjwvc3ZnPg==';
    
    articleImage.src = imageUrl;
    articleImage.alt = article.title;
    articleImage.style.display = 'block';
    
    // Ajouter gestion d'erreur pour fallback
    articleImage.onerror = function() {
        this.src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5MDAiIGhlaWdodD0iNTAwIj48cmVjdCB3aWR0aD0iOTAwIiBoZWlnaHQ9IjUwMCIgZmlsbD0iIzAwMzg2ZSIvPjx0ZXh0IHg9IjQ1MCIgeT0iMjYwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjI4Ij5TQUJDIEFzc29jaWF0aW9uPC90ZXh0Pjwvc3ZnPg==';
        this.onerror = null; // Éviter la boucle infinie
    };
    
    // Mettre à jour le contenu principal
    const contentDiv = document.getElementById('articleContent');
    
    // Si le contenu est en HTML, l'afficher directement
    if (article.content.includes('<p>') || article.content.includes('<h')) {
        contentDiv.innerHTML = article.content;
    } else {
        // Sinon, formater le texte en paragraphes
        const paragraphs = article.content.split('\n\n').filter(p => p.trim());
        contentDiv.innerHTML = paragraphs.map(p => `<p>${p.trim()}</p>`).join('');
    }
    
    // Ajouter du contenu enrichi si disponible
    if (article.full_content) {
        contentDiv.innerHTML = article.full_content;
    }
    
    // Mettre à jour les boutons de partage
    updateShareButtons(article);
}

function formatDate(dateString) {
    if (!dateString) return 'Date inconnue';
    
    const date = new Date(dateString);
    const options = { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    };
    
    return date.toLocaleDateString('fr-FR', options);
}

function updateShareButtons(article) {
    const shareButtons = document.querySelectorAll('.share-button');
    const articleUrl = window.location.href;
    const articleTitle = encodeURIComponent(article.title);
    
    shareButtons[0].href = `https://www.facebook.com/sharer/sharer.php?u=${articleUrl}`;
    shareButtons[1].href = `https://twitter.com/intent/tweet?url=${articleUrl}&text=${articleTitle}`;
    shareButtons[2].href = `https://www.linkedin.com/sharing/share-offsite/?url=${articleUrl}`;
    
    // Ouvrir dans une nouvelle fenêtre
    shareButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            window.open(button.href, '_blank', 'width=600,height=400');
        });
    });
}

async function loadRelatedArticles(currentArticleId) {
    try {
        // Charger tous les articles
        const response = await fetch('/api/articles?status=published');
        const data = await response.json();
        const articles = data.articles || [];
        
        // Filtrer l'article actuel et prendre les 3 derniers
        const relatedArticles = articles
            .filter(article => article.id !== parseInt(currentArticleId))
            .slice(0, 3);
        
        const relatedGrid = document.getElementById('relatedArticles');
        
        if (relatedArticles.length === 0) {
            relatedGrid.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">Aucun article similaire pour le moment.</p>';
            return;
        }
        
        relatedGrid.innerHTML = relatedArticles.map(article => `
            <article class="news-card modern">
                <div class="card-image">
                    <img src="${article.image_url || article.image || 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iMjUwIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjI1MCIgZmlsbD0iI2VkOWIyNyIvPjx0ZXh0IHg9IjIwMCIgeT0iMTMwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjIwIj5TQUJDIEFzc29jaWF0aW9uPC90ZXh0Pjwvc3ZnPg=='}" alt="${article.title}"
                         onerror="this.src='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iMjUwIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjI1MCIgZmlsbD0iI2VkOWIyNyIvPjx0ZXh0IHg9IjIwMCIgeT0iMTMwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSJ3aGl0ZSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjIwIj5TQUJDIEFzc29jaWF0aW9uPC90ZXh0Pjwvc3ZnPg=='; this.onerror=null;">
                </div>
                <div class="card-content">
                    <span class="card-date">${formatDate(article.created_at || article.date)}</span>
                    <h3>${article.title}</h3>
                    <p>${article.excerpt || article.content.substring(0, 100)}...</p>
                    <a href="/article.html?id=${article.id}" class="card-link">Lire la suite →</a>
                </div>
            </article>
        `).join('');
        
    } catch (error) {
        console.error('Erreur lors du chargement des articles similaires:', error);
    }
}

// Gestion du menu mobile
const menuToggle = document.querySelector('.menu-toggle');
const mainNav = document.querySelector('.main-nav');

if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
        mainNav.classList.toggle('active');
        menuToggle.classList.toggle('active');
    });
    
    // Fermer le menu lors du clic sur un lien
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            mainNav.classList.remove('active');
            menuToggle.classList.remove('active');
        });
    });
}