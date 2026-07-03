const pool = require('../config/database');
const fs = require('fs');
const path = require('path');

class Dokumen {
    constructor(data = {}) {
        this.id = data.id || null;
        this.judul = data.judul || '';
        this.deskripsi = data.deskripsi || null;
        this.nama_file = data.nama_file || '';
        this.ukuran_file = data.ukuran_file || 0;
        this.tipe_file = data.tipe_file || '';
        this.path_file = data.path_file || '';
        this.kategori_id = data.kategori_id || null;
        this.semester_id = data.semester_id || null;
        this.mata_kuliah_id = data.mata_kuliah_id || null;
        this.dosen_id = data.dosen_id || null;
        this.tahun_akademik = data.tahun_akademik || '';
        this.status = data.status || 'uploaded';
        this.is_public = data.is_public !== undefined ? data.is_public : false;
        this.extracted_text = data.extracted_text || null;
        this.file_hash = data.file_hash || null;
        this.upload_date = data.upload_date || null;
        this.updated_at = data.updated_at || null;
        this.created_by = data.created_by || null;
    }

    // Find by ID
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                `SELECT d.*, k.nama as kategori_nama, s.nama as semester_nama,
                        mk.nama as mata_kuliah_nama, dos.nama_lengkap as dosen_nama,
                        u.username as uploader_username
                 FROM dokumen d
                 LEFT JOIN kategori k ON d.kategori_id = k.id
                 LEFT JOIN semester s ON d.semester_id = s.id
                 LEFT JOIN mata_kuliah mk ON d.mata_kuliah_id = mk.id
                 LEFT JOIN dosen dos ON d.dosen_id = dos.id
                 LEFT JOIN users u ON d.created_by = u.id
                 WHERE d.id = ?`,
                [id]
            );
            return rows.length > 0 ? new Dokumen(rows[0]) : null;
        } catch (error) {
            console.error('Error finding dokumen:', error);
            throw error;
        }
    }

    // Get all with pagination and filters
    static async findAll(options = {}) {
        try {
            const { 
                page = 1, limit = 10, search = '', 
                kategori = '', semester = '', mata_kuliah = '',
                dosen_id = '', status = '', user_id = null
            } = options;
            const offset = (page - 1) * limit;
            
            let query = `
                SELECT d.*, k.nama as kategori_nama, s.nama as semester_nama,
                       mk.nama as mata_kuliah_nama, dos.nama_lengkap as dosen_nama,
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

            if (search) {
                query += ' AND (d.judul LIKE ? OR d.deskripsi LIKE ?)';
                params.push(`%${search}%`, `%${search}%`);
            }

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

            if (status) {
                query += ' AND d.status = ?';
                params.push(status);
            }

            // Filter by user (dosen only see their documents)
            if (user_id) {
                const [dosen] = await pool.query('SELECT id FROM dosen WHERE user_id = ?', [user_id]);
                if (dosen.length > 0) {
                    query += ' AND (d.dosen_id = ? OR d.is_public = 1)';
                    params.push(dosen[0].id);
                }
            }

            const countQuery = query.replace(
                /SELECT .* FROM/,
                'SELECT COUNT(*) as total FROM'
            );
            const [countRows] = await pool.query(countQuery, params);
            const total = countRows[0].total;

            query += ' ORDER BY d.upload_date DESC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), parseInt(offset));

            const [rows] = await pool.query(query, params);
            
            return {
                data: rows.map(row => new Dokumen(row)),
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / limit)
                }
            };
        } catch (error) {
            console.error('Error finding all dokumen:', error);
            throw error;
        }
    }

    // Create
    static async create(data) {
        try {
            const {
                judul, deskripsi, nama_file, ukuran_file, tipe_file, path_file,
                kategori_id, semester_id, mata_kuliah_id, dosen_id,
                tahun_akademik, is_public, created_by, status
            } = data;

            const [result] = await pool.query(
                `INSERT INTO dokumen 
                 (judul, deskripsi, nama_file, ukuran_file, tipe_file, path_file,
                  kategori_id, semester_id, mata_kuliah_id, dosen_id,
                  tahun_akademik, is_public, created_by, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    judul, deskripsi || null, nama_file, ukuran_file, tipe_file, path_file,
                    kategori_id || null, semester_id || null, mata_kuliah_id || null, dosen_id || null,
                    tahun_akademik || new Date().getFullYear().toString(),
                    is_public || false, created_by, status || 'uploaded'
                ]
            );
            
            return await Dokumen.findById(result.insertId);
        } catch (error) {
            console.error('Error creating dokumen:', error);
            throw error;
        }
    }

    // Update
    async update() {
        try {
            const updates = [];
            const params = [];

            if (this.judul) {
                updates.push('judul = ?');
                params.push(this.judul);
            }
            if (this.deskripsi !== undefined) {
                updates.push('deskripsi = ?');
                params.push(this.deskripsi);
            }
            if (this.kategori_id !== undefined) {
                updates.push('kategori_id = ?');
                params.push(this.kategori_id);
            }
            if (this.semester_id !== undefined) {
                updates.push('semester_id = ?');
                params.push(this.semester_id);
            }
            if (this.mata_kuliah_id !== undefined) {
                updates.push('mata_kuliah_id = ?');
                params.push(this.mata_kuliah_id);
            }
            if (this.status) {
                updates.push('status = ?');
                params.push(this.status);
            }
            if (this.is_public !== undefined) {
                updates.push('is_public = ?');
                params.push(this.is_public);
            }
            if (this.extracted_text !== undefined) {
                updates.push('extracted_text = ?');
                params.push(this.extracted_text);
            }

            if (updates.length === 0) return false;

            params.push(this.id);
            await pool.query(
                `UPDATE dokumen SET ${updates.join(', ')} WHERE id = ?`,
                params
            );
            
            return true;
        } catch (error) {
            console.error('Error updating dokumen:', error);
            throw error;
        }
    }

    // Delete
    async delete() {
        try {
            const connection = await pool.getConnection();
            await connection.beginTransaction();

            try {
                // Delete embedding
                await connection.query('DELETE FROM embedding_vector WHERE dokumen_id = ?', [this.id]);
                
                // Delete similarity results
                await connection.query(
                    'DELETE FROM similarity_results WHERE source_dokumen_id = ? OR target_dokumen_id = ?',
                    [this.id, this.id]
                );
                
                // Delete document
                await connection.query('DELETE FROM dokumen WHERE id = ?', [this.id]);
                
                await connection.commit();

                // Delete physical file
                if (this.path_file && fs.existsSync(this.path_file)) {
                    fs.unlinkSync(this.path_file);
                }
                
                return true;
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }
        } catch (error) {
            console.error('Error deleting dokumen:', error);
            throw error;
        }
    }

    // Get embedding
    async getEmbedding() {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM embedding_vector WHERE dokumen_id = ?',
                [this.id]
            );
            return rows.length > 0 ? rows[0] : null;
        } catch (error) {
            console.error('Error getting embedding:', error);
            throw error;
        }
    }

    // Save embedding
    async saveEmbedding(embedding) {
        try {
            const [existing] = await pool.query(
                'SELECT id FROM embedding_vector WHERE dokumen_id = ?',
                [this.id]
            );

            if (existing.length > 0) {
                await pool.query(
                    'UPDATE embedding_vector SET embedding_json = ?, embedding_text = ? WHERE dokumen_id = ?',
                    [JSON.stringify(embedding), JSON.stringify(embedding), this.id]
                );
            } else {
                await pool.query(
                    'INSERT INTO embedding_vector (dokumen_id, embedding_json, embedding_text) VALUES (?, ?, ?)',
                    [this.id, JSON.stringify(embedding), JSON.stringify(embedding)]
                );
            }
            return true;
        } catch (error) {
            console.error('Error saving embedding:', error);
            throw error;
        }
    }

    // Get similar documents
    async getSimilarDocuments(limit = 5) {
        try {
            const [rows] = await pool.query(
                `SELECT 
                    sr.*,
                    d.judul as target_judul,
                    dos.nama_lengkap as target_dosen,
                    k.nama as target_kategori
                 FROM similarity_results sr
                 JOIN dokumen d ON sr.target_dokumen_id = d.id
                 LEFT JOIN dosen dos ON d.dosen_id = dos.id
                 LEFT JOIN kategori k ON d.kategori_id = k.id
                 WHERE sr.source_dokumen_id = ? AND sr.is_high_similarity = 1
                 ORDER BY sr.similarity_score DESC
                 LIMIT ?`,
                [this.id, limit]
            );
            return rows;
        } catch (error) {
            console.error('Error getting similar documents:', error);
            throw error;
        }
    }

    // Check if user has access
    hasAccess(userId) {
        if (this.is_public) return true;
        if (this.dosen_id) {
            // Check if user is the owner
            return this.dosen_id === userId;
        }
        return false;
    }

    // Get file size formatted
    getFileSizeFormatted() {
        const bytes = this.ukuran_file;
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    // To JSON
    toJSON() {
        return {
            id: this.id,
            judul: this.judul,
            deskripsi: this.deskripsi,
            nama_file: this.nama_file,
            ukuran_file: this.ukuran_file,
            ukuran_file_formatted: this.getFileSizeFormatted(),
            tipe_file: this.tipe_file,
            path_file: this.path_file,
            kategori_id: this.kategori_id,
            semester_id: this.semester_id,
            mata_kuliah_id: this.mata_kuliah_id,
            dosen_id: this.dosen_id,
            tahun_akademik: this.tahun_akademik,
            status: this.status,
            is_public: this.is_public,
            upload_date: this.upload_date,
            created_by: this.created_by
        };
    }
}

module.exports = Dokumen;