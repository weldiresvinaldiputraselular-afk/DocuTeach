const pool = require('../config/database');

class MataKuliah {
    constructor(data = {}) {
        this.id = data.id || null;
        this.kode = data.kode || '';
        this.nama = data.nama || '';
        this.sks = data.sks || 3;
        this.semester = data.semester || 1;
        this.program_studi_id = data.program_studi_id || null;
        this.dosen_pengampu_id = data.dosen_pengampu_id || null;
        this.deskripsi = data.deskripsi || null;
        this.created_at = data.created_at || null;
        this.updated_at = data.updated_at || null;
    }

    // Find by ID
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                `SELECT mk.*, ps.nama as program_studi_nama,
                        d.nama_lengkap as dosen_pengampu_nama
                 FROM mata_kuliah mk
                 LEFT JOIN program_studi ps ON mk.program_studi_id = ps.id
                 LEFT JOIN dosen d ON mk.dosen_pengampu_id = d.id
                 WHERE mk.id = ?`,
                [id]
            );
            return rows.length > 0 ? new MataKuliah(rows[0]) : null;
        } catch (error) {
            console.error('Error finding mata kuliah:', error);
            throw error;
        }
    }

    // Find by kode
    static async findByKode(kode) {
        try {
            const [rows] = await pool.query(
                `SELECT mk.*, ps.nama as program_studi_nama,
                        d.nama_lengkap as dosen_pengampu_nama
                 FROM mata_kuliah mk
                 LEFT JOIN program_studi ps ON mk.program_studi_id = ps.id
                 LEFT JOIN dosen d ON mk.dosen_pengampu_id = d.id
                 WHERE mk.kode = ?`,
                [kode]
            );
            return rows.length > 0 ? new MataKuliah(rows[0]) : null;
        } catch (error) {
            console.error('Error finding mata kuliah by kode:', error);
            throw error;
        }
    }

    // Get all with pagination
    static async findAll(options = {}) {
        try {
            const { page = 1, limit = 10, search = '', program_studi_id = '' } = options;
            const offset = (page - 1) * limit;
            
            let query = `
                SELECT mk.*, ps.nama as program_studi_nama,
                       d.nama_lengkap as dosen_pengampu_nama,
                       (SELECT COUNT(*) FROM dokumen WHERE mata_kuliah_id = mk.id) as total_dokumen
                FROM mata_kuliah mk
                LEFT JOIN program_studi ps ON mk.program_studi_id = ps.id
                LEFT JOIN dosen d ON mk.dosen_pengampu_id = d.id
                WHERE 1=1
            `;
            const params = [];

            if (search) {
                query += ' AND (mk.nama LIKE ? OR mk.kode LIKE ?)';
                params.push(`%${search}%`, `%${search}%`);
            }

            if (program_studi_id) {
                query += ' AND mk.program_studi_id = ?';
                params.push(program_studi_id);
            }

            const countQuery = query.replace(
                /SELECT .* FROM/,
                'SELECT COUNT(*) as total FROM'
            );
            const [countRows] = await pool.query(countQuery, params);
            const total = countRows[0].total;

            query += ' ORDER BY mk.nama ASC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), parseInt(offset));

            const [rows] = await pool.query(query, params);
            
            return {
                data: rows.map(row => new MataKuliah(row)),
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / limit)
                }
            };
        } catch (error) {
            console.error('Error finding all mata kuliah:', error);
            throw error;
        }
    }

    // Create
    static async create(data) {
        try {
            const { kode, nama, sks, semester, program_studi_id, dosen_pengampu_id, deskripsi } = data;
            
            const [result] = await pool.query(
                `INSERT INTO mata_kuliah 
                 (kode, nama, sks, semester, program_studi_id, dosen_pengampu_id, deskripsi)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [kode, nama, sks, semester, program_studi_id || null, dosen_pengampu_id || null, deskripsi || null]
            );
            
            return await MataKuliah.findById(result.insertId);
        } catch (error) {
            console.error('Error creating mata kuliah:', error);
            throw error;
        }
    }

    // Update
    async update() {
        try {
            const updates = [];
            const params = [];

            if (this.kode) {
                updates.push('kode = ?');
                params.push(this.kode);
            }
            if (this.nama) {
                updates.push('nama = ?');
                params.push(this.nama);
            }
            if (this.sks) {
                updates.push('sks = ?');
                params.push(this.sks);
            }
            if (this.semester) {
                updates.push('semester = ?');
                params.push(this.semester);
            }
            if (this.program_studi_id !== undefined) {
                updates.push('program_studi_id = ?');
                params.push(this.program_studi_id);
            }
            if (this.dosen_pengampu_id !== undefined) {
                updates.push('dosen_pengampu_id = ?');
                params.push(this.dosen_pengampu_id);
            }
            if (this.deskripsi !== undefined) {
                updates.push('deskripsi = ?');
                params.push(this.deskripsi);
            }

            if (updates.length === 0) return false;

            params.push(this.id);
            await pool.query(
                `UPDATE mata_kuliah SET ${updates.join(', ')} WHERE id = ?`,
                params
            );
            
            return true;
        } catch (error) {
            console.error('Error updating mata kuliah:', error);
            throw error;
        }
    }

    // Delete
    async delete() {
        try {
            const [result] = await pool.query(
                'DELETE FROM mata_kuliah WHERE id = ?',
                [this.id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Error deleting mata kuliah:', error);
            throw error;
        }
    }

    // Get documents for this mata kuliah
    async getDocuments() {
        try {
            const [rows] = await pool.query(
                `SELECT d.*, k.nama as kategori_nama, s.nama as semester_nama,
                        dos.nama_lengkap as dosen_nama
                 FROM dokumen d
                 LEFT JOIN kategori k ON d.kategori_id = k.id
                 LEFT JOIN semester s ON d.semester_id = s.id
                 LEFT JOIN dosen dos ON d.dosen_id = dos.id
                 WHERE d.mata_kuliah_id = ?
                 ORDER BY d.upload_date DESC`,
                [this.id]
            );
            return rows;
        } catch (error) {
            console.error('Error getting mata kuliah documents:', error);
            throw error;
        }
    }

    // To JSON
    toJSON() {
        return {
            id: this.id,
            kode: this.kode,
            nama: this.nama,
            sks: this.sks,
            semester: this.semester,
            program_studi_id: this.program_studi_id,
            dosen_pengampu_id: this.dosen_pengampu_id,
            deskripsi: this.deskripsi,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = MataKuliah;