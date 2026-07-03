const pool = require('../config/database');
const { hashPassword } = require('../config/auth');

const getDosen = async (req, res) => {
    try {
        const { page = 1, limit = 10, search, program_studi_id } = req.query;
        const offset = (page - 1) * limit;
        
        console.log('📥 Fetching dosen data...');
        console.log('📊 Page:', page, 'Limit:', limit);
        
        // Query sederhana dulu untuk test
        let query = `
            SELECT 
                d.*, 
                u.username, 
                u.email as user_email, 
                u.is_active, 
                u.last_login,
                ps.nama as program_studi_nama
            FROM dosen d
            LEFT JOIN users u ON d.user_id = u.id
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
        
        console.log('📊 Count query:', countQuery);
        console.log('📊 Count params:', params);
        
        let total = 0;
        try {
            const [countRows] = await pool.query(countQuery, params);
            total = countRows[0].total;
            console.log('📊 Total count:', total);
        } catch (countError) {
            console.error('❌ Count query error:', countError);
            // Jika error di count, lanjutkan dengan total 0
        }

        query += ' ORDER BY d.id DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        console.log('📊 Main query:', query);
        console.log('📊 Main params:', params);
        
        let rows = [];
        try {
            const [result] = await pool.query(query, params);
            rows = result;
            console.log('✅ Dosen data fetched:', rows.length);
        } catch (queryError) {
            console.error('❌ Main query error:', queryError);
            // Jika error di main query, coba query sederhana
            console.log('🔄 Trying simple query...');
            const simpleQuery = `
                SELECT d.*, u.username, u.email as user_email 
                FROM dosen d
                LEFT JOIN users u ON d.user_id = u.id
                LIMIT ? OFFSET ?
            `;
            const [simpleResult] = await pool.query(simpleQuery, [parseInt(limit), parseInt(offset)]);
            rows = simpleResult;
            console.log('✅ Simple query result:', rows.length);
        }
        
        res.json({
            success: true,
            data: rows,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: total || rows.length,
                totalPages: Math.ceil((total || rows.length) / limit)
            }
        });
    } catch (error) {
        console.error('❌ Get dosen error:', error);
        console.error('❌ Error stack:', error.stack);
        
        // Coba query paling sederhana
        try {
            console.log('🔄 Trying fallback query...');
            const [rows] = await pool.query('SELECT * FROM dosen LIMIT 10');
            console.log('✅ Fallback query result:', rows.length);
            return res.json({
                success: true,
                data: rows,
                pagination: {
                    page: 1,
                    limit: 10,
                    total: rows.length,
                    totalPages: 1
                }
            });
        } catch (fallbackError) {
            console.error('❌ Fallback query error:', fallbackError);
        }
        
        res.status(500).json({
            success: false,
            message: 'Failed to get dosen list',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

const getDosenById = async (req, res) => {
    try {
        const { id } = req.params;
        
        console.log('📥 Fetching dosen by ID:', id);
        
        const [rows] = await pool.query(
            `SELECT 
                d.*, 
                u.username, 
                u.email as user_email, 
                u.is_active, 
                u.last_login,
                ps.nama as program_studi_nama
             FROM dosen d
             LEFT JOIN users u ON d.user_id = u.id
             LEFT JOIN program_studi ps ON d.program_studi_id = ps.id
             WHERE d.id = ?`,
            [id]
        );
        
        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Dosen not found'
            });
        }
        
        res.json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        console.error('❌ Get dosen by ID error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get dosen'
        });
    }
};

const createDosen = async (req, res) => {
    try {
        const {
            username, email, password,
            nidn, nama_lengkap, gelar_depan, gelar_belakang,
            no_telepon, alamat, program_studi_id, status
        } = req.body;
        
        console.log('📥 Creating dosen:', { username, email, nidn, nama_lengkap });
        
        if (!username || !email || !password || !nidn || !nama_lengkap) {
            return res.status(400).json({
                success: false,
                message: 'Username, email, password, NIDN, and nama lengkap are required'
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
                ['dosen']
            );
            const roleId = roleRows.length > 0 ? roleRows[0].id : null;
            
            const [userResult] = await connection.query(
                'INSERT INTO users (username, email, password_hash, role, role_id) VALUES (?, ?, ?, ?, ?)',
                [username, email, hashedPassword, 'dosen', roleId]
            );
            
            const userId = userResult.insertId;
            
            await connection.query(
                `INSERT INTO dosen 
                 (user_id, nidn, nama_lengkap, gelar_depan, gelar_belakang,
                  no_telepon, alamat, program_studi_id, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    userId, nidn, nama_lengkap, gelar_depan || null,
                    gelar_belakang || null, no_telepon || null, alamat || null,
                    program_studi_id || null, status || 'aktif'
                ]
            );
            
            await connection.commit();
            
            res.status(201).json({
                success: true,
                message: 'Dosen created successfully',
                data: { id: userId, username, email }
            });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('❌ Create dosen error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create dosen'
        });
    }
};

const updateDosen = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            nidn, nama_lengkap, gelar_depan, gelar_belakang,
            no_telepon, alamat, program_studi_id, status
        } = req.body;
        
        console.log('📥 Updating dosen:', { id, nama_lengkap });
        
        const [dosenRows] = await pool.query('SELECT user_id FROM dosen WHERE id = ?', [id]);
        if (dosenRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Dosen not found'
            });
        }
        
        await pool.query(
            `UPDATE dosen SET
                nidn = COALESCE(?, nidn),
                nama_lengkap = COALESCE(?, nama_lengkap),
                gelar_depan = COALESCE(?, gelar_depan),
                gelar_belakang = COALESCE(?, gelar_belakang),
                no_telepon = COALESCE(?, no_telepon),
                alamat = COALESCE(?, alamat),
                program_studi_id = COALESCE(?, program_studi_id),
                status = COALESCE(?, status)
             WHERE id = ?`,
            [
                nidn || null, nama_lengkap || null, gelar_depan || null,
                gelar_belakang || null, no_telepon || null, alamat || null,
                program_studi_id || null, status || null, id
            ]
        );
        
        res.json({
            success: true,
            message: 'Dosen updated successfully'
        });
    } catch (error) {
        console.error('❌ Update dosen error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update dosen'
        });
    }
};

const deleteDosen = async (req, res) => {
    try {
        const { id } = req.params;
        
        console.log('📥 Deleting dosen:', id);
        
        const [dosenRows] = await pool.query('SELECT user_id FROM dosen WHERE id = ?', [id]);
        if (dosenRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Dosen not found'
            });
        }
        
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        
        try {
            const userId = dosenRows[0].user_id;
            
            await connection.query('DELETE FROM dosen WHERE id = ?', [id]);
            await connection.query('DELETE FROM users WHERE id = ?', [userId]);
            
            await connection.commit();
            
            res.json({
                success: true,
                message: 'Dosen deleted successfully'
            });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('❌ Delete dosen error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete dosen'
        });
    }
};

module.exports = {
    getDosen,
    getDosenById,
    createDosen,
    updateDosen,
    deleteDosen
};