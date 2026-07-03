const pool = require('../config/database');
const { hashPassword } = require('../config/auth');
const fileUtils = require('../utils/fileUtils');

const getUsers = async (req, res) => {
    try {
        const { page = 1, limit = 10, search, role } = req.query;
        const offset = (page - 1) * limit;
        
        let query = `
            SELECT u.*, r.name as role_name,
                   d.id as dosen_id, d.nama_lengkap as dosen_nama
            FROM users u
            LEFT JOIN roles r ON u.role = r.name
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
        
        // Get paginated results
        query += ' ORDER BY u.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));
        
        const [rows] = await pool.query(query, params);
        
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
        console.error('Get users error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get users'
        });
    }
};

const getUserById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const [rows] = await pool.query(
            `SELECT u.*, r.name as role_name,
                    d.id as dosen_id, d.nidn, d.nama_lengkap, d.gelar_depan, d.gelar_belakang,
                    d.no_telepon, d.alamat, d.foto_profile, d.program_studi_id, d.status as dosen_status,
                    ps.nama as program_studi_nama
             FROM users u
             LEFT JOIN roles r ON u.role = r.name
             LEFT JOIN dosen d ON u.id = d.user_id
             LEFT JOIN program_studi ps ON d.program_studi_id = ps.id
             WHERE u.id = ?`,
            [id]
        );
        
        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        
        res.json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get user'
        });
    }
};

const createUser = async (req, res) => {
    try {
        const { username, email, password, role, dosen_data } = req.body;
        
        if (!username || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Username, email, and password are required'
            });
        }
        
        const [existing] = await pool.query(
            'SELECT id FROM users WHERE username = ? OR email = ?',
            [username, email]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Username or email already exists'
            });
        }
        
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        
        try {
            const hashedPassword = await hashPassword(password);
            
            const [roleRows] = await connection.query(
                'SELECT id FROM roles WHERE name = ?',
                [role || 'dosen']
            );
            const roleId = roleRows.length > 0 ? roleRows[0].id : null;
            
            const [userResult] = await connection.query(
                'INSERT INTO users (username, email, password_hash, role, role_id) VALUES (?, ?, ?, ?, ?)',
                [username, email, hashedPassword, role || 'dosen', roleId]
            );
            
            const userId = userResult.insertId;
            
            if ((role === 'dosen' || !role) && dosen_data) {
                await connection.query(
                    `INSERT INTO dosen 
                     (user_id, nidn, nama_lengkap, gelar_depan, gelar_belakang, 
                      no_telepon, email, program_studi_id, status)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        userId,
                        dosen_data.nidn,
                        dosen_data.nama_lengkap,
                        dosen_data.gelar_depan || null,
                        dosen_data.gelar_belakang || null,
                        dosen_data.no_telepon || null,
                        dosen_data.email || email,
                        dosen_data.program_studi_id || null,
                        dosen_data.status || 'aktif'
                    ]
                );
            }
            
            await connection.commit();
            
            res.status(201).json({
                success: true,
                message: 'User created successfully',
                data: { id: userId, username, email, role: role || 'dosen' }
            });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('Create user error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create user'
        });
    }
};

const updateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const { username, email, password, role, is_active, dosen_data } = req.body;
        
        const [userRows] = await pool.query('SELECT * FROM users WHERE id = ?', [id]);
        if (userRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        
        try {
            let userUpdates = [];
            let userParams = [];
            
            if (username) {
                userUpdates.push('username = ?');
                userParams.push(username);
            }
            if (email) {
                userUpdates.push('email = ?');
                userParams.push(email);
            }
            if (password) {
                const hashedPassword = await hashPassword(password);
                userUpdates.push('password_hash = ?');
                userParams.push(hashedPassword);
            }
            if (role) {
                userUpdates.push('role = ?');
                userParams.push(role);
            }
            if (is_active !== undefined) {
                userUpdates.push('is_active = ?');
                userParams.push(is_active === 'true' || is_active === 1);
            }
            
            if (userUpdates.length > 0) {
                userParams.push(id);
                await connection.query(
                    `UPDATE users SET ${userUpdates.join(', ')} WHERE id = ?`,
                    userParams
                );
            }
            
            if (dosen_data) {
                await connection.query(
                    `UPDATE dosen SET
                        nidn = COALESCE(?, nidn),
                        nama_lengkap = COALESCE(?, nama_lengkap),
                        gelar_depan = COALESCE(?, gelar_depan),
                        gelar_belakang = COALESCE(?, gelar_belakang),
                        no_telepon = COALESCE(?, no_telepon),
                        email = COALESCE(?, email),
                        program_studi_id = COALESCE(?, program_studi_id),
                        status = COALESCE(?, status)
                     WHERE user_id = ?`,
                    [
                        dosen_data.nidn || null,
                        dosen_data.nama_lengkap || null,
                        dosen_data.gelar_depan || null,
                        dosen_data.gelar_belakang || null,
                        dosen_data.no_telepon || null,
                        dosen_data.email || null,
                        dosen_data.program_studi_id || null,
                        dosen_data.status || null,
                        id
                    ]
                );
            }
            
            await connection.commit();
            
            res.json({
                success: true,
                message: 'User updated successfully'
            });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('Update user error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update user'
        });
    }
};

const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        
        const [userRows] = await pool.query('SELECT id FROM users WHERE id = ?', [id]);
        if (userRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        
        if (parseInt(id) === req.user.userId) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete your own account'
            });
        }
        
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        
        try {
            await connection.query('DELETE FROM dosen WHERE user_id = ?', [id]);
            await connection.query('DELETE FROM users WHERE id = ?', [id]);
            
            await connection.commit();
            
            res.json({
                success: true,
                message: 'User deleted successfully'
            });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete user'
        });
    }
};

module.exports = {
    getUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser
};