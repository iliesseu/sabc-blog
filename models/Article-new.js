const { query, queryOne, execute, isPostgreSQL } = require('../config/database');
const sanitizeHtml = require('sanitize-html');

class Article {
    constructor(data) {
        this.id = data.id;
        this.title = data.title;
        this.excerpt = data.excerpt;
        this.content = data.content;
        this.image_url = data.image_url;
        this.author = data.author;
        this.published = Boolean(data.published);
        this.featured = Boolean(data.featured);
        this.view_count = data.view_count || 0;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    static sanitizeInput(data) {
        return {
            title: sanitizeHtml(data.title, { allowedTags: [] }),
            excerpt: sanitizeHtml(data.excerpt, { allowedTags: [] }),
            content: sanitizeHtml(data.content, {
                allowedTags: ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'],
                allowedAttributes: {}
            }),
            author: sanitizeHtml(data.author, { allowedTags: [] }),
            image_url: data.image_url,
            published: Boolean(data.published),
            featured: Boolean(data.featured)
        };
    }

    static async findAll(options = {}) {
        try {
            let queryText = 'SELECT * FROM articles';
            const params = [];
            const conditions = [];
            let paramIndex = 1;

            if (options.published !== undefined) {
                if (isPostgreSQL()) {
                    conditions.push(`published = $${paramIndex++}`);
                    params.push(options.published);
                } else {
                    conditions.push('published = ?');
                    params.push(options.published ? 1 : 0);
                }
            }

            if (options.featured !== undefined) {
                if (isPostgreSQL()) {
                    conditions.push(`featured = $${paramIndex++}`);
                    params.push(options.featured);
                } else {
                    conditions.push('featured = ?');
                    params.push(options.featured ? 1 : 0);
                }
            }

            if (conditions.length > 0) {
                queryText += ' WHERE ' + conditions.join(' AND ');
            }

            queryText += ' ORDER BY ';
            if (options.featured) {
                queryText += 'featured DESC, ';
            }
            queryText += 'created_at DESC';

            if (options.limit) {
                if (isPostgreSQL()) {
                    queryText += ` LIMIT $${paramIndex++}`;
                    params.push(options.limit);
                } else {
                    queryText += ' LIMIT ?';
                    params.push(options.limit);
                }
            }

            const result = await query(queryText, params);
            return result.rows.map(row => new Article(row));
        } catch (error) {
            throw error;
        }
    }

    static async findById(id) {
        try {
            const queryText = isPostgreSQL() 
                ? 'SELECT * FROM articles WHERE id = $1'
                : 'SELECT * FROM articles WHERE id = ?';
            
            const row = await queryOne(queryText, [id]);
            return row ? new Article(row) : null;
        } catch (error) {
            throw error;
        }
    }

    static async getFeatured() {
        try {
            const queryText = isPostgreSQL()
                ? 'SELECT * FROM articles WHERE published = true AND featured = true ORDER BY created_at DESC LIMIT 1'
                : 'SELECT * FROM articles WHERE published = 1 AND featured = 1 ORDER BY created_at DESC LIMIT 1';
            
            const row = await queryOne(queryText);
            return row ? new Article(row) : null;
        } catch (error) {
            throw error;
        }
    }

    static async create(data) {
        try {
            const sanitized = Article.sanitizeInput(data);
            
            if (isPostgreSQL()) {
                const queryText = `
                    INSERT INTO articles (title, excerpt, content, image_url, author, published, featured)
                    VALUES ($1, $2, $3, $4, $5, $6, $7)
                    RETURNING *
                `;
                const params = [
                    sanitized.title,
                    sanitized.excerpt,
                    sanitized.content,
                    sanitized.image_url,
                    sanitized.author,
                    sanitized.published,
                    sanitized.featured
                ];
                
                const result = await query(queryText, params);
                return new Article(result.rows[0]);
            } else {
                const queryText = `
                    INSERT INTO articles (title, excerpt, content, image_url, author, published, featured)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `;
                const params = [
                    sanitized.title,
                    sanitized.excerpt,
                    sanitized.content,
                    sanitized.image_url,
                    sanitized.author,
                    sanitized.published ? 1 : 0,
                    sanitized.featured ? 1 : 0
                ];
                
                const result = await execute(queryText, params);
                return await Article.findById(result.insertId);
            }
        } catch (error) {
            throw error;
        }
    }

    static async update(id, data) {
        try {
            const sanitized = Article.sanitizeInput(data);
            
            if (isPostgreSQL()) {
                const queryText = `
                    UPDATE articles 
                    SET title = $1, excerpt = $2, content = $3, image_url = $4, 
                        author = $5, published = $6, featured = $7
                    WHERE id = $8
                    RETURNING *
                `;
                const params = [
                    sanitized.title,
                    sanitized.excerpt,
                    sanitized.content,
                    sanitized.image_url,
                    sanitized.author,
                    sanitized.published,
                    sanitized.featured,
                    id
                ];
                
                const result = await query(queryText, params);
                return result.rows[0] ? new Article(result.rows[0]) : null;
            } else {
                const queryText = `
                    UPDATE articles 
                    SET title = ?, excerpt = ?, content = ?, image_url = ?, 
                        author = ?, published = ?, featured = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                `;
                const params = [
                    sanitized.title,
                    sanitized.excerpt,
                    sanitized.content,
                    sanitized.image_url,
                    sanitized.author,
                    sanitized.published ? 1 : 0,
                    sanitized.featured ? 1 : 0,
                    id
                ];
                
                await execute(queryText, params);
                return await Article.findById(id);
            }
        } catch (error) {
            throw error;
        }
    }

    static async delete(id) {
        try {
            const queryText = isPostgreSQL()
                ? 'DELETE FROM articles WHERE id = $1'
                : 'DELETE FROM articles WHERE id = ?';
            
            await execute(queryText, [id]);
            return true;
        } catch (error) {
            throw error;
        }
    }

    static async incrementViewCount(id) {
        try {
            const queryText = isPostgreSQL()
                ? 'UPDATE articles SET view_count = view_count + 1 WHERE id = $1'
                : 'UPDATE articles SET view_count = view_count + 1 WHERE id = ?';
            
            await execute(queryText, [id]);
            return true;
        } catch (error) {
            throw error;
        }
    }

    static async setFeatured(id, featured = true) {
        try {
            // Si on met un article à la une, retirer les autres
            if (featured) {
                const clearFeaturedQuery = isPostgreSQL()
                    ? 'UPDATE articles SET featured = false WHERE featured = true'
                    : 'UPDATE articles SET featured = 0 WHERE featured = 1';
                await execute(clearFeaturedQuery);
            }

            const queryText = isPostgreSQL()
                ? 'UPDATE articles SET featured = $1 WHERE id = $2 RETURNING *'
                : 'UPDATE articles SET featured = ? WHERE id = ?';
            
            const params = isPostgreSQL() ? [featured, id] : [featured ? 1 : 0, id];
            
            if (isPostgreSQL()) {
                const result = await query(queryText, params);
                return result.rows[0] ? new Article(result.rows[0]) : null;
            } else {
                await execute(queryText, params);
                return await Article.findById(id);
            }
        } catch (error) {
            throw error;
        }
    }

    toJSON() {
        return {
            id: this.id,
            title: this.title,
            excerpt: this.excerpt,
            content: this.content,
            image_url: this.image_url,
            author: this.author,
            published: this.published,
            featured: this.featured,
            view_count: this.view_count,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = Article;