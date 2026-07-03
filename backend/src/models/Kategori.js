const pool = require('../config/database');

class Kategori {
    constructor(data = {}) {
        this.id = data.id || null;
        this.nama = data.nama || '';
        this.deskripsi = data.deskripsi || null;
        this.icon = data.icon || null;
        this.created_at = data.created_at || null;
        this.updated_at = data.updated_at || null;
    }

    // Find by ID
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                `SELECT k.*,
                        (SELECT COUNT(*) FROM dokumen WHERE kategori_id = k.id) as total_dokumen
                 FROM kategori k
                 WHERE k.id = ?`,
                [id]
            );
            return rows.length > 0 ? new Kategori(rows[0]) : null;
        } catch (error) {
            console.error('Error finding kategori:', error);
            throw error;
        }
    }

    // Find by nama
    static async findByNama(nama) {
        try {
            const [rows] = await pool.query(
                `SELECT k.*,
                        (SELECT COUNT(*) FROM dokumen WHERE kategori_id = k.id) as total_dokumen
                 FROM kategori k
                 WHERE k.nama = ?`,
                [nama]
            );
            return rows.length > 0 ? new Kategori(rows[0]) : null;
        } catch (error) {
            console.error('Error finding kategori by nama:', error);
            throw error;
        }
    }

    // Get all
    static async findAll() {
        try {
            const [rows] = await pool.query(
                `SELECT k.*,
                        (SELECT COUNT(*) FROM dokumen WHERE kategori_id = k.id) as total_dokumen
                 FROM kategori k
                 ORDER BY k.nama ASC`
            );
            return rows.map(row => new Kategori(row));
        } catch (error) {
            console.error('Error finding all kategori:', error);
            throw error;
        }
    }

    // Create
    static async create(data) {
        try {
            const { nama, deskripsi, icon } = data;
            
            const [result] = await pool.query(
                `INSERT INTO kategori (nama, deskripsi, icon)
                 VALUES (?, ?, ?)`,
                [nama, deskripsi || null, icon || null]
            );
            
            return await Kategori.findById(result.insertId);
        } catch (error) {
            console.error('Error creating kategori:', error);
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
            if (this.deskripsi !== undefined) {
                updates.push('deskripsi = ?');
                params.push(this.deskripsi);
            }
            if (this.icon !== undefined) {
                updates.push('icon = ?');
                params.push(this.icon);
            }

            if (updates.length === 0) return false;

            params.push(this.id);
            await pool.query(
                `UPDATE kategori SET ${updates.join(', ')} WHERE id = ?`,
                params
            );
            
            return true;
        } catch (error) {
            console.error('Error updating kategori:', error);
            throw error;
        }
    }

    // Delete
    async delete() {
        try {
            const [result] = await pool.query(
                'DELETE FROM kategori WHERE id = ?',
                [this.id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Error deleting kategori:', error);
            throw error;
        }
    }

    // Get documents in this kategori
    async getDocuments() {
        try {
            const [rows] = await pool.query(
                `SELECT d.*, s.nama as semester_nama, mk.nama as mata_kuliah_nama,
                        dos.nama_lengkap as dosen_nama
                 FROM dokumen d
                 LEFT JOIN semester s ON d.semester_id = s.id
                 LEFT JOIN mata_kuliah mk ON d.mata_kuliah_id = mk.id
                 LEFT JOIN dosen dos ON d.dosen_id = dos.id
                 WHERE d.kategori_id = ?
                 ORDER BY d.upload_date DESC`,
                [this.id]
            );
            return rows;
        } catch (error) {
            console.error('Error getting kategori documents:', error);
            throw error;
        }
    }

    // To JSON
    toJSON() {
        return {
            id: this.id,
            nama: this.nama,
            deskripsi: this.deskripsi,
            icon: this.icon,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = Kategori;