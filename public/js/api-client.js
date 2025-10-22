/**
 * Client API pour le site SABC
 * Gère toutes les communications avec l'API backend
 */
class APIClient {
    constructor() {
        this.baseURL = '';
        this.defaultHeaders = {
            'Content-Type': 'application/json',
        };
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseURL}/api${endpoint}`;
        const config = {
            headers: this.defaultHeaders,
            credentials: 'same-origin', // Important pour les cookies de session
            ...options,
        };

        try {
            const response = await fetch(url, config);
            
            // Vérifier si la réponse est du JSON valide
            const contentType = response.headers.get("content-type");
            if (!contentType || !contentType.includes("application/json")) {
                // Si ce n'est pas du JSON, c'est probablement une redirection HTML
                if (response.url && response.url.includes('/login')) {
                    window.location.href = '/admin/login';
                    throw new Error('Session expirée - Redirection vers login');
                }
                throw new Error('Réponse invalide du serveur');
            }
            
            const data = await response.json();

            if (!response.ok) {
                // Si erreur 401 ou 403, rediriger vers login
                if (response.status === 401 || response.status === 403) {
                    window.location.href = '/admin/login';
                    throw new Error('Non autorisé');
                }
                throw new Error(data.error || `HTTP error! status: ${response.status}`);
            }

            return data;
        } catch (error) {
            console.error('API Error:', error);
            // Si c'est une erreur réseau, ne pas essayer de parser JSON
            if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
                throw new Error('Erreur de connexion au serveur');
            }
            throw error;
        }
    }

    // Articles API
    async getArticles(publishedOnly = true) {
        // Si publishedOnly est false, on veut TOUS les articles (publiés et brouillons)
        // Si publishedOnly est true, on veut seulement les articles publiés
        const queryParam = publishedOnly ? 'published=true' : 'all=true';
        return this.request(`/articles?${queryParam}`);
    }

    async getFeaturedArticle() {
        return this.request('/articles/featured');
    }

    async getArticle(id) {
        return this.request(`/articles/${id}`);
    }

    async createArticle(articleData) {
        return this.request('/articles', {
            method: 'POST',
            body: JSON.stringify(articleData),
        });
    }

    async updateArticle(id, articleData) {
        return this.request(`/articles/${id}`, {
            method: 'PUT',
            body: JSON.stringify(articleData),
        });
    }

    async deleteArticle(id) {
        return this.request(`/articles/${id}`, {
            method: 'DELETE',
        });
    }

    async setArticleFeatured(id, featured = true) {
        return this.request(`/articles/${id}/featured`, {
            method: 'PATCH',
            body: JSON.stringify({ featured }),
        });
    }

    async uploadArticleImage(file) {
        const formData = new FormData();
        formData.append('image', file);

        return fetch(`${this.baseURL}/api/articles/upload-image`, {
            method: 'POST',
            body: formData,
        }).then(response => response.json());
    }

    // Members API
    async getMembers() {
        return this.request('/members');
    }

    async getMember(id) {
        return this.request(`/members/${id}`);
    }

    async getMembersByRole(role) {
        return this.request(`/members/by-role/${role}`);
    }

    async getRoles() {
        return this.request('/members/roles');
    }

    async createMember(memberData) {
        return this.request('/members', {
            method: 'POST',
            body: JSON.stringify(memberData),
        });
    }

    async updateMember(id, memberData) {
        return this.request(`/members/${id}`, {
            method: 'PUT',
            body: JSON.stringify(memberData),
        });
    }

    async deleteMember(id) {
        return this.request(`/members/${id}`, {
            method: 'DELETE',
        });
    }

    async reorderMembers(memberIds) {
        return this.request('/members/reorder', {
            method: 'PATCH',
            body: JSON.stringify({ memberIds }),
        });
    }

    async uploadMemberImage(file) {
        const formData = new FormData();
        formData.append('image', file);

        return fetch(`${this.baseURL}/api/members/upload-image`, {
            method: 'POST',
            body: formData,
        }).then(response => response.json());
    }

    // Configuration API
    async getConfig() {
        return this.request('/config');
    }

    // Admin API
    async login(username, password) {
        return fetch(`${this.baseURL}/admin/login`, {
            method: 'POST',
            headers: this.defaultHeaders,
            body: JSON.stringify({ username, password }),
        }).then(response => response.json());
    }

    async logout() {
        return fetch(`${this.baseURL}/admin/logout`, {
            method: 'POST',
            headers: this.defaultHeaders,
        }).then(response => response.json());
    }

    async getCurrentUser() {
        // Route admin directe, pas via /api/
        const response = await fetch('/admin/user');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
    }

    async changePassword(oldPassword, newPassword) {
        return fetch(`${this.baseURL}/admin/change-password`, {
            method: 'POST',
            headers: this.defaultHeaders,
            body: JSON.stringify({ oldPassword, newPassword }),
        }).then(response => response.json());
    }

    async getStats() {
        return fetch(`${this.baseURL}/admin/stats`, {
            headers: this.defaultHeaders,
        }).then(response => response.json());
    }

    async getAnalytics() {
        return fetch(`${this.baseURL}/admin/analytics`, {
            headers: this.defaultHeaders,
        }).then(response => response.json());
    }

    async getAdminConfig() {
        return fetch(`${this.baseURL}/admin/config`, {
            headers: this.defaultHeaders,
        }).then(response => response.json());
    }

    async updateConfig(configs) {
        return fetch(`${this.baseURL}/admin/config`, {
            method: 'POST',
            headers: this.defaultHeaders,
            body: JSON.stringify({ configs }),
        }).then(response => response.json());
    }

    // Utility methods
    formatDate(dateString) {
        if (!dateString) return '';
        
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return dateString; // Return original if invalid
            
            const months = [
                'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
                'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
            ];
            
            const day = date.getDate();
            const month = months[date.getMonth()];
            const year = date.getFullYear();
            
            return `${day} ${month} ${year}`;
        } catch (error) {
            console.warn('Erreur formatage date:', error);
            return dateString;
        }
    }

    async handleFileUpload(file, type = 'article') {
        try {
            if (!file) return null;

            // Validate file
            if (!file.type.startsWith('image/')) {
                throw new Error('Seuls les fichiers image sont autorisés');
            }

            const maxSize = type === 'member' ? 5 * 1024 * 1024 : 10 * 1024 * 1024; // 5MB for members, 10MB for articles
            if (file.size > maxSize) {
                throw new Error(`Le fichier est trop volumineux (max ${maxSize / 1024 / 1024}MB)`);
            }

            // Upload based on type
            const response = type === 'member' 
                ? await this.uploadMemberImage(file)
                : await this.uploadArticleImage(file);

            if (!response.success) {
                throw new Error(response.error || 'Erreur lors de l\'upload');
            }

            return response.imageUrl;
        } catch (error) {
            console.error('Erreur upload:', error);
            throw error;
        }
    }
}

// Instance globale
const apiClient = new APIClient();