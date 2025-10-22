# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

SABC Blog is a complete web application for the SABC Association at Université Paris 1 Panthéon-Sorbonne. It's a Node.js/Express application with hybrid database support (SQLite for development, PostgreSQL for production) that provides both a public blog website and an admin panel for content management.

## Development Commands

### Essential Scripts
- `npm run dev` - Start development server with nodemon (auto-restart)
- `npm start` - Start production server
- `npm run migrate` - Run SQLite database migrations (development)
- `npm run migrate:postgres` - Run PostgreSQL migrations (production)
- `npm run seed` - Insert sample data into database
- `npm run backup` - Create manual backup (database + JSON export)
- `npm run restore` - Restore from backup (interactive)

### Database Operations
- **Development**: SQLite file in `database/sabc.db`
- **Production**: PostgreSQL via `DATABASE_URL` environment variable
- Database manager: `config/database.js` (handles both SQLite and PostgreSQL)
- Migration scripts: `scripts/migrate-postgres.js`
- Backup system: `scripts/backup.js` and `scripts/restore.js`

## Architecture Overview

### Core Structure
- **server.js** - Main Express application with security middleware (helmet, rate limiting, CORS)
- **database/** - SQLite database with initialization and migration logic
- **models/** - Data models (Article, TeamMember) with ORM-like functionality
- **routes/** - API routes organized by feature (articles, members, admin, config)
- **middleware/** - Authentication and security middleware
- **public/** - Static frontend files (separate admin interface)

### Database Schema
Tables: `articles`, `team_members`, `admin_users`, `site_config`
- Articles support publish/draft status and featured flag
- Team members have ordering system for display
- Password authentication uses bcrypt hashing
- Site configuration stored as key-value pairs

### API Structure
All API routes are prefixed with `/api/`:
- `/api/articles` - Article CRUD operations
- `/api/members` - Team member management  
- `/api/config` - Site configuration
- `/admin` - Admin authentication and panel access

### Frontend Architecture
- **public/index.html** - Main public website (single-page)
- **public/admin/** - Separate admin interface with login system
- **public/js/** - Shared JavaScript modules (api-client.js, data-manager.js)

### Image Storage System
- **Development**: Local storage in `public/uploads/` with Sharp optimization
- **Production**: Cloudinary cloud storage with automatic optimization
- **Configuration**: `config/cloudinary.js` handles both local and cloud storage
- **Fallback**: Automatic fallback to local storage if Cloudinary unavailable
- **Upload routes**: Enhanced with multi-format support and deletion capabilities

### Security Features
- Session-based authentication for admin
- Rate limiting (100 req/15min general, 5 req/15min login)
- Content Security Policy via Helmet (includes Cloudinary domains)
- Input sanitization with sanitize-html
- File upload validation (images only, 10MB articles/5MB profiles)
- Password hashing with bcrypt (12 rounds)
- CSRF protection and secure headers

### Backup & Recovery System
- **Automatic backups**: Scheduled via node-cron (default: daily at 2 AM)
- **Manual backups**: `npm run backup` command
- **Multiple formats**: Database dumps + JSON exports
- **Cloud storage**: Automatic upload to Cloudinary if configured
- **Retention**: Configurable backup retention (default: 7 backups)
- **Restoration**: Interactive restore tool with backup selection

## Development Guidelines

### Adding New Features
1. **API Endpoints**: Create routes in `/routes/` directory
2. **Database Changes**: Add migrations to `database/init.js`
3. **Models**: Follow existing pattern in `/models/` for data access
4. **Admin Interface**: Update `/public/admin/` files for management UI

### File Upload Handling
Images are processed with Sharp library for optimization. Upload configuration in routes uses multer with memory storage.

### Authentication Flow
Admin access requires session authentication. Routes use `authMiddleware.requireAuth` for protection. Login endpoint has additional rate limiting.

### Error Handling
- Development: Full error messages exposed
- Production: Generic error messages for security
- All API responses use consistent JSON format with success/error flags

## Deployment Configuration

### Environment Variables
Required for production:
```bash
DATABASE_URL=postgresql://user:pass@host:port/db  # PostgreSQL connection
SESSION_SECRET=your-super-secret-key              # Session encryption
ADMIN_PASSWORD=secure-password                    # Admin login
CLOUDINARY_CLOUD_NAME=your-cloud-name            # Image storage
CLOUDINARY_API_KEY=your-api-key                  # Cloudinary auth
CLOUDINARY_API_SECRET=your-api-secret            # Cloudinary auth
```

Optional variables:
```bash
ENABLE_BACKUPS=true          # Enable automatic backups
BACKUP_CRON=0 2 * * *        # Backup schedule (daily 2 AM)
MAX_BACKUPS=7                # Number of backups to retain
```

### Vercel Setup
- `vercel.json` configures Node.js runtime with 50MB lambda size
- PostgreSQL recommended for production (SQLite resets on redeploy)
- Cloudinary integration for persistent image storage
- Automatic migration via `vercel-build` script

### Local Environment
- Development uses SQLite (`database/sabc.db`)
- Local image storage in `public/uploads/`
- Default admin password: configured via environment
- Server runs on port 3000, sessions expire after 24 hours

### Production Considerations
- PostgreSQL required for data persistence
- Cloudinary recommended for image storage
- Backup system activates automatically in production
- Monitor logs for connection status and errors