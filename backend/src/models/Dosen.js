const pool = require('../config/database');
const User = require('./User');

class Dosen {
    constructor(data = {}) {
        this.id = data.id || null;
        this.user_id = data.user_id || null;
        this.nidn = data.nidn || '';
        this.nama_lengkap = data.nama_lengkap || '';
        this.gelar_depan = data.gelar_depan || null;
        this.gelar_belakang = data.gelar_belakang || null;
        this.no_telepon = data.no_telepon || null;
        this.email = data.email || '';
        this.alamat = data.alamat || null;
        this.foto_profile = data.foto_profile || null;
        this.program_studi_id = data.program_studi_id || null;
        this.status = data.status || 'aktif';
        this.created_at = data.created_at || null;
        this.updated_at = data.updated_at || null;
    }

    // Find dosen by ID
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                `SELECT d.*, u.username, u.email as user_email, u.is_active, u.last_login,
                        ps.nama as program_studi_nama
                 FROM dosen d
                 JOIN users u ON d.user_id = u.id
                 LEFT JOIN program_studi ps ON d.program_studi_id = ps.id
                 WHERE d.id = ?`,
                [id]
            );
            return rows.length > 0 ? new Dosen(rows[0]) : null;
        } catch (error) {
            console.error('Error finding dosen by ID:', error);
            throw error;
        }
    }

    // Find dosen by user ID
    static async findByUserId(userId) {
        try {
            const [rows] = await pool.query(
                `SELECT d.*, u.username, u.email as user_email, u.is_active, u.last_login,
                        ps.nama as program_studi_nama
                 FROM dosen d
                 JOIN users u ON d.user_id = u.id
                 LEFT JOIN program_studi ps ON d.program_studi_id = ps.id
                 WHERE d.user_id = ?`,
                [userId]
            );
            return rows.length > 0 ? new Dosen(rows[0]) : null;
        } catch (error) {
            console.error('Error finding dosen by user ID:', error);
            throw error;
        }
    }

    // Find dosen by NIDN
    static async findByNIDN(nidn) {
        try {
            const [rows] = await pool.query(
                `SELECT d.*, u.username, u.email as user_email, u.is_active, u.last_login,
                        ps.nama as program_studi_nama
                 FROM dosen d
                 JOIN users u ON d.user_id = u.id
                 LEFT JOIN program_studi ps ON d.program_studi_id = ps.id
                 WHERE d.nidn = ?`,
                [nidn]
            );
            return rows.length > 0 ? new Dosen(rows[0]) : null;
        } catch (error) {
            console.error('Error finding dosen by NIDN:', error);
            throw error;
        }
    }

    // Get all dosen with pagination
    static async findAll(options = {}) {
        try {
            const { page = 1, limit = 10, search = '', program_studi_id = '' } = options;
            const offset = (page - 1) * limit;
            
            let query = `
                SELECT d.*, u.username, u.email as user_email, u.is_active, u.last_login,
                       ps.nama as program_studi_nama,
                       (SELECT COUNT(*) FROM dokumen WHERE dosen_id = d.id) as total_dokumen
                FROM dosen d
                JOIN users u ON d.user_id = u.id
                LEFT JOIN program_studi ps ON d.program_studi_id = ps.id
                WHERE 1=1
            `;
            const params = [];

            if (search) {
                query += ' AND (d.nama_lengkap LIKE ? OR d.nidn LIKE ? OR u.username LIKE ?)';
                params.push(`%${search}%`, `%${search}%`, `%${search}%`);
            }

            if (program_studi_id) {
                query += ' AND d.program_studi_id = ?';
                params.push(program_studi_id);
            }

            // Count total
            const countQuery = query.replace(
                /SELECT .* FROM/,
                'SELECT COUNT(*) as total FROM'
            );
            const [countRows] = await pool.query(countQuery, params);
            const total = countRows[0].total;

            query += ' ORDER BY d.nama_lengkap ASC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), parseInt(offset));

            const [rows] = await pool.query(query, params);
            
            return {
                data: rows.map(row => new Dosen(row)),
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / limit)
                }
            };
        } catch (error) {
            console.error('Error finding all dosen:', error);
            throw error;
        }
    }

    // Create new dosen with user
    static async create(dosenData) {
        try {
            const {
                username, email, password,
                nidn, nama_lengkap, gelar_depan, gelar_belakang,
                no_telepon, alamat, program_studi_id, status
            } = dosenData;

            const connection = await pool.getConnection();
            await connection.beginTransaction();

            try {
                // Create user first
                const userData = {
                    username,
                    email,
                    password,
                    role: 'dosen'
                };
                
                const user = await User.create(userData);
                
                // Create dosen
                const [result] = await connection.query(
                    `INSERT INTO dosen 
                     (user_id, nidn, nama_lengkap, gelar_depan, gelar_belakang,
                      no_telepon, alamat, program_studi_id, status)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        user.id, nidn, nama_lengkap, gelar_depan || null,
                        gelar_belakang || null, no_telepon || null, alamat || null,
                        program_studi_id || null, status || 'aktif'
                    ]
                );

                await connection.commit();
                return await Dosen.findById(result.insertId);
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }
        } catch (error) {
            console.error('Error creating dosen:', error);
            throw error;
        }
    }

    // Update dosen
    async update() {
        try {
            const updates = [];
            const params = [];

            if (this.nidn) {
                updates.push('nidn = ?');
                params.push(this.nidn);
            }
            if (this.nama_lengkap) {
                updates.push('nama_lengkap = ?');
                params.push(this.nama_lengkap);
            }
            if (this.gelar_depan !== undefined) {
                updates.push('gelar_depan = ?');
                params.push(this.gelar_depan);
            }
            if (this.gelar_belakang !== undefined) {
                updates.push('gelar_belakang = ?');
                params.push(this.gelar_belakang);
            }
            if (this.no_telepon !== undefined) {
                updates.push('no_telepon = ?');
                params.push(this.no_telepon);
            }
            if (this.alamat !== undefined) {
                updates.push('alamat = ?');
                params.push(this.alamat);
            }
            if (this.program_studi_id !== undefined) {
                updates.push('program_studi_id = ?');
                params.push(this.program_studi_id);
            }
            if (this.status) {
                updates.push('status = ?');
                params.push(this.status);
            }
            if (this.foto_profile !== undefined) {
                updates.push('foto_profile = ?');
                params.push(this.foto_profile);
            }

            if (updates.length === 0) return false;

            params.push(this.id);
            await pool.query(
                `UPDATE dosen SET ${updates.join(', ')} WHERE id = ?`,
                params
            );
            
            return true;
        } catch (error) {
            console.error('Error updating dosen:', error);
            throw error;
        }
    }

    // Delete dosen (and user)
    async delete() {
        try {
            const connection = await pool.getConnection();
            await connection.beginTransaction();

            try {
                // Delete dosen
                await connection.query('DELETE FROM dosen WHERE id = ?', [this.id]);
                
                // Delete user
                await connection.query('DELETE FROM users WHERE id = ?', [this.user_id]);
                
                await connection.commit();
                return true;
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }
        } catch (error) {
            console.error('Error deleting dosen:', error);
            throw error;
        }
    }

    // Get documents by this dosen
    async getDocuments() {
        try {
            const [rows] = await pool.query(
                `SELECT d.*, k.nama as kategori_nama, s.nama as semester_nama,
                        mk.nama as mata_kuliah_nama
                 FROM dokumen d
                 LEFT JOIN kategori k ON d.kategori_id = k.id
                 LEFT JOIN semester s ON d.semester_id = s.id
                 LEFT JOIN mata_kuliah mk ON d.mata_kuliah_id = mk.id
                 WHERE d.dosen_id = ?
                 ORDER BY d.upload_date DESC`,
                [this.id]
            );
            return rows;
        } catch (error) {
            console.error('Error getting dosen documents:', error);
            throw error;
        }
    }

    // Get user object
    async getUser() {
        return await User.findById(this.user_id);
    }

    // To JSON
    toJSON() {
        return {
            id: this.id,
            user_id: this.user_id,
            nidn: this.nidn,
            nama_lengkap: this.nama_lengkap,
            gelar_depan: this.gelar_depan,
            gelar_belakang: this.gelar_belakang,
            no_telepon: this.no_telepon,
            email: this.email,
            alamat: this.alamat,
            foto_profile: this.foto_profile,
            program_studi_id: this.program_studi_id,
            status: this.status,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = Dosen;