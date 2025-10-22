const express = require('express');
const { query, isPostgreSQL } = require('../config/database');

const router = express.Router();

// GET /api/config - Get public site configuration
router.get('/', async (req, res) => {
    try {
        const queryText = 'SELECT key, value FROM site_config ORDER BY key';
        const result = await query(queryText);
        const configs = result.rows;
        
        // Convert to key-value object
        const configObject = {};
        configs.forEach(config => {
            configObject[config.key] = config.value;
        });
        
        // Structure for frontend compatibility
        const formattedConfig = {
            admin: {
                email: configObject.contact_email || 'contact@sabc-paris1.fr'
            },
            site: {
                name: configObject.site_name || 'SABC Association',
                description: configObject.site_description || 'Association étudiante',
                university: configObject.university || 'Université Paris 1 Panthéon-Sorbonne',
                address: configObject.contact_address || '12 Place du Panthéon, 75005 Paris, France',
                phone: configObject.contact_phone || '+33 1 44 07 80 00',
                email: configObject.contact_email || 'contact@sabc-paris1.fr'
            }
        };
        
        res.json({
            success: true,
            config: formattedConfig
        });
    } catch (error) {
        console.error('Erreur récupération config publique:', error);
        res.status(500).json({
            success: false,
            error: 'Erreur lors de la récupération de la configuration'
        });
    }
});

// GET /api/config/:key - Get specific configuration value
router.get('/:key', async (req, res) => {
    try {
        const queryText = isPostgreSQL() 
            ? 'SELECT value FROM site_config WHERE key = $1'
            : 'SELECT value FROM site_config WHERE key = ?';
        
        const result = await query(queryText, [req.params.key]);
        const config = result.rows[0] || null;
        
        if (!config) {
            return res.status(404).json({
                success: false,
                error: 'Configuration non trouvée'
            });
        }
        
        res.json({
            success: true,
            key: req.params.key,
            value: config.value
        });
    } catch (error) {
        console.error('Erreur récupération config:', error);
        res.status(500).json({
            success: false,
            error: 'Erreur lors de la récupération de la configuration'
        });
    }
});

module.exports = router;