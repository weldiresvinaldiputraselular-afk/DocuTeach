const pool = require('../config/database');

const getMataKuliah = async (req, res) => {
    try {
        const { page = 1, limit = 10, search, program_studi_id } = req.query;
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
        console.error('Get mata kuliah error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get mata kuliah list'
        });
    }
};

const getMataKuliahById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const [rows] = await pool.query(
            `SELECT mk.*, ps.nama as program_studi_nama,
                    d.nama_lengkap as dosen_pengampu_nama
             FROM mata_kuliah mk
             LEFT JOIN program_studi ps ON mk.program_studi_id = ps.id
             LEFT JOIN dosen d ON mk.dosen_pengampu_id = d.id
             WHERE mk.id = ?`,
            [id]
        );
        
        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Mata kuliah not found'
            });
        }
        
        res.json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        console.error('Get mata kuliah error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get mata kuliah'
        });
    }
};

const createMataKuliah = async (req, res) => {
    try {
        const { kode, nama, sks, semester, program_studi_id, dosen_pengampu_id, deskripsi } = req.body;
        
        if (!kode || !nama || !sks || !semester) {
            return res.status(400).json({
                success: false,
                message: 'Kode, nama, SKS, and semester are required'
            });
        }
        
        // Check if kode exists
        const [existing] = await pool.query(
            'SELECT id FROM mata_kuliah WHERE kode = ?',
            [kode]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Kode mata kuliah already exists'
            });
        }
        
        const [result] = await pool.query(
            `INSERT INTO mata_kuliah 
             (kode, nama, sks, semester, program_studi_id, dosen_pengampu_id, deskripsi)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [kode, nama, sks, semester, program_studi_id || null, dosen_pengampu_id || null, deskripsi || null]
        );
        
        res.status(201).json({
            success: true,
            message: 'Mata kuliah created successfully',
            data: { id: result.insertId, kode, nama }
        });
    } catch (error) {
        console.error('Create mata kuliah error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create mata kuliah'
        });
    }
};

const updateMataKuliah = async (req, res) => {
    try {
        const { id } = req.params;
        const { kode, nama, sks, semester, program_studi_id, dosen_pengampu_id, deskripsi } = req.body;
        
        // Check if exists
        const [existing] = await pool.query('SELECT id FROM mata_kuliah WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Mata kuliah not found'
            });
        }
        
        // Check kode uniqueness
        if (kode) {
            const [duplicate] = await pool.query(
                'SELECT id FROM mata_kuliah WHERE kode = ? AND id != ?',
                [kode, id]
            );
            if (duplicate.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Kode mata kuliah already exists'
                });
            }
        }
        
        await pool.query(
            `UPDATE mata_kuliah SET
                kode = COALESCE(?, kode),
                nama = COALESCE(?, nama),
                sks = COALESCE(?, sks),
                semester = COALESCE(?, semester),
                program_studi_id = COALESCE(?, program_studi_id),
                dosen_pengampu_id = COALESCE(?, dosen_pengampu_id),
                deskripsi = COALESCE(?, deskripsi)
             WHERE id = ?`,
            [kode || null, nama || null, sks || null, semester || null,
             program_studi_id || null, dosen_pengampu_id || null, deskripsi || null, id]
        );
        
        res.json({
            success: true,
            message: 'Mata kuliah updated successfully'
        });
    } catch (error) {
        console.error('Update mata kuliah error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update mata kuliah'
        });
    }
};

const deleteMataKuliah = async (req, res) => {
    try {
        const { id } = req.params;
        
        const [result] = await pool.query('DELETE FROM mata_kuliah WHERE id = ?', [id]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Mata kuliah not found'
            });
        }
        
        res.json({
            success: true,
            message: 'Mata kuliah deleted successfully'
        });
    } catch (error) {
        console.error('Delete mata kuliah error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete mata kuliah'
        });
    }
};

module.exports = {
    getMataKuliah,
    getMataKuliahById,
    createMataKuliah,
    updateMataKuliah,
    deleteMataKuliah
};