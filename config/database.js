const { Pool } = require('pg');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
require('dotenv').config();

// Configuration PostgreSQL
const pgConfig = {
    connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
};

// Configuration SQLite (fallback)
const DB_PATH = path.join(__dirname, '../database/sabc.db');

class DatabaseManager {
    constructor() {
        this.pgPool = null;
        this.sqliteDb = null;
        this.isPostgres = process.env.DATABASE_URL || process.env.POSTGRES_URL;
        this.connected = false;
    }

    async init() {
        try {
            if (this.isPostgres) {
                console.log('🐘 Initialisation PostgreSQL...');
                await this.initPostgreSQL();
            } else {
                console.log('📦 Initialisation SQLite (développement)...');
                await this.initSQLite();
            }
            this.connected = true;
            console.log('✅ Base de données initialisée');
        } catch (error) {
            console.error('❌ Erreur initialisation base de données:', error);
            throw error;
        }
    }

    async initPostgreSQL() {
        this.pgPool = new Pool(pgConfig);
        
        // Test connexion
        const client = await this.pgPool.connect();
        await client.query('SELECT NOW()');
        client.release();
        
        console.log('✅ Connexion PostgreSQL établie');
    }

    async initSQLite() {
        return new Promise((resolve, reject) => {
            this.sqliteDb = new sqlite3.Database(DB_PATH, (err) => {
                if (err) {
                    reject(err);
                } else {
                    this.sqliteDb.run('PRAGMA foreign_keys = ON');
                    console.log('✅ Connexion SQLite établie');
                    resolve();
                }
            });
        });
    }

    getClient() {
        if (this.isPostgres) {
            return this.pgPool;
        }
        return this.sqliteDb;
    }

    async query(text, params = []) {
        if (this.isPostgres) {
            return await this.pgPool.query(text, params);
        } else {
            return new Promise((resolve, reject) => {
                this.sqliteDb.all(text, params, (err, rows) => {
                    if (err) {
                        reject(err);
                    } else {
                        resolve({ rows });
                    }
                });
            });
        }
    }

    async queryOne(text, params = []) {
        if (this.isPostgres) {
            const result = await this.pgPool.query(text, params);
            return result.rows[0] || null;
        } else {
            return new Promise((resolve, reject) => {
                this.sqliteDb.get(text, params, (err, row) => {
                    if (err) {
                        reject(err);
                    } else {
                        resolve(row || null);
                    }
                });
            });
        }
    }

    async execute(text, params = []) {
        if (this.isPostgres) {
            return await this.pgPool.query(text, params);
        } else {
            return new Promise((resolve, reject) => {
                this.sqliteDb.run(text, params, function(err) {
                    if (err) {
                        reject(err);
                    } else {
                        resolve({ 
                            insertId: this.lastID, 
                            changes: this.changes,
                            rows: []
                        });
                    }
                });
            });
        }
    }

    isUsingPostgreSQL() {
        return !!this.isPostgres;
    }

    async close() {
        if (this.isPostgres && this.pgPool) {
            await this.pgPool.end();
        }
        if (this.sqliteDb) {
            this.sqliteDb.close();
        }
        this.connected = false;
    }
}

// Instance singleton
const dbManager = new DatabaseManager();

module.exports = {
    dbManager,
    getDB: () => dbManager.getClient(),
    query: (text, params) => dbManager.query(text, params),
    queryOne: (text, params) => dbManager.queryOne(text, params),
    execute: (text, params) => dbManager.execute(text, params),
    initDatabase: () => dbManager.init(),
    isPostgreSQL: () => dbManager.isUsingPostgreSQL()
};