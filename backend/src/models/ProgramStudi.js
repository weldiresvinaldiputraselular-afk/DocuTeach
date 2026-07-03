const pool = require('../config/database');

class ProgramStudi {
    constructor(data = {}) {
        this.id = data.id || null;
        this.kode = data.kode || '';
        this.nama = data.nama || '';
        this.jenjang = data.jenjang || 'S1';
        this.akreditasi = data.akreditasi || null;
        this.ketua_program_studi_id = data.ketua_program_studi_id || null;
        this.created_at = data.created_at || null;
        this.updated_at = data.updated_at || null;
    }

    // Find by ID
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                `SELECT ps.*, d.nama_lengkap as ketua_nama
                 FROM program_studi ps
                 LEFT JOIN dosen d ON ps.ketua_program_studi_id = d.id
                 WHERE ps.id = ?`,
                [id]
            );
            return rows.length > 0 ? new ProgramStudi(rows[0]) : null;
        } catch (error) {
            console.error('Error finding program studi:', error);
            throw error;
        }
    }

    // Find by kode
    static async findByKode(kode) {
        try {
            const [rows] = await pool.query(
                `SELECT ps.*, d.nama_lengkap as ketua_nama
                 FROM program_studi ps
                 LEFT JOIN dosen d ON ps.ketua_program_studi_id = d.id
                 WHERE ps.kode = ?`,
                [kode]
            );
            return rows.length > 0 ? new ProgramStudi(rows[0]) : null;
        } catch (error) {
            console.error('Error finding program studi by kode:', error);
            throw error;
        }
    }

    // Get all
    static async findAll() {
        try {
            const [rows] = await pool.query(
                `SELECT ps.*, d.nama_lengkap as ketua_nama,
                        (SELECT COUNT(*) FROM dosen WHERE program_studi_id = ps.id) as total_dosen,
                        (SELECT COUNT(*) FROM mata_kuliah WHERE program_studi_id = ps.id) as total_matakuliah
                 FROM program_studi ps
                 LEFT JOIN dosen d ON ps.ketua_program_studi_id = d.id
                 ORDER BY ps.nama ASC`
            );
            return rows.map(row => new ProgramStudi(row));
        } catch (error) {
            console.error('Error finding all program studi:', error);
            throw error;
        }
    }

    // Create
    static async create(data) {
        try {
            const { kode, nama, jenjang, akreditasi, ketua_program_studi_id } = data;
            
            const [result] = await pool.query(
                `INSERT INTO program_studi (kode, nama, jenjang, akreditasi, ketua_program_studi_id)
                 VALUES (?, ?, ?, ?, ?)`,
                [kode, nama, jenjang, akreditasi || null, ketua_program_studi_id || null]
            );
            
            return await ProgramStudi.findById(result.insertId);
        } catch (error) {
            console.error('Error creating program studi:', error);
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
            if (this.jenjang) {
                updates.push('jenjang = ?');
                params.push(this.jenjang);
            }
            if (this.akreditasi !== undefined) {
                updates.push('akreditasi = ?');
                params.push(this.akreditasi);
            }
            if (this.ketua_program_studi_id !== undefined) {
                updates.push('ketua_program_studi_id = ?');
                params.push(this.ketua_program_studi_id);
            }

            if (updates.length === 0) return false;

            params.push(this.id);
            await pool.query(
                `UPDATE program_studi SET ${updates.join(', ')} WHERE id = ?`,
                params
            );
            
            return true;
        } catch (error) {
            console.error('Error updating program studi:', error);
            throw error;
        }
    }

    // Delete
    async delete() {
        try {
            const [result] = await pool.query(
                'DELETE FROM program_studi WHERE id = ?',
                [this.id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Error deleting program studi:', error);
            throw error;
        }
    }

    // Get dosen in this program
    async getDosen() {
        try {
            const [rows] = await pool.query(
                `SELECT d.*, u.username, u.email as user_email
                 FROM dosen d
                 JOIN users u ON d.user_id = u.id
                 WHERE d.program_studi_id = ?
                 ORDER BY d.nama_lengkap ASC`,
                [this.id]
            );
            return rows;
        } catch (error) {
            console.error('Error getting dosen in program:', error);
            throw error;
        }
    }

    // Get mata kuliah in this program
    async getMataKuliah() {
        try {
            const [rows] = await pool.query(
                `SELECT mk.*, dos.nama_lengkap as dosen_pengampu_nama
                 FROM mata_kuliah mk
                 LEFT JOIN dosen dos ON mk.dosen_pengampu_id = dos.id
                 WHERE mk.program_studi_id = ?
                 ORDER BY mk.semester ASC, mk.nama ASC`,
                [this.id]
            );
            return rows;
        } catch (error) {
            console.error('Error getting mata kuliah in program:', error);
            throw error;
        }
    }

    // To JSON
    toJSON() {
        return {
            id: this.id,
            kode: this.kode,
            nama: this.nama,
            jenjang: this.jenjang,
            akreditasi: this.akreditasi,
            ketua_program_studi_id: this.ketua_program_studi_id,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = ProgramStudi;