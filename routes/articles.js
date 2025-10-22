const express = require('express');
const { body, validationResult } = require('express-validator');
const Article = require('../models/Article');
const authMiddleware = require('../middleware/auth');
const { getUploadMiddleware, deleteImage, extractPublicId } = require('../config/cloudinary');

const router = express.Router();

// Configure upload middleware (Cloudinary ou local)
const upload = getUploadMiddleware('article');

// Validation rules
const articleValidation = [
    body('title').notEmpty().withMessage('Le titre est requis').isLength({ max: 200 }).withMessage('Titre trop long'),
    body('content').notEmpty().withMessage('Le contenu est requis'),
    body('excerpt').optional().isLength({ max: 500 }).withMessage('Résumé trop long'),
    body('author').optional().isLength({ max: 100 }).withMessage('Nom d\'auteur trop long'),
    body('published').optional().isBoolean().withMessage('Le statut de publication doit être un booléen'),
    body('featured').optional().isBoolean().withMessage('Le statut à la une doit être un booléen')
];

// GET /api/articles - Get all articles (public)
router.get('/', async (req, res) => {
    try {
        const options = {
            limit: req.query.limit ? parseInt(req.query.limit) : undefined
        };
        
        // Si 'all=true', on veut tous les articles (admin)
        // Sinon, on filtre selon le paramètre 'published'
        if (req.query.all !== 'true') {
            // Par défaut, seulement les articles publiés pour le public
            options.published = req.query.published === 'true' || req.query.published === undefined;
        }
        // Si all=true, on ne définit pas options.published, donc on récupère tout

        const articles = await Article.findAll(options);
        
        // Format for API response
        const formattedArticles = articles.map(article => article.toJSON());
        
        res.json({
            success: true,
            articles: formattedArticles
        });
    } catch (error) {
        console.error('Erreur récupération articles:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la récupération des articles' 
        });
    }
});

// GET /api/articles/featured - Get featured article (public)
router.get('/featured', async (req, res) => {
    try {
        const featured = await Article.getFeatured();
        
        if (featured) {
            res.json({
                success: true,
                featured: featured.toJSON()
            });
        } else {
            res.json({
                success: true,
                featured: null
            });
        }
    } catch (error) {
        console.error('Erreur récupération article à la une:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la récupération de l\'article à la une' 
        });
    }
});

// GET /api/articles/:id - Get single article (public)
router.get('/:id', async (req, res) => {
    try {
        const article = await Article.findById(req.params.id);
        
        if (!article) {
            return res.status(404).json({
                success: false,
                error: 'Article non trouvé'
            });
        }

        // Increment view count
        await Article.incrementViewCount(req.params.id);
        
        res.json({
            success: true,
            article: article.toJSON()
        });
    } catch (error) {
        console.error('Erreur récupération article:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la récupération de l\'article' 
        });
    }
});

// POST /api/articles - Create new article (admin only)
router.post('/', authMiddleware.requireAuth, articleValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Données invalides',
                details: errors.array()
            });
        }

        const articleData = {
            title: req.body.title,
            content: req.body.content,
            excerpt: req.body.excerpt || req.body.content.substring(0, 200) + '...',
            author: req.body.author || 'SABC Association',
            image_url: req.body.image_url || null,
            published: req.body.published !== false,
            featured: req.body.featured === true
        };

        // If setting as featured, remove featured status from other articles
        if (articleData.featured) {
            // This will be handled in the Article.create method
        }

        const articleId = await Article.create(articleData);
        
        res.status(201).json({
            success: true,
            message: 'Article créé avec succès',
            articleId: articleId
        });
    } catch (error) {
        console.error('Erreur création article:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la création de l\'article' 
        });
    }
});

// PUT /api/articles/:id - Update article (admin only)
router.put('/:id', authMiddleware.requireAuth, articleValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Données invalides',
                details: errors.array()
            });
        }

        const articleData = {
            title: req.body.title,
            content: req.body.content,
            excerpt: req.body.excerpt,
            author: req.body.author || 'SABC Association',
            image_url: req.body.image_url,
            published: req.body.published !== false,
            featured: req.body.featured === true
        };

        const updated = await Article.update(req.params.id, articleData);
        
        if (!updated) {
            return res.status(404).json({
                success: false,
                error: 'Article non trouvé'
            });
        }

        res.json({
            success: true,
            message: 'Article mis à jour avec succès'
        });
    } catch (error) {
        console.error('Erreur mise à jour article:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la mise à jour de l\'article' 
        });
    }
});

// PATCH /api/articles/:id/featured - Toggle featured status (admin only)
router.patch('/:id/featured', authMiddleware.requireAuth, async (req, res) => {
    try {
        const featured = req.body.featured === true;
        const updated = await Article.setFeatured(req.params.id, featured);
        
        if (!updated) {
            return res.status(404).json({
                success: false,
                error: 'Article non trouvé'
            });
        }

        res.json({
            success: true,
            message: featured ? 'Article mis à la une' : 'Article retiré de la une'
        });
    } catch (error) {
        console.error('Erreur toggle featured:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la modification du statut à la une' 
        });
    }
});

// DELETE /api/articles/:id - Delete article (admin only)
router.delete('/:id', authMiddleware.requireAuth, async (req, res) => {
    try {
        const deleted = await Article.delete(req.params.id);
        
        if (!deleted) {
            return res.status(404).json({
                success: false,
                error: 'Article non trouvé'
            });
        }

        res.json({
            success: true,
            message: 'Article supprimé avec succès'
        });
    } catch (error) {
        console.error('Erreur suppression article:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la suppression de l\'article' 
        });
    }
});

// POST /api/articles/upload-image - Upload image (admin only)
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
                message: 'Image uploadée avec succès sur Cloudinary'
            });
        } 
        // Sinon, stockage local avec traitement Sharp
        else {
            const sharp = require('sharp');
            const path = require('path');
            
            // Resize and optimize image
            const optimizedImage = await sharp(req.file.buffer || req.file.path)
                .resize(1200, 800, { 
                    fit: 'inside',
                    withoutEnlargement: true 
                })
                .jpeg({ quality: 85, progressive: true })
                .toBuffer();

            // Sauvegarder l'image optimisée
            const filename = `optimized_${req.file.filename}`;
            const filePath = path.join('./public/uploads', filename);
            await sharp(optimizedImage).toFile(filePath);

            res.json({
                success: true,
                imageUrl: `/uploads/${filename}`,
                message: 'Image uploadée et optimisée avec succès'
            });
        }
    } catch (error) {
        console.error('Erreur upload image:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de l\'upload de l\'image' 
        });
    }
});

// DELETE /api/articles/delete-image - Delete image (admin only)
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
                message: 'Image supprimée de Cloudinary',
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
                    message: 'Image locale supprimée'
                });
            } catch (unlinkError) {
                if (unlinkError.code === 'ENOENT') {
                    res.json({
                        success: true,
                        message: 'Image déjà supprimée'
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
        console.error('Erreur suppression image:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la suppression de l\'image' 
        });
    }
});

// Error handling for multer
router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                error: 'Le fichier est trop volumineux (max 10MB)'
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