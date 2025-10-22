const express = require('express');
const { body, validationResult } = require('express-validator');
const TeamMember = require('../models/TeamMember');
const authMiddleware = require('../middleware/auth');
const { getUploadMiddleware, deleteImage, extractPublicId } = require('../config/cloudinary');

const router = express.Router();

// Configure upload middleware pour photos d'équipe (Cloudinary ou local)
const upload = getUploadMiddleware('team');

// Validation rules
const memberValidation = [
    body('name').notEmpty().withMessage('Le nom est requis').isLength({ max: 100 }).withMessage('Nom trop long'),
    body('role').notEmpty().withMessage('Le rôle est requis').isLength({ max: 100 }).withMessage('Rôle trop long'),
    body('bio').optional().isLength({ max: 1000 }).withMessage('Biographie trop longue'),
    body('email').optional({ checkFalsy: true }).isEmail().withMessage('Email invalide'),
    body('linkedin').optional({ checkFalsy: true }).custom((value) => {
        if (!value || value === '') return true;
        try {
            new URL(value);
            return true;
        } catch {
            return false;
        }
    }).withMessage('URL LinkedIn invalide'),
    body('order_index').optional().toInt().isInt({ min: 0 }).withMessage('L\'ordre doit être un entier positif'),
    body('active').optional().custom((value) => {
        return value === true || value === false || value === 'true' || value === 'false';
    }).withMessage('Le statut actif doit être un booléen')
];

// GET /api/members - Get all team members (public)
router.get('/', async (req, res) => {
    try {
        const options = {};
        
        // Only show active members for public requests
        if (!req.session || !req.session.authenticated) {
            options.active = true;
        }

        const members = await TeamMember.findAll(options);
        
        // Format for API response
        const formattedMembers = members.map(member => member.toJSON());
        
        res.json({
            success: true,
            members: formattedMembers
        });
    } catch (error) {
        console.error('Erreur récupération membres:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la récupération des membres' 
        });
    }
});

// GET /api/members/roles - Get available roles (public)
router.get('/roles', async (req, res) => {
    try {
        const roles = await TeamMember.getAvailableRoles();
        
        res.json({
            success: true,
            roles: roles
        });
    } catch (error) {
        console.error('Erreur récupération rôles:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la récupération des rôles' 
        });
    }
});

// GET /api/members/by-role/:role - Get members by role (public)
router.get('/by-role/:role', async (req, res) => {
    try {
        const members = await TeamMember.getByRole(req.params.role);
        
        // Format for API response
        const formattedMembers = members.map(member => member.toJSON());
        
        res.json({
            success: true,
            members: formattedMembers,
            role: req.params.role
        });
    } catch (error) {
        console.error('Erreur récupération membres par rôle:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la récupération des membres' 
        });
    }
});

// GET /api/members/:id - Get single member (public)
router.get('/:id', async (req, res) => {
    try {
        const member = await TeamMember.findById(req.params.id);
        
        if (!member) {
            return res.status(404).json({
                success: false,
                error: 'Membre non trouvé'
            });
        }

        // Only show active members for non-authenticated requests
        if (!member.active && (!req.session || !req.session.authenticated)) {
            return res.status(404).json({
                success: false,
                error: 'Membre non trouvé'
            });
        }
        
        res.json({
            success: true,
            member: member.toJSON()
        });
    } catch (error) {
        console.error('Erreur récupération membre:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la récupération du membre' 
        });
    }
});

// POST /api/members - Create new member (admin only)
router.post('/', authMiddleware.requireAuth, memberValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Données invalides',
                details: errors.array()
            });
        }

        const memberData = {
            name: req.body.name,
            role: req.body.role,
            bio: req.body.bio || '',
            email: req.body.email || '',
            linkedin: req.body.linkedin || '',
            image_url: req.body.image_url || null,
            order_index: parseInt(req.body.order_index) || 0,
            active: req.body.active === true || req.body.active === 'true' || req.body.active !== false
        };

        const newMember = await TeamMember.create(memberData);
        
        res.status(201).json({
            success: true,
            message: 'Membre créé avec succès',
            memberId: newMember.id,
            member: newMember.toJSON()
        });
    } catch (error) {
        console.error('Erreur création membre:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la création du membre' 
        });
    }
});

