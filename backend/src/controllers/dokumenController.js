const pool = require('../config/database');
const path = require('path');
const fs = require('fs');
const { extractTextFromFile } = require('../services/textExtractionService');
const { generateEmbedding, findSimilarDocuments } = require('../services/embeddingService');
const fileUtils = require('../utils/fileUtils');
const textUtils = require('../utils/textUtils');

// ========================================
// UPLOAD DOKUMEN - DENGAN PROSES BACKGROUND
// ========================================
const uploadDokumen = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded'
            });
        }

        // Log file info
        console.log('📤 File received:', {
            name: req.file.originalname,
            size: fileUtils.formatFileSize(req.file.size),
            mimetype: req.file.mimetype
        });

        // Validasi ukuran file
        if (req.file.size > 50 * 1024 * 1024) {
            if (fs.existsSync(req.file.path)) {
                fs.unlinkSync(req.file.path);
            }
            return res.status(400).json({
                success: false,
                message: 'File size exceeds 50MB limit'
            });
        }

        const {
            judul,
            deskripsi,
            kategori_id,
            semester_id,
            mata_kuliah_id,
            tahun_akademik,
            is_public
        } = req.body;

        if (!judul || !kategori_id) {
            if (fs.existsSync(req.file.path)) {
                fs.unlinkSync(req.file.path);
            }
            return res.status(400).json({
                success: false,
                message: 'Judul and Kategori are required'
            });
        }

        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            // Get dosen_id from user
            const [dosenRows] = await connection.query(
                'SELECT id FROM dosen WHERE user_id = ?',
                [req.user.userId]
            );

            const dosen_id = dosenRows.length > 0 ? dosenRows[0].id : null;

            // Insert dokumen dengan status 'uploaded' (bukan 'processing')
            const [result] = await connection.query(
                `INSERT INTO dokumen 
                 (judul, deskripsi, nama_file, ukuran_file, tipe_file, path_file,
                  kategori_id, semester_id, mata_kuliah_id, dosen_id,
                  tahun_akademik, is_public, created_by, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    judul,
                    deskripsi || null,
                    req.file.filename,
                    req.file.size,
                    req.file.mimetype,
                    req.file.path,
                    kategori_id,
                    semester_id || null,
                    mata_kuliah_id || null,
                    dosen_id,
                    tahun_akademik || new Date().getFullYear().toString(),
                    is_public === 'true' || false,
                    req.user.userId,
                    'uploaded'  // Status awal 'uploaded'
                ]
            );

            const dokumenId = result.insertId;

            await connection.commit();

            // Kirim response cepat ke client
            res.status(201).json({
                success: true,
                message: 'Document uploaded successfully',
                data: {
                    id: dokumenId,
                    judul,
                    nama_file: req.file.filename,
                    status: 'uploaded',
                    file_info: {
                        size: fileUtils.formatFileSize(req.file.size),
                        extension: fileUtils.getFileExtension(req.file.filename),
                        category: fileUtils.getFileCategory(req.file.filename)
                    }
                }
            });

            // Proses dokumen di background (async) - JANGAN di await
            processDocument(dokumenId, req.file.path).catch(err => {
                console.error('❌ Background processing error:', err);
            });

            console.log(`✅ Document ${dokumenId} uploaded, processing in background`);

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('❌ Upload error:', error);
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        res.status(500).json({
            success: false,
            message: 'Failed to upload document',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// ========================================
// PROSES DOKUMEN DI BACKGROUND
// ========================================
const processDocument = async (dokumenId, filePath) => {
    try {
        const pool = require('../config/database');
        
        console.log(`🔄 Processing document ${dokumenId}...`);
        
        // Update status ke processing
        await pool.query(
            'UPDATE dokumen SET status = ? WHERE id = ?',
            ['processing', dokumenId]
        );
        
        // Extract text dengan timeout
        let text = '';
        try {
            text = await Promise.race([
                extractTextFromFile(filePath),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Text extraction timeout (30s)')), 30000)
                )
            ]);
        } catch (error) {
            console.error('❌ Text extraction failed:', error);
            text = 'Text extraction failed. Please try again.';
        }
        
        // Process text using textUtils
        const cleanText = textUtils.normalizeText(text || '');
        const textPreview = textUtils.truncateText(cleanText, 500);
        const keywords = textUtils.extractKeywords(cleanText, 10);
        const wordCount = textUtils.countWords(cleanText);
        
        // Update document with extracted text
        await pool.query(
            `UPDATE dokumen 
             SET extracted_text = ? 
             WHERE id = ?`,
            [cleanText, dokumenId]
        );

        // Generate embedding dengan timeout
        let embedding = [];
        try {
            embedding = await Promise.race([
                generateEmbedding(cleanText || ' '),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Embedding generation timeout (30s)')), 30000)
                )
            ]);
        } catch (error) {
            console.error('❌ Embedding generation failed:', error);
            // Buat embedding dummy jika gagal
            embedding = new Array(768).fill(0);
        }
        
        // Store embedding
        await pool.query(
            'INSERT INTO embedding_vector (dokumen_id, embedding_json, embedding_text) VALUES (?, ?, ?)',
            [dokumenId, JSON.stringify(embedding), JSON.stringify(embedding)]
        );

        // Check similarity dengan timeout
        try {
            const similarDocs = await Promise.race([
                findSimilarDocuments(embedding),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Similarity check timeout (30s)')), 30000)
                )
            ]);
            
            // Store similarity results
            if (similarDocs && similarDocs.length > 0) {
                const connection = await pool.getConnection();
                try {
                    for (const doc of similarDocs) {
                        if (doc.dokumen_id !== dokumenId) {
                            await connection.query(
                                `INSERT INTO similarity_results 
                                 (source_dokumen_id, target_dokumen_id, similarity_score, is_high_similarity)
                                 VALUES (?, ?, ?, ?)`,
                                [
                                    dokumenId,
                                    doc.dokumen_id,
                                    doc.similarity || 0,
                                    (doc.similarity || 0) >= 0.8
                                ]
                            );
                        }
                    }
                } finally {
                    connection.release();
                }
            }
        } catch (error) {
            console.error('❌ Similarity check failed:', error);
        }

        // Update status ke processed
        await pool.query(
            'UPDATE dokumen SET status = ? WHERE id = ?',
            ['processed', dokumenId]
        );

        console.log(`✅ Document ${dokumenId} processed successfully`);
        console.log(`📊 Word count: ${wordCount}, Keywords: ${keywords.join(', ')}`);
        
        // Hapus file setelah diproses (opsional, tergantung kebutuhan)
        // if (fs.existsSync(filePath)) {
        //     fs.unlinkSync(filePath);
        // }
        
    } catch (error) {
        console.error(`❌ Error processing document ${dokumenId}:`, error);
        try {
            await pool.query(
                'UPDATE dokumen SET status = ? WHERE id = ?',
                ['error', dokumenId]
            );
        } catch (dbError) {
            console.error('❌ Failed to update error status:', dbError);
        }
    }
};

// ========================================
// GET ALL DOKUMEN
// ========================================
const getDokumen = async (req, res) => {
    try {
        const { page = 1, limit = 10, kategori, semester, mata_kuliah, search, dosen_id } = req.query;
        const offset = (page - 1) * limit;

        let query = `
            SELECT 
                d.*,
                k.nama as kategori_nama,
                s.nama as semester_nama,
                mk.nama as mata_kuliah_nama,
                dos.nama_lengkap as dosen_nama,
                u.username as uploader_username,
                (SELECT COUNT(*) FROM similarity_results WHERE source_dokumen_id = d.id AND similarity_score >= 0.8) as high_similarity_count
            FROM dokumen d
            LEFT JOIN kategori k ON d.kategori_id = k.id
            LEFT JOIN semester s ON d.semester_id = s.id
            LEFT JOIN mata_kuliah mk ON d.mata_kuliah_id = mk.id
            LEFT JOIN dosen dos ON d.dosen_id = dos.id
            LEFT JOIN users u ON d.created_by = u.id
            WHERE 1=1
        `;

        const params = [];

        if (kategori) {
            query += ' AND d.kategori_id = ?';
            params.push(kategori);
        }

        if (semester) {
            query += ' AND d.semester_id = ?';
            params.push(semester);
        }

        if (mata_kuliah) {
            query += ' AND d.mata_kuliah_id = ?';
            params.push(mata_kuliah);
        }

        if (dosen_id) {
            query += ' AND d.dosen_id = ?';
            params.push(dosen_id);
        }

        if (search) {
            query += ' AND (d.judul LIKE ? OR d.deskripsi LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }

        // Dosen only see their own documents
        if (req.user.role === 'dosen') {
            const [dosen] = await pool.query(
                'SELECT id FROM dosen WHERE user_id = ?',
                [req.user.userId]
            );
            if (dosen.length > 0) {
                query += ' AND (d.dosen_id = ? OR d.is_public = 1)';
                params.push(dosen[0].id);
            }
        }

        // Count total
        const countQuery = query.replace(
            /SELECT .* FROM/,
            'SELECT COUNT(*) as total FROM'
        );
        const [countRows] = await pool.query(countQuery, params);
        const total = countRows[0].total;

        // Get paginated results
        query += ' ORDER BY d.upload_date DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [rows] = await pool.query(query, params);

        // Format file size for each document
        rows.forEach(row => {
            row.ukuran_file_formatted = fileUtils.formatFileSize(row.ukuran_file);
            row.file_extension = fileUtils.getFileExtension(row.nama_file);
            row.file_category = fileUtils.getFileCategory(row.nama_file);
        });

        res.json({
            success: true,
            data: rows,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error('❌ Get documents error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve documents'
        });
    }
};

// ========================================
// GET DOKUMEN BY ID
// ========================================
const getDokumenById = async (req, res) => {
    try {
        const { id } = req.params;

        const [rows] = await pool.query(
            `SELECT 
                d.*,
                k.nama as kategori_nama,
                s.nama as semester_nama,
                mk.nama as mata_kuliah_nama,
                dos.nama_lengkap as dosen_nama,
                u.username as uploader_username,
                ev.embedding_json
             FROM dokumen d
             LEFT JOIN kategori k ON d.kategori_id = k.id
             LEFT JOIN semester s ON d.semester_id = s.id
             LEFT JOIN mata_kuliah mk ON d.mata_kuliah_id = mk.id
             LEFT JOIN dosen dos ON d.dosen_id = dos.id
             LEFT JOIN users u ON d.created_by = u.id
             LEFT JOIN embedding_vector ev ON d.id = ev.dokumen_id
             WHERE d.id = ?`,
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        const dokumen = rows[0];

        // Check access
        if (req.user.role === 'dosen') {
            const [dosen] = await pool.query(
                'SELECT id FROM dosen WHERE user_id = ?',
                [req.user.userId]
            );
            if (dosen.length > 0 && dokumen.dosen_id !== dosen[0].id && !dokumen.is_public) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
        }

        // Get similarity results
        const [similarityResults] = await pool.query(
            `SELECT 
                sr.*,
                d.judul as target_judul,
                dos.nama_lengkap as target_dosen,
                ROUND(sr.similarity_score * 100, 2) as similarity_percentage
             FROM similarity_results sr
             JOIN dokumen d ON sr.target_dokumen_id = d.id
             LEFT JOIN dosen dos ON d.dosen_id = dos.id
             WHERE sr.source_dokumen_id = ?
             ORDER BY sr.similarity_score DESC`,
            [id]
        );

        // Format file size
        dokumen.ukuran_file_formatted = fileUtils.formatFileSize(dokumen.ukuran_file);
        dokumen.file_extension = fileUtils.getFileExtension(dokumen.nama_file);
        dokumen.file_category = fileUtils.getFileCategory(dokumen.nama_file);

        res.json({
            success: true,
            data: {
                ...dokumen,
                similarity_results: similarityResults
            }
        });
    } catch (error) {
        console.error('❌ Get document error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve document'
        });
    }
};

// ========================================
// DELETE DOKUMEN
// ========================================
const deleteDokumen = async (req, res) => {
    try {
        const { id } = req.params;

        const [rows] = await pool.query(
            'SELECT path_file, dosen_id, created_by FROM dokumen WHERE id = ?',
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        const dokumen = rows[0];

        // Check permission
        if (req.user.role === 'dosen') {
            const [dosen] = await pool.query(
                'SELECT id FROM dosen WHERE user_id = ?',
                [req.user.userId]
            );
            if (dosen.length === 0 || dokumen.dosen_id !== dosen[0].id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
        }

        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            // Delete embedding
            await connection.query(
                'DELETE FROM embedding_vector WHERE dokumen_id = ?',
                [id]
            );

            // Delete similarity results
            await connection.query(
                'DELETE FROM similarity_results WHERE source_dokumen_id = ? OR target_dokumen_id = ?',
                [id, id]
            );

            // Delete document
            await connection.query(
                'DELETE FROM dokumen WHERE id = ?',
                [id]
            );

            await connection.commit();

            // Delete physical file
            if (dokumen.path_file && fs.existsSync(dokumen.path_file)) {
                fileUtils.deleteFile(dokumen.path_file);
            }

            res.json({
                success: true,
                message: 'Document deleted successfully'
            });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('❌ Delete document error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete document'
        });
    }
};

// ========================================
// UPDATE DOKUMEN
// ========================================
const updateDokumen = async (req, res) => {
    try {
        const { id } = req.params;
        const { judul, deskripsi, kategori_id, semester_id, mata_kuliah_id, is_public } = req.body;

        const [rows] = await pool.query(
            'SELECT dosen_id, created_by FROM dokumen WHERE id = ?',
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        const dokumen = rows[0];

        if (req.user.role === 'dosen') {
            const [dosen] = await pool.query(
                'SELECT id FROM dosen WHERE user_id = ?',
                [req.user.userId]
            );
            if (dosen.length === 0 || dokumen.dosen_id !== dosen[0].id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }
        }

        let updates = [];
        let params = [];

        if (judul) {
            updates.push('judul = ?');
            params.push(judul);
        }
        if (deskripsi !== undefined) {
            updates.push('deskripsi = ?');
            params.push(deskripsi);
        }
        if (kategori_id) {
            updates.push('kategori_id = ?');
            params.push(kategori_id);
        }
        if (semester_id !== undefined) {
            updates.push('semester_id = ?');
            params.push(semester_id);
        }
        if (mata_kuliah_id !== undefined) {
            updates.push('mata_kuliah_id = ?');
            params.push(mata_kuliah_id);
        }
        if (is_public !== undefined) {
            updates.push('is_public = ?');
            params.push(is_public === 'true' || is_public === true);
        }

        if (updates.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No fields to update'
            });
        }

        params.push(id);

        await pool.query(
            `UPDATE dokumen SET ${updates.join(', ')} WHERE id = ?`,
            params
        );

        res.json({
            success: true,
            message: 'Document updated successfully'
        });
    } catch (error) {
        console.error('❌ Update document error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update document'
        });
    }
};

// ========================================
// DOWNLOAD DOKUMEN
// ========================================
const downloadDokumen = async (req, res) => {
    try {
        const { id } = req.params;

        const [rows] = await pool.query(
            'SELECT path_file, nama_file, judul FROM dokumen WHERE id = ?',
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        const dokumen = rows[0];

        if (!fs.existsSync(dokumen.path_file)) {
            return res.status(404).json({
                success: false,
                message: 'File not found on server'
            });
        }

        // Get file info
        const fileInfo = {
            filename: dokumen.nama_file,
            size: fileUtils.formatFileSize(fs.statSync(dokumen.path_file).size),
            extension: fileUtils.getFileExtension(dokumen.nama_file)
        };

        res.setHeader('X-File-Info', JSON.stringify(fileInfo));
        res.download(dokumen.path_file, dokumen.nama_file);
    } catch (error) {
        console.error('❌ Download error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to download document'
        });
    }
};

module.exports = {
    uploadDokumen,
    getDokumen,
    getDokumenById,
    deleteDokumen,
    updateDokumen,
    downloadDokumen
};