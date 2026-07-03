const pool = require('../config/database');

class Semester {
    constructor(data = {}) {
        this.id = data.id || null;
        this.nama = data.nama || '';
        this.tahun_akademik = data.tahun_akademik || '';
        this.periode = data.periode || 'ganjil';
        this.tanggal_mulai = data.tanggal_mulai || null;
        this.tanggal_selesai = data.tanggal_selesai || null;
        this.is_active = data.is_active !== undefined ? data.is_active : false;
        this.created_at = data.created_at || null;
        this.updated_at = data.updated_at || null;
    }

    // Find by ID
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                `SELECT s.*,
                        (SELECT COUNT(*) FROM dokumen WHERE semester_id = s.id) as total_dokumen
                 FROM semester s
                 WHERE s.id = ?`,
                [id]
            );
            return rows.length > 0 ? new Semester(rows[0]) : null;
        } catch (error) {
            console.error('Error finding semester:', error);
            throw error;
        }
    }

    // Get active semester
    static async getActive() {
        try {
            const [rows] = await pool.query(
                `SELECT s.*,
                        (SELECT COUNT(*) FROM dokumen WHERE semester_id = s.id) as total_dokumen
                 FROM semester s
                 WHERE s.is_active = 1
                 LIMIT 1`
            );
            return rows.length > 0 ? new Semester(rows[0]) : null;
        } catch (error) {
            console.error('Error getting active semester:', error);
            throw error;
        }
    }

    // Get all
    static async findAll() {
        try {
            const [rows] = await pool.query(
                `SELECT s.*,
                        (SELECT COUNT(*) FROM dokumen WHERE semester_id = s.id) as total_dokumen
                 FROM semester s
                 ORDER BY s.tahun_akademik DESC, s.periode DESC`
            );
            return rows.map(row => new Semester(row));
        } catch (error) {
            console.error('Error finding all semesters:', error);
            throw error;
        }
    }

    // Create
    static async create(data) {
        try {
            const { nama, tahun_akademik, periode, tanggal_mulai, tanggal_selesai, is_active } = data;
            
            // If this semester is active, deactivate others
            if (is_active) {
                await pool.query('UPDATE semester SET is_active = 0');
            }
            
            const [result] = await pool.query(
                `INSERT INTO semester (nama, tahun_akademik, periode, tanggal_mulai, tanggal_selesai, is_active)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [nama, tahun_akademik, periode, tanggal_mulai, tanggal_selesai, is_active || false]
            );
            
            return await Semester.findById(result.insertId);
        } catch (error) {
            console.error('Error creating semester:', error);
            throw error;
        }
    }

    // Update
    async update() {
        try {
            const updates = [];
            const params = [];

            if (this.nama) {
                updates.push('nama = ?');
                params.push(this.nama);
            }
            if (this.tahun_akademik) {
                updates.push('tahun_akademik = ?');
                params.push(this.tahun_akademik);
            }
            if (this.periode) {
                updates.push('periode = ?');
                params.push(this.periode);
            }
            if (this.tanggal_mulai) {
                updates.push('tanggal_mulai = ?');
                params.push(this.tanggal_mulai);
            }
            if (this.tanggal_selesai) {
                updates.push('tanggal_selesai = ?');
                params.push(this.tanggal_selesai);
            }
            if (this.is_active !== undefined) {
                updates.push('is_active = ?');
                params.push(this.is_active);
            }

            if (updates.length === 0) return false;

            // If this semester is active, deactivate others
            if (this.is_active) {
                await pool.query('UPDATE semester SET is_active = 0 WHERE id != ?', [this.id]);
            }

            params.push(this.id);
            await pool.query(
                `UPDATE semester SET ${updates.join(', ')} WHERE id = ?`,
                params
            );
            
            return true;
        } catch (error) {
            console.error('Error updating semester:', error);
            throw error;
        }
    }

    // Delete
    async delete() {
        try {
            const [result] = await pool.query(
                'DELETE FROM semester WHERE id = ?',
                [this.id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Error deleting semester:', error);
            throw error;
        }
    }

    // Get documents in this semester
    async getDocuments() {
        try {
            const [rows] = await pool.query(
                `SELECT d.*, k.nama as kategori_nama, mk.nama as mata_kuliah_nama,
                        dos.nama_lengkap as dosen_nama
                 FROM dokumen d
                 LEFT JOIN kategori k ON d.kategori_id = k.id
                 LEFT JOIN mata_kuliah mk ON d.mata_kuliah_id = mk.id
                 LEFT JOIN dosen dos ON d.dosen_id = dos.id
                 WHERE d.semester_id = ?
                 ORDER BY d.upload_date DESC`,
                [this.id]
            );
            return rows;
        } catch (error) {
            console.error('Error getting semester documents:', error);
            throw error;
        }
    }

    // To JSON
    toJSON() {
        return {
            id: this.id,
            nama: this.nama,
            tahun_akademik: this.tahun_akademik,
            periode: this.periode,
            tanggal_mulai: this.tanggal_mulai,
            tanggal_selesai: this.tanggal_selesai,
            is_active: this.is_active,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = Semester;