const pool = require('../config/database');
const { generateToken, comparePassword, hashPassword } = require('../config/auth');
const fileUtils = require('../utils/fileUtils');

const login = async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: 'Username and password are required'
            });
        }
        
        const [rows] = await pool.query(
            `SELECT u.*, r.name as role_name 
             FROM users u
             LEFT JOIN roles r ON u.role = r.name
             WHERE u.username = ? AND u.is_active = 1`,
            [username]
        );
        
        if (rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password'
            });
        }
        
        const user = rows[0];
        const isValidPassword = await comparePassword(password, user.password_hash);
        
        if (!isValidPassword) {
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password'
            });
        }
        
        // Update last_login
        await pool.query(
            'UPDATE users SET last_login = NOW() WHERE id = ?',
            [user.id]
        );
        
        const token = generateToken(user.id, user.username, user.role);
        
        res.json({
            success: true,
            message: 'Login successful',
            data: {
                token,
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    role: user.role,
                    last_login: user.last_login
                }
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Login failed',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

const logout = async (req, res) => {
    res.json({
        success: true,
        message: 'Logout successful'
    });
};

const register = async (req, res) => {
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
        
        const hashedPassword = await hashPassword(password);
        
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        
        try {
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
                message: 'User registered successfully',
                data: {
                    id: userId,
                    username,
                    email,
                    role: role || 'dosen'
                }
            });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Registration failed',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

const getProfile = async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT u.id, u.username, u.email, u.role, u.is_active, u.last_login, u.created_at,
                    d.id as dosen_id, d.nidn, d.nama_lengkap, d.gelar_depan, d.gelar_belakang,
                    d.no_telepon, d.alamat, d.foto_profile, d.status as dosen_status,
                    ps.nama as program_studi_nama
             FROM users u
             LEFT JOIN dosen d ON u.id = d.user_id
             LEFT JOIN program_studi ps ON d.program_studi_id = ps.id
             WHERE u.id = ?`,
            [req.user.userId]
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
        console.error('Get profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get profile'
        });
    }
};

const updateProfile = async (req, res) => {
    try {
        const { username, email, password, current_password } = req.body;
        const userId = req.user.userId;
        
        if (password) {
            if (!current_password) {
                return res.status(400).json({
                    success: false,
                    message: 'Current password is required to change password'
                });
            }
            
            const [userRows] = await pool.query(
                'SELECT password_hash FROM users WHERE id = ?',
                [userId]
            );
            
            const isValid = await comparePassword(current_password, userRows[0].password_hash);
            if (!isValid) {
                return res.status(401).json({
                    success: false,
                    message: 'Current password is incorrect'
                });
            }
        }
        
        let updates = [];
        let params = [];
        
        if (username) {
            updates.push('username = ?');
            params.push(username);
        }
        if (email) {
            updates.push('email = ?');
            params.push(email);
        }
        if (password) {
            const hashedPassword = await hashPassword(password);
            updates.push('password_hash = ?');
            params.push(hashedPassword);
        }
        
        if (updates.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No fields to update'
            });
        }
        
        params.push(userId);
        
        await pool.query(
            `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
            params
        );
        
        res.json({
            success: true,
            message: 'Profile updated successfully'
        });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update profile'
        });
    }
};

module.exports = {
    login,
    logout,
    register,
    getProfile,
    updateProfile
};