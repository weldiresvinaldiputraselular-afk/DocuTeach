const pool = require('../config/database');
const { generateEmbedding, calculateCosineSimilarity, findSimilarDocuments } = require('../services/embeddingService');
const textUtils = require('../utils/textUtils');

const checkSimilarity = async (req, res) => {
    try {
        const { dokumen_id } = req.params;

        // Get document and its embedding
        const [docRows] = await pool.query(
            `SELECT d.*, ev.embedding_json, d.extracted_text
             FROM dokumen d
             JOIN embedding_vector ev ON d.id = ev.dokumen_id
             WHERE d.id = ?`,
            [dokumen_id]
        );

        if (docRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Document not found or not processed'
            });
        }

        const sourceDoc = docRows[0];
        const sourceEmbedding = JSON.parse(sourceDoc.embedding_json);

        // Find similar documents
        const similarDocs = await findSimilarDocuments(sourceEmbedding, 10);

        // Filter out the source document and calculate scores
        const results = similarDocs
            .filter(doc => doc.dokumen_id !== parseInt(dokumen_id))
            .map(doc => {
                const targetEmbedding = JSON.parse(doc.embedding_json);
                const similarity = calculateCosineSimilarity(sourceEmbedding, targetEmbedding);
                
                // Get text similarity if extracted text available
                let textSimilarity = null;
                if (sourceDoc.extracted_text && doc.extracted_text) {
                    textSimilarity = textUtils.calculateTextSimilarity(
                        sourceDoc.extracted_text.substring(0, 1000),
                        doc.extracted_text.substring(0, 1000)
                    );
                }
                
                return {
                    dokumen_id: doc.dokumen_id,
                    judul: doc.judul,
                    nama_file: doc.nama_file,
                    dosen_nama: doc.dosen_nama,
                    kategori_nama: doc.kategori_nama,
                    similarity_score: Math.round(similarity * 10000) / 100,
                    text_similarity: textSimilarity ? Math.round(textSimilarity * 10000) / 100 : null,
                    is_high_similarity: similarity >= 0.8
                };
            })
            .sort((a, b) => b.similarity_score - a.similarity_score)
            .slice(0, 5);

        // Store similarity results
        if (results.length > 0) {
            const connection = await pool.getConnection();
            try {
                for (const result of results) {
                    await connection.query(
                        `INSERT INTO similarity_results 
                         (source_dokumen_id, target_dokumen_id, similarity_score, is_high_similarity)
                         VALUES (?, ?, ?, ?)
                         ON DUPLICATE KEY UPDATE 
                         similarity_score = VALUES(similarity_score),
                         is_high_similarity = VALUES(is_high_similarity),
                         comparison_date = CURRENT_TIMESTAMP`,
                        [
                            dokumen_id,
                            result.dokumen_id,
                            result.similarity_score / 100,
                            result.is_high_similarity
                        ]
                    );
                }
            } finally {
                connection.release();
            }
        }

        const hasHighSimilarity = results.some(r => r.is_high_similarity);

        res.json({
            success: true,
            data: {
                source_document: {
                    id: sourceDoc.id,
                    judul: sourceDoc.judul,
                    nama_file: sourceDoc.nama_file,
                    dosen_nama: sourceDoc.dosen_nama || 'Unknown'
                },
                similar_documents: results,
                has_high_similarity: hasHighSimilarity,
                summary: {
                    total_compared: results.length,
                    highest_similarity: results.length > 0 ? results[0].similarity_score : 0,
                    average_similarity: results.length > 0 
                        ? Math.round(results.reduce((sum, r) => sum + r.similarity_score, 0) / results.length * 100) / 100
                        : 0
                },
                ...(hasHighSimilarity && {
                    warning: 'Materi ini memiliki kemiripan tinggi dengan dokumen sebelumnya.'
                })
            }
        });

    } catch (error) {
        console.error('Similarity check error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to check similarity'
        });
    }
};

const getSimilarityHistory = async (req, res) => {
    try {
        const { dokumen_id } = req.params;
        const { page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;

        const [countRows] = await pool.query(
            `SELECT COUNT(*) as total
             FROM similarity_results
             WHERE source_dokumen_id = ? OR target_dokumen_id = ?`,
            [dokumen_id, dokumen_id]
        );

        const [rows] = await pool.query(
            `SELECT 
                sr.*,
                d1.judul as source_judul,
                d2.judul as target_judul,
                dos1.nama_lengkap as source_dosen,
                dos2.nama_lengkap as target_dosen,
                ROUND(sr.similarity_score * 100, 2) as similarity_percentage
             FROM similarity_results sr
             JOIN dokumen d1 ON sr.source_dokumen_id = d1.id
             JOIN dokumen d2 ON sr.target_dokumen_id = d2.id
             LEFT JOIN dosen dos1 ON d1.dosen_id = dos1.id
             LEFT JOIN dosen dos2 ON d2.dosen_id = dos2.id
             WHERE sr.source_dokumen_id = ? OR sr.target_dokumen_id = ?
             ORDER BY sr.comparison_date DESC
             LIMIT ? OFFSET ?`,
            [dokumen_id, dokumen_id, parseInt(limit), parseInt(offset)]
        );

        res.json({
            success: true,
            data: rows,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: countRows[0].total,
                totalPages: Math.ceil(countRows[0].total / limit)
            }
        });
    } catch (error) {
        console.error('Get similarity history error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get similarity history'
        });
    }
};

