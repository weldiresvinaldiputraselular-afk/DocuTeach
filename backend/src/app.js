const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

// ========================================
// INISIALISASI APP - HANYA SEKALI
// ========================================
const app = express();

// ========================================
// CORS CONFIGURATION
// ========================================
app.use(cors({
    origin: '*',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept']
}));

// Handle OPTIONS preflight
app.options('*', cors());

// ========================================
// SECURITY MIDDLEWARE
// ========================================
app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// ========================================
// RATE LIMITING
// ========================================
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: {
        success: false,
        message: 'Too many requests, please try again later.'
    }
});
app.use('/api', limiter);

// ========================================
// BODY PARSER
// ========================================
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// ========================================
// LOGGING
// ========================================
app.use(morgan('dev'));

// ========================================
// STATIC FILES
// ========================================
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ========================================
// IMPORT ROUTES
// ========================================
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const dosenRoutes = require('./routes/dosenRoutes');
const programStudiRoutes = require('./routes/programStudiRoutes');
const mataKuliahRoutes = require('./routes/mataKuliahRoutes');
const semesterRoutes = require('./routes/semesterRoutes');
const kategoriRoutes = require('./routes/kategoriRoutes');
const dokumenRoutes = require('./routes/dokumenRoutes');
const similarityRoutes = require('./routes/similarityRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

// ========================================
// API ROUTES
// ========================================
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/dosen', dosenRoutes);
app.use('/api/program-studi', programStudiRoutes);
app.use('/api/mata-kuliah', mataKuliahRoutes);
app.use('/api/semester', semesterRoutes);
app.use('/api/kategori', kategoriRoutes);
app.use('/api/dokumen', dokumenRoutes);
app.use('/api/similarity', similarityRoutes);
app.use('/api/dashboard', dashboardRoutes);

// ========================================
// API ROOT
// ========================================
app.get('/api', (req, res) => {
    res.json({
        success: true,
        message: 'DocuTeach AI API',
        version: '1.0.0',
        endpoints: {
            auth: {
                login: 'POST /api/auth/login',
                register: 'POST /api/auth/register',
                profile: 'GET /api/auth/profile',
                verify: 'GET /api/auth/verify'
            },
            health: 'GET /api/health',
            test: 'GET /api/test',
            docs: 'GET /api/docs'
        }
    });
});

// ========================================
// API DOCS
// ========================================
app.get('/api/docs', (req, res) => {
    res.json({
        success: true,
        message: 'API Documentation',
        version: '1.0.0',
        endpoints: {
            auth: {
                login: {
                    method: 'POST',
                    url: '/api/auth/login',
                    body: {
                        username: 'string (required)',
                        password: 'string (required)'
                    }
                },
                register: {
                    method: 'POST',
                    url: '/api/auth/register',
                    body: {
                        username: 'string (required)',
                        email: 'string (required)',
                        password: 'string (required)',
                        role: 'string (optional)'
                    }
                },
                profile: {
                    method: 'GET',
                    url: '/api/auth/profile',
                    headers: {
                        Authorization: 'Bearer {token}'
                    }
                },
                verify: {
                    method: 'GET',
                    url: '/api/auth/verify',
                    headers: {
                        Authorization: 'Bearer {token}'
                    }
                }
            },
            health: {
                method: 'GET',
                url: '/api/health'
            },
            test: {
                method: 'GET',
                url: '/api/test'
            }
        }
    });
});

// ========================================
// HEALTH CHECK
// ========================================
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'DocuTeach AI API is running',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// ========================================
// TEST ROUTE
// ========================================
app.get('/api/test', (req, res) => {
    res.json({
        success: true,
        message: 'Test route working!',
        timestamp: new Date().toISOString()
    });
});

// ========================================
// ERROR HANDLING
// ========================================
app.use((err, req, res, next) => {
    console.error('Error:', err.stack);
    
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
            success: false,
            message: 'File size exceeds 50MB limit'
        });
    }
    
    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal Server Error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// ========================================
// 404 HANDLER
// ========================================
app.use((req, res) => {
    console.log('404 - Route not found:', req.method, req.url);
    res.status(404).json({
        success: false,
        message: 'Route not found',
        method: req.method,
        url: req.url,
        available_routes: [
            'GET /api',
            'GET /api/docs',
            'GET /api/health',
            'GET /api/test',
            'POST /api/auth/login',
            'POST /api/auth/logout',
            'POST /api/auth/register',
            'GET /api/auth/profile',
            'PUT /api/auth/profile',
            'GET /api/auth/verify'
        ]
    });
});

// ========================================
// START SERVER
// ========================================
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 DocuTeach AI Backend running on port ${PORT}`);
    console.log(`📁 Upload path: ${path.join(__dirname, '../uploads')}`);
    console.log(`🔗 API URL: http://localhost:${PORT}/api`);
    console.log(`📋 Available routes:`);
    console.log(`   GET  /api`);
    console.log(`   GET  /api/docs`);
    console.log(`   GET  /api/health`);
    console.log(`   GET  /api/test`);
    console.log(`   POST /api/auth/login`);
    console.log(`   POST /api/auth/logout`);
    console.log(`   POST /api/auth/register`);
    console.log(`   GET  /api/auth/profile`);
    console.log(`   PUT  /api/auth/profile`);
    console.log(`   GET  /api/auth/verify`);
});

module.exports = app;