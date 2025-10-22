const { query, queryOne, execute, isPostgreSQL } = require('../config/database');
const sanitizeHtml = require('sanitize-html');

class TeamMember {
    constructor(data) {
        this.id = data.id;
        this.name = data.name;
        this.role = data.role;
        this.bio = data.bio;
        this.image_url = data.image_url;
        this.email = data.email;
        this.linkedin = data.linkedin;
        this.order_index = data.order_index || 0;
        this.active = Boolean(data.active !== 0);
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    static sanitizeInput(data) {
        return {
            name: sanitizeHtml(data.name, { allowedTags: [] }),
            role: sanitizeHtml(data.role, { allowedTags: [] }),
            bio: sanitizeHtml(data.bio, { 
                allowedTags: ['p', 'br', 'strong', 'em'],
                allowedAttributes: {}
            }),
            email: data.email,
            linkedin: data.linkedin,
            image_url: data.image_url,
            order_index: parseInt(data.order_index) || 0,
            active: Boolean(data.active !== false && data.active !== 0)
        };
    }

    static async findAll(options = {}) {
        try {
            let queryText = 'SELECT * FROM team_members';
            const params = [];
            let paramIndex = 1;

            if (options.active !== undefined) {
                if (isPostgreSQL()) {
                    queryText += ` WHERE active = $${paramIndex++}`;
                    params.push(options.active);
                } else {
                    queryText += ' WHERE active = ?';
                    params.push(options.active ? 1 : 0);
                }
            }

            queryText += ' ORDER BY order_index ASC, name ASC';

            const result = await query(queryText, params);
            return result.rows.map(row => new TeamMember(row));
        } catch (error) {
            throw error;
        }
    }

    static async findById(id) {
        try {
            const queryText = isPostgreSQL()
                ? 'SELECT * FROM team_members WHERE id = $1'
                : 'SELECT * FROM team_members WHERE id = ?';
            
            const row = await queryOne(queryText, [id]);
            return row ? new TeamMember(row) : null;
        } catch (error) {
            throw error;
        }
    }

    static async create(data) {
        try {
            const sanitized = TeamMember.sanitizeInput(data);
            
            if (isPostgreSQL()) {
                const queryText = `
                    INSERT INTO team_members (name, role, bio, image_url, email, linkedin, order_index, active)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                    RETURNING *
                `;
                const params = [
                    sanitized.name,
                    sanitized.role,
                    sanitized.bio,
                    sanitized.image_url,
                    sanitized.email,
                    sanitized.linkedin,
                    sanitized.order_index,
                    sanitized.active
                ];
                
                const result = await query(queryText, params);
                return new TeamMember(result.rows[0]);
            } else {
                const queryText = `
                    INSERT INTO team_members (name, role, bio, image_url, email, linkedin, order_index, active)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                `;
                const params = [
                    sanitized.name,
                    sanitized.role,
                    sanitized.bio,
                    sanitized.image_url,
                    sanitized.email,
                    sanitized.linkedin,
                    sanitized.order_index,
                    sanitized.active ? 1 : 0
                ];
                
                const result = await execute(queryText, params);
                return await TeamMember.findById(result.insertId);
            }
        } catch (error) {
            throw error;
        }
    }

    static async update(id, data) {
        try {
            const sanitized = TeamMember.sanitizeInput(data);
            
            if (isPostgreSQL()) {
                const queryText = `
                    UPDATE team_members 
                    SET name = $1, role = $2, bio = $3, image_url = $4, 
                        email = $5, linkedin = $6, order_index = $7, active = $8
                    WHERE id = $9
                    RETURNING *
                `;
                const params = [
                    sanitized.name,
                    sanitized.role,
                    sanitized.bio,
                    sanitized.image_url,
                    sanitized.email,
                    sanitized.linkedin,
                    sanitized.order_index,
                    sanitized.active,
                    id
                ];
                
                const result = await query(queryText, params);
                return result.rows[0] ? new TeamMember(result.rows[0]) : null;
            } else {
                const queryText = `
                    UPDATE team_members 
                    SET name = ?, role = ?, bio = ?, image_url = ?, 
                        email = ?, linkedin = ?, order_index = ?, active = ?, 
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                `;
                const params = [
                    sanitized.name,
                    sanitized.role,
                    sanitized.bio,
                    sanitized.image_url,
                    sanitized.email,
                    sanitized.linkedin,
                    sanitized.order_index,
                    sanitized.active ? 1 : 0,
                    id
                ];
                
                await execute(queryText, params);
                return await TeamMember.findById(id);
            }
        } catch (error) {
            throw error;
        }
    }

    static async delete(id) {
        try {
            const queryText = isPostgreSQL()
                ? 'DELETE FROM team_members WHERE id = $1'
                : 'DELETE FROM team_members WHERE id = ?';
            
            await execute(queryText, [id]);
            return true;
        } catch (error) {
            throw error;
        }
    }

    static async updateOrder(memberUpdates) {
        try {
            for (const update of memberUpdates) {
                const queryText = isPostgreSQL()
                    ? 'UPDATE team_members SET order_index = $1 WHERE id = $2'
                    : 'UPDATE team_members SET order_index = ? WHERE id = ?';
                
                const params = [update.order_index, update.id];
                await execute(queryText, params);
            }
            return true;
        } catch (error) {
            throw error;
        }
    }

    static async reorderMembers(memberIds) {
        try {
            for (let i = 0; i < memberIds.length; i++) {
                const queryText = isPostgreSQL()
                    ? 'UPDATE team_members SET order_index = $1 WHERE id = $2'
                    : 'UPDATE team_members SET order_index = ? WHERE id = ?';
                
                await execute(queryText, [i, memberIds[i]]);
            }
            return true;
        } catch (error) {
            throw error;
        }
    }

    static async getAvailableRoles() {
        try {
            const queryText = 'SELECT DISTINCT role FROM team_members WHERE active = ? ORDER BY role';
            const params = isPostgreSQL() ? [true] : [1];
            const result = await query(queryText, params);
            return result.rows.map(row => row.role);
        } catch (error) {
            throw error;
        }
    }

    static async getByRole(role) {
        try {
            const queryText = isPostgreSQL() 
                ? 'SELECT * FROM team_members WHERE role = $1 AND active = true ORDER BY order_index ASC'
                : 'SELECT * FROM team_members WHERE role = ? AND active = 1 ORDER BY order_index ASC';
            
            const result = await query(queryText, [role]);
            return result.rows.map(row => new TeamMember(row));
        } catch (error) {
            throw error;
        }
    }

    toJSON() {
        return {
            id: this.id,
            name: this.name,
            role: this.role,
            bio: this.bio,
            image_url: this.image_url,
            email: this.email,
            linkedin: this.linkedin,
            order_index: this.order_index,
            active: this.active,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = TeamMember;