const getHighSimilarityDocuments = async (req, res) => {
    try {
        const { threshold = 0.8, page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;

        let query = `
            SELECT 
                sr.*,
                d1.judul as source_judul,
                d2.judul as target_judul,
                dos1.nama_lengkap as source_dosen,
                dos2.nama_lengkap as target_dosen,
                k1.nama as source_kategori,
                k2.nama as target_kategori,
                ROUND(sr.similarity_score * 100, 2) as similarity_percentage
             FROM similarity_results sr
             JOIN dokumen d1 ON sr.source_dokumen_id = d1.id
             JOIN dokumen d2 ON sr.target_dokumen_id = d2.id
             LEFT JOIN dosen dos1 ON d1.dosen_id = dos1.id
             LEFT JOIN dosen dos2 ON d2.dosen_id = dos2.id
             LEFT JOIN kategori k1 ON d1.kategori_id = k1.id
             LEFT JOIN kategori k2 ON d2.kategori_id = k2.id
             WHERE sr.similarity_score >= ? AND sr.is_high_similarity = 1
        `;

        const params = [parseFloat(threshold)];

        // Filter by dosen
        if (req.user.role === 'dosen') {
            const [dosen] = await pool.query(
                'SELECT id FROM dosen WHERE user_id = ?',
                [req.user.userId]
            );
            if (dosen.length > 0) {
                query += ' AND (d1.dosen_id = ? OR d2.dosen_id = ?)';
                params.push(dosen[0].id, dosen[0].id);
            }
        }

        const countQuery = query.replace(
            /SELECT .* FROM/,
            'SELECT COUNT(*) as total FROM'
        );
        const [countRows] = await pool.query(countQuery, params);
        const total = countRows[0].total;

        query += ' ORDER BY sr.similarity_score DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [rows] = await pool.query(query, params);

        res.json({
            success: true,
            data: rows.map(row => ({
                ...row,
                similarity_percentage: Math.round(row.similarity_score * 100)
            })),
            summary: {
                total: total,
                threshold: parseFloat(threshold) * 100,
                count: rows.length
            },
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error('Get high similarity documents error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get high similarity documents'
        });
    }
};

const getSimilarityStats = async (req, res) => {
    try {
        const [stats] = await pool.query(`
            SELECT 
                COUNT(*) as total_comparisons,
                SUM(CASE WHEN is_high_similarity = 1 THEN 1 ELSE 0 END) as high_similarity_count,
                ROUND(AVG(similarity_score) * 100, 2) as avg_similarity_percentage,
                ROUND(MAX(similarity_score) * 100, 2) as max_similarity_percentage,
                ROUND(MIN(similarity_score) * 100, 2) as min_similarity_percentage
            FROM similarity_results
        `);

        const [dailyStats] = await pool.query(`
            SELECT 
                DATE(comparison_date) as date,
                COUNT(*) as count,
                ROUND(AVG(similarity_score) * 100, 2) as avg_similarity
            FROM similarity_results
            WHERE comparison_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
            GROUP BY DATE(comparison_date)
            ORDER BY date ASC
        `);

        // Get top 5 most similar pairs
        const [topPairs] = await pool.query(`
            SELECT 
                d1.judul as doc1,
                d2.judul as doc2,
                ROUND(sr.similarity_score * 100, 2) as similarity
            FROM similarity_results sr
            JOIN dokumen d1 ON sr.source_dokumen_id = d1.id
            JOIN dokumen d2 ON sr.target_dokumen_id = d2.id
            WHERE sr.is_high_similarity = 1
            ORDER BY sr.similarity_score DESC
            LIMIT 5
        `);

        res.json({
            success: true,
            data: {
                stats: {
                    ...stats[0],
                    high_similarity_percentage: stats[0].total_comparisons > 0 
                        ? Math.round((stats[0].high_similarity_count / stats[0].total_comparisons) * 100) 
                        : 0
                },
                daily_stats: dailyStats,
                top_pairs: topPairs
            }
        });
    } catch (error) {
        console.error('Get similarity stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get similarity statistics'
        });
    }
};

module.exports = {
    checkSimilarity,
    getSimilarityHistory,
    getHighSimilarityDocuments,
    getSimilarityStats
};