// PUT /api/members/:id - Update member (admin only)
router.put('/:id', authMiddleware.requireAuth, memberValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Données invalides',
                details: errors.array()
            });
        }

        const memberData = {
            name: req.body.name,
            role: req.body.role,
            bio: req.body.bio || '',
            email: req.body.email || '',
            linkedin: req.body.linkedin || '',
            image_url: req.body.image_url,
            order_index: parseInt(req.body.order_index) || 0,
            active: req.body.active === true || req.body.active === 'true'
        };

        const updated = await TeamMember.update(req.params.id, memberData);
        
        if (!updated) {
            return res.status(404).json({
                success: false,
                error: 'Membre non trouvé'
            });
        }

        res.json({
            success: true,
            message: 'Membre mis à jour avec succès'
        });
    } catch (error) {
        console.error('Erreur mise à jour membre:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la mise à jour du membre' 
        });
    }
});

// PATCH /api/members/reorder - Reorder members (admin only)
router.patch('/reorder', authMiddleware.requireAuth, async (req, res) => {
    try {
        const { memberIds } = req.body;
        
        if (!Array.isArray(memberIds)) {
            return res.status(400).json({
                success: false,
                error: 'Liste des IDs membres requise'
            });
        }

        // Validate that all IDs are numbers
        const validIds = memberIds.every(id => Number.isInteger(id) && id > 0);
        if (!validIds) {
            return res.status(400).json({
                success: false,
                error: 'IDs membres invalides'
            });
        }

        await TeamMember.reorderMembers(memberIds);
        
        res.json({
            success: true,
            message: 'Ordre des membres mis à jour avec succès'
        });
    } catch (error) {
        console.error('Erreur réorganisation membres:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la réorganisation des membres' 
        });
    }
});

// DELETE /api/members/:id - Delete member (admin only)
router.delete('/:id', authMiddleware.requireAuth, async (req, res) => {
    try {
        const deleted = await TeamMember.delete(req.params.id);
        
        if (!deleted) {
            return res.status(404).json({
                success: false,
                error: 'Membre non trouvé'
            });
        }

        res.json({
            success: true,
            message: 'Membre supprimé avec succès'
        });
    } catch (error) {
        console.error('Erreur suppression membre:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la suppression du membre' 
        });
    }
});

// POST /api/members/upload-image - Upload profile image (admin only)
router.post('/upload-image', authMiddleware.requireAuth, upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'Aucun fichier image fourni'
            });
        }

        // Si Cloudinary est utilisé, l'URL est directement disponible
        if (req.file.path && req.file.path.includes('cloudinary')) {
            res.json({
                success: true,
                imageUrl: req.file.path,
                publicId: req.file.public_id || null,
                message: 'Photo de profil uploadée avec succès sur Cloudinary'
            });
        } 
        // Sinon, stockage local
        else {
            // L'image a déjà été sauvegardée par multer dans public/uploads
            // On retourne simplement le chemin correct
            const imageUrl = `/uploads/${req.file.filename}`;
            
            res.json({
                success: true,
                imageUrl: imageUrl,
                message: 'Photo de profil uploadée avec succès'
            });
        }
    } catch (error) {
        console.error('Erreur upload image membre:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de l\'upload de la photo de profil' 
        });
    }
});

// DELETE /api/members/delete-image - Delete profile image (admin only)
router.delete('/delete-image', authMiddleware.requireAuth, async (req, res) => {
    try {
        const { imageUrl } = req.body;
        
        if (!imageUrl) {
            return res.status(400).json({
                success: false,
                error: 'URL de l\'image requise'
            });
        }

        // Si c'est une image Cloudinary
        const publicId = extractPublicId(imageUrl);
        if (publicId) {
            const result = await deleteImage(publicId);
            
            res.json({
                success: true,
                message: 'Photo de profil supprimée de Cloudinary',
                result
            });
        } 
        // Si c'est une image locale
        else if (imageUrl.startsWith('/uploads/')) {
            const fs = require('fs').promises;
            const path = require('path');
            const filePath = path.join('./public', imageUrl);
            
            try {
                await fs.unlink(filePath);
                res.json({
                    success: true,
                    message: 'Photo de profil locale supprimée'
                });
            } catch (unlinkError) {
                if (unlinkError.code === 'ENOENT') {
                    res.json({
                        success: true,
                        message: 'Photo déjà supprimée'
                    });
                } else {
                    throw unlinkError;
                }
            }
        }
        else {
            res.status(400).json({
                success: false,
                error: 'Format d\'URL non reconnu'
            });
        }
    } catch (error) {
        console.error('Erreur suppression photo profil:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la suppression de la photo de profil' 
        });
    }
});

// Error handling for multer
router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                error: 'Le fichier est trop volumineux (max 5MB)'
            });
        }
    }
    
    if (error.message === 'Seuls les fichiers image sont autorisés') {
        return res.status(400).json({
            success: false,
            error: error.message
        });
    }
    
    next(error);
});

module.exports = router;