const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

// Configuration Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Stockage pour les images d'articles
const articleStorage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'sabc-blog/articles',
        allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
        transformation: [
            { width: 1200, height: 800, crop: 'limit', quality: 'auto:good' },
            { flags: 'progressive' }
        ],
        public_id: (req, file) => {
            const timestamp = Date.now();
            const originalName = file.originalname.split('.')[0].replace(/[^a-zA-Z0-9]/g, '_');
            return `article_${originalName}_${timestamp}`;
        }
    },
});

// Stockage pour les photos de l'équipe
const teamStorage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'sabc-blog/team',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        transformation: [
            { width: 400, height: 400, crop: 'fill', gravity: 'face', quality: 'auto:good' },
            { flags: 'progressive' }
        ],
        public_id: (req, file) => {
            const timestamp = Date.now();
            const originalName = file.originalname.split('.')[0].replace(/[^a-zA-Z0-9]/g, '_');
            return `team_${originalName}_${timestamp}`;
        }
    },
});

// Middleware d'upload pour articles
const uploadArticleImage = multer({
    storage: articleStorage,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Seuls les fichiers image sont autorisés'), false);
        }
    }
});

// Middleware d'upload pour équipe
const uploadTeamImage = multer({
    storage: teamStorage,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Seuls les fichiers image sont autorisés'), false);
        }
    }
});

// Fonctions utilitaires
const deleteImage = async (publicId) => {
    try {
        const result = await cloudinary.uploader.destroy(publicId);
        return result;
    } catch (error) {
        console.error('Erreur suppression image Cloudinary:', error);
        throw error;
    }
};

const extractPublicId = (url) => {
    if (!url || !url.includes('cloudinary.com')) {
        return null;
    }
    
    try {
        // Extract public_id from Cloudinary URL
        // URL format: https://res.cloudinary.com/cloud_name/image/upload/v123456/folder/public_id.jpg
        const parts = url.split('/');
        const uploadIndex = parts.indexOf('upload');
        if (uploadIndex !== -1 && uploadIndex + 2 < parts.length) {
            const pathPart = parts.slice(uploadIndex + 2).join('/');
            // Remove file extension
            return pathPart.replace(/\.[^/.]+$/, '');
        }
    } catch (error) {
        console.error('Erreur extraction public_id:', error);
    }
    
    return null;
};

// Backup local en cas d'échec Cloudinary
const localStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = './public/uploads';
        const fs = require('fs');
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const timestamp = Date.now();
        const originalName = file.originalname.split('.')[0].replace(/[^a-zA-Z0-9]/g, '_');
        const extension = file.originalname.split('.').pop();
        cb(null, `${originalName}_${timestamp}.${extension}`);
    }
});

const localUpload = multer({
    storage: localStorage,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Seuls les fichiers image sont autorisés'), false);
        }
    }
});

// Function pour choisir le storage approprié
const getUploadMiddleware = (type = 'article') => {
    const useCloudinary = process.env.CLOUDINARY_CLOUD_NAME && 
                         process.env.CLOUDINARY_API_KEY && 
                         process.env.CLOUDINARY_API_SECRET;
    
    if (useCloudinary) {
        console.log('✅ Utilisation Cloudinary pour stockage images');
        return type === 'team' ? uploadTeamImage : uploadArticleImage;
    } else {
        console.log('📂 Utilisation stockage local pour images');
        return localUpload;
    }
};

// Test de connexion Cloudinary
const testCloudinaryConnection = async () => {
    try {
        if (!process.env.CLOUDINARY_CLOUD_NAME) {
            console.log('ℹ️ Cloudinary non configuré, utilisation stockage local');
            return false;
        }
        
        const result = await cloudinary.api.ping();
        console.log('✅ Connexion Cloudinary réussie:', result);
        return true;
    } catch (error) {
        console.error('❌ Erreur connexion Cloudinary:', error.message);
        console.log('📂 Fallback vers stockage local');
        return false;
    }
};

module.exports = {
    cloudinary,
    uploadArticleImage,
    uploadTeamImage,
    localUpload,
    getUploadMiddleware,
    deleteImage,
    extractPublicId,
    testCloudinaryConnection
};