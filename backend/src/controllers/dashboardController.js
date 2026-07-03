const pool = require('../config/database');
const fileUtils = require('../utils/fileUtils');

const getAdminDashboard = async (req, res) => {
    try {
        // Get statistics
        const [stats] = await pool.query(`
            SELECT 
                (SELECT COUNT(*) FROM dosen) as total_dosen,
                (SELECT COUNT(*) FROM mata_kuliah) as total_matakuliah,
                (SELECT COUNT(*) FROM dokumen) as total_dokumen,
                (SELECT COUNT(*) FROM dokumen WHERE DATE(upload_date) = CURDATE()) as upload_hari_ini,
                (SELECT COUNT(*) FROM similarity_results WHERE similarity_score >= 0.8) as high_similarity_count,
                (SELECT COUNT(*) FROM dokumen WHERE status = 'processing') as processing_count,
                (SELECT COUNT(*) FROM dokumen WHERE status = 'error') as error_count
        `);

        // Get monthly uploads
        const [monthlyUploads] = await pool.query(`
            SELECT 
                DATE_FORMAT(upload_date, '%Y-%m') as month,
                COUNT(*) as count
            FROM dokumen
            WHERE upload_date >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
            GROUP BY DATE_FORMAT(upload_date, '%Y-%m')
            ORDER BY month ASC
        `);

        // Get documents by category
        const [categoryStats] = await pool.query(`
            SELECT 
                k.nama as category,
                k.icon,
                COUNT(d.id) as count
            FROM kategori k
            LEFT JOIN dokumen d ON k.id = d.kategori_id
            GROUP BY k.id
        `);

        // Get recent uploads with file info
        const [recentUploads] = await pool.query(`
            SELECT 
                d.id,
                d.judul,
                d.nama_file,
                d.ukuran_file,
                d.upload_date,
                d.status,
                dos.nama_lengkap as dosen_nama,
                k.nama as kategori_nama
            FROM dokumen d
            LEFT JOIN dosen dos ON d.dosen_id = dos.id
            LEFT JOIN kategori k ON d.kategori_id = k.id
            ORDER BY d.upload_date DESC
            LIMIT 10
        `);

        // Format file sizes
        recentUploads.forEach(doc => {
            doc.ukuran_file_formatted = fileUtils.formatFileSize(doc.ukuran_file);
        });

        // Get high similarity alerts
        const [highSimilarity] = await pool.query(`
            SELECT 
                d1.judul as source_judul,
                d2.judul as target_judul,
                dos1.nama_lengkap as source_dosen,
                dos2.nama_lengkap as target_dosen,
                ROUND(sr.similarity_score * 100, 2) as similarity_percentage,
                sr.comparison_date
            FROM similarity_results sr
            JOIN dokumen d1 ON sr.source_dokumen_id = d1.id
            JOIN dokumen d2 ON sr.target_dokumen_id = d2.id
            LEFT JOIN dosen dos1 ON d1.dosen_id = dos1.id
            LEFT JOIN dosen dos2 ON d2.dosen_id = dos2.id
            WHERE sr.similarity_score >= 0.8
            ORDER BY sr.similarity_score DESC
            LIMIT 5
        `);

        // Calculate growth percentages
        const [lastMonth] = await pool.query(`
            SELECT COUNT(*) as count
            FROM dokumen
            WHERE upload_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        `);
        const [previousMonth] = await pool.query(`
            SELECT COUNT(*) as count
            FROM dokumen
            WHERE upload_date BETWEEN DATE_SUB(CURDATE(), INTERVAL 60 DAY) AND DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        `);

        const growth = previousMonth[0].count > 0 
            ? Math.round(((lastMonth[0].count - previousMonth[0].count) / previousMonth[0].count) * 100)
            : 0;

        res.json({
            success: true,
            data: {
                stats: stats[0],
                monthlyUploads,
                categoryStats,
                recentUploads,
                highSimilarity,
                growth: {
                    percentage: growth,
                    trend: growth >= 0 ? 'up' : 'down'
                }
            }
        });
    } catch (error) {
        console.error('Dashboard error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to load dashboard data'
        });
    }
};

const getDosenDashboard = async (req, res) => {
    try {
        const userId = req.user.userId;
        
        // Cek apakah dosen ada
        let [dosen] = await pool.query(
            'SELECT id FROM dosen WHERE user_id = ?',
            [userId]
        );

        // Jika dosen tidak ditemukan, buat otomatis
        if (dosen.length === 0) {
            console.log('⚠️ Dosen profile not found for user:', userId);
            console.log('🔄 Creating dosen profile automatically...');
            
            const [userData] = await pool.query(
                'SELECT username, email FROM users WHERE id = ?',
                [userId]
            );
            
            if (userData.length > 0) {
                const [result] = await pool.query(
                    `INSERT INTO dosen (user_id, nidn, nama_lengkap, email, status) 
                     VALUES (?, ?, ?, ?, ?)`,
                    [
                        userId,
                        'NIDN' + userId.toString().padStart(10, '0'),
                        userData[0].username || 'Dosen',
                        userData[0].email || 'dosen@univ.ac.id',
                        'aktif'
                    ]
                );
                
                [dosen] = await pool.query(
                    'SELECT id FROM dosen WHERE user_id = ?',
                    [userId]
                );
                
                console.log('✅ Dosen profile created successfully for user:', userId);
            } else {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }
        }

        const dosenId = dosen[0].id;

        // Get statistics
        const [stats] = await pool.query(`
            SELECT 
                (SELECT COUNT(*) FROM dokumen WHERE dosen_id = ?) as total_dokumen,
                (SELECT COUNT(*) FROM dokumen WHERE dosen_id = ? AND DATE(upload_date) = CURDATE()) as upload_hari_ini,
                (SELECT COUNT(*) FROM similarity_results sr 
                 JOIN dokumen d ON sr.source_dokumen_id = d.id 
                 WHERE d.dosen_id = ? AND sr.similarity_score >= 0.8) as high_similarity_count,
                (SELECT COUNT(*) FROM dokumen WHERE dosen_id = ? AND status = 'processing') as processing_count,
                (SELECT COUNT(*) FROM dokumen WHERE dosen_id = ? AND status = 'error') as error_count
        `, [dosenId, dosenId, dosenId, dosenId, dosenId]);

        // Get monthly uploads
        const [monthlyUploads] = await pool.query(`
            SELECT 
                DATE_FORMAT(upload_date, '%Y-%m') as month,
                COUNT(*) as count
            FROM dokumen
            WHERE dosen_id = ? AND upload_date >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
            GROUP BY DATE_FORMAT(upload_date, '%Y-%m')
            ORDER BY month ASC
        `, [dosenId]);

        // Get category stats
        const [categoryStats] = await pool.query(`
            SELECT 
                k.nama as category,
                k.icon,
                COUNT(d.id) as count
            FROM kategori k
            LEFT JOIN dokumen d ON k.id = d.kategori_id AND d.dosen_id = ?
            GROUP BY k.id
        `, [dosenId]);

        // Get recent documents with file info
        const [recentDocuments] = await pool.query(`
            SELECT 
                d.id,
                d.judul,
                d.nama_file,
                d.ukuran_file,
                d.upload_date,
                d.status,
                k.nama as kategori_nama
            FROM dokumen d
            LEFT JOIN kategori k ON d.kategori_id = k.id
            WHERE d.dosen_id = ?
            ORDER BY d.upload_date DESC
            LIMIT 10
        `, [dosenId]);

        // Format file sizes
        recentDocuments.forEach(doc => {
            doc.ukuran_file_formatted = fileUtils.formatFileSize(doc.ukuran_file);
        });

        // Get AI analysis summary
        const [aiAnalysis] = await pool.query(`
            SELECT 
                d.id,
                d.judul,
                ROUND(sr.similarity_score * 100, 2) as similarity_percentage,
                sr.comparison_date,
                d2.judul as similar_document,
                dos2.nama_lengkap as similar_dosen
            FROM similarity_results sr
            JOIN dokumen d ON sr.source_dokumen_id = d.id
            JOIN dokumen d2 ON sr.target_dokumen_id = d2.id
            LEFT JOIN dosen dos2 ON d2.dosen_id = dos2.id
            WHERE d.dosen_id = ? AND sr.is_high_similarity = 1
            ORDER BY sr.similarity_score DESC
            LIMIT 5
        `, [dosenId]);

        res.json({
            success: true,
            data: {
                stats: stats[0],
                monthlyUploads: monthlyUploads || [],
                categoryStats: categoryStats || [],
                recentDocuments: recentDocuments || [],
                aiAnalysis: aiAnalysis || []
            }
        });
    } catch (error) {
        console.error('Dosen dashboard error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to load dashboard data'
        });
    }
};

module.exports = {
    getAdminDashboard,
    getDosenDashboard
};