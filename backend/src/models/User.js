const pool = require('../config/database');
const { hashPassword, comparePassword } = require('../config/auth');

class User {
    constructor(data = {}) {
        this.id = data.id || null;
        this.username = data.username || '';
        this.email = data.email || '';
        this.password_hash = data.password_hash || '';
        this.role = data.role || 'dosen';
        this.role_id = data.role_id || null;
        this.is_active = data.is_active !== undefined ? data.is_active : true;
        this.last_login = data.last_login || null;
        this.created_at = data.created_at || null;
        this.updated_at = data.updated_at || null;
    }

    // Find user by ID
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                `SELECT u.*, r.name as role_name 
                 FROM users u
                 LEFT JOIN roles r ON u.role_id = r.id
                 WHERE u.id = ?`,
                [id]
            );
            return rows.length > 0 ? new User(rows[0]) : null;
        } catch (error) {
            console.error('Error finding user by ID:', error);
            throw error;
        }
    }

    // Find user by username
    static async findByUsername(username) {
        try {
            const [rows] = await pool.query(
                `SELECT u.*, r.name as role_name 
                 FROM users u
                 LEFT JOIN roles r ON u.role_id = r.id
                 WHERE u.username = ?`,
                [username]
            );
            return rows.length > 0 ? new User(rows[0]) : null;
        } catch (error) {
            console.error('Error finding user by username:', error);
            throw error;
        }
    }

    // Find user by email
    static async findByEmail(email) {
        try {
            const [rows] = await pool.query(
                `SELECT u.*, r.name as role_name 
                 FROM users u
                 LEFT JOIN roles r ON u.role_id = r.id
                 WHERE u.email = ?`,
                [email]
            );
            return rows.length > 0 ? new User(rows[0]) : null;
        } catch (error) {
            console.error('Error finding user by email:', error);
            throw error;
        }
    }

    // Get all users with pagination
    static async findAll(options = {}) {
        try {
            const { page = 1, limit = 10, search = '', role = '' } = options;
            const offset = (page - 1) * limit;
            
            let query = `
                SELECT u.*, r.name as role_name,
                       d.id as dosen_id, d.nama_lengkap as dosen_nama
                FROM users u
                LEFT JOIN roles r ON u.role_id = r.id
                LEFT JOIN dosen d ON u.id = d.user_id
                WHERE 1=1
            `;
            const params = [];

            if (search) {
                query += ' AND (u.username LIKE ? OR u.email LIKE ?)';
                params.push(`%${search}%`, `%${search}%`);
            }

            if (role) {
                query += ' AND u.role = ?';
                params.push(role);
            }

            // Count total
            const countQuery = query.replace(
                /SELECT .* FROM/,
                'SELECT COUNT(*) as total FROM'
            );
            const [countRows] = await pool.query(countQuery, params);
            const total = countRows[0].total;

            query += ' ORDER BY u.created_at DESC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), parseInt(offset));

            const [rows] = await pool.query(query, params);
            
            return {
                data: rows.map(row => new User(row)),
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / limit)
                }
            };
        } catch (error) {
            console.error('Error finding all users:', error);
            throw error;
        }
    }

    // Create new user
    static async create(userData) {
        try {
            const { username, email, password, role, role_id } = userData;
            
            // Hash password
            const hashedPassword = await hashPassword(password);
            
            const [result] = await pool.query(
                `INSERT INTO users (username, email, password_hash, role, role_id, is_active)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [username, email, hashedPassword, role || 'dosen', role_id || null, true]
            );
            
            return await User.findById(result.insertId);
        } catch (error) {
            console.error('Error creating user:', error);
            throw error;
        }
    }

    // Update user
    async update() {
        try {
            const updates = [];
            const params = [];

            if (this.username) {
                updates.push('username = ?');
                params.push(this.username);
            }
            if (this.email) {
                updates.push('email = ?');
                params.push(this.email);
            }
            if (this.password_hash) {
                updates.push('password_hash = ?');
                params.push(this.password_hash);
            }
            if (this.role !== undefined) {
                updates.push('role = ?');
                params.push(this.role);
            }
            if (this.role_id !== undefined) {
                updates.push('role_id = ?');
                params.push(this.role_id);
            }
            if (this.is_active !== undefined) {
                updates.push('is_active = ?');
                params.push(this.is_active);
            }

            if (updates.length === 0) return false;

            params.push(this.id);
            await pool.query(
                `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
                params
            );
            
            return true;
        } catch (error) {
            console.error('Error updating user:', error);
            throw error;
        }
    }

    // Delete user
    async delete() {
        try {
            const connection = await pool.getConnection();
            await connection.beginTransaction();

            try {
                // Delete dosen record if exists
                await connection.query('DELETE FROM dosen WHERE user_id = ?', [this.id]);
                
                // Delete user
                const [result] = await connection.query(
                    'DELETE FROM users WHERE id = ?',
                    [this.id]
                );
                
                await connection.commit();
                return result.affectedRows > 0;
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }
        } catch (error) {
            console.error('Error deleting user:', error);
            throw error;
        }
    }

    // Verify password
    async verifyPassword(password) {
        return await comparePassword(password, this.password_hash);
    }

    // Update last login
    async updateLastLogin() {
        try {
            await pool.query(
                'UPDATE users SET last_login = NOW() WHERE id = ?',
                [this.id]
            );
            this.last_login = new Date();
            return true;
        } catch (error) {
            console.error('Error updating last login:', error);
            throw error;
        }
    }

    // Get user's dosen profile
    async getDosenProfile() {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM dosen WHERE user_id = ?',
                [this.id]
            );
            return rows.length > 0 ? rows[0] : null;
        } catch (error) {
            console.error('Error getting dosen profile:', error);
            throw error;
        }
    }

    // Check if user has permission
    async hasPermission(resource, action) {
        try {
            if (this.role === 'admin') return true;
            
            const [rows] = await pool.query(
                `SELECT COUNT(*) as count 
                 FROM users u
                 JOIN role_permissions rp ON u.role_id = rp.role_id
                 JOIN permissions p ON rp.permission_id = p.id
                 WHERE u.id = ? AND p.resource = ? AND p.action = ?`,
                [this.id, resource, action]
            );
            
            return rows[0].count > 0;
        } catch (error) {
            console.error('Error checking permission:', error);
            return false;
        }
    }

    // To JSON
    toJSON() {
        return {
            id: this.id,
            username: this.username,
            email: this.email,
            role: this.role,
            is_active: this.is_active,
            last_login: this.last_login,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = User;