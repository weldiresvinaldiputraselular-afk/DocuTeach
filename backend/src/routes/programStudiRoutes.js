const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth');
const { checkRole } = require('../middlewares/role');
const pool = require('../config/database');

// Get all program studi
router.get('/', authenticate, async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT ps.*, 
                    d.nama_lengkap as ketua_nama
             FROM program_studi ps
             LEFT JOIN dosen d ON ps.ketua_program_studi_id = d.id
             ORDER BY ps.nama ASC`
        );
        
        res.json({
            success: true,
            data: rows
        });
    } catch (error) {
        console.error('Get program studi error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get program studi'
        });
    }
});

// Get program studi by ID
router.get('/:id', authenticate, async (req, res) => {
    try {
        const { id } = req.params;
        
        const [rows] = await pool.query(
            `SELECT ps.*, 
                    d.nama_lengkap as ketua_nama
             FROM program_studi ps
             LEFT JOIN dosen d ON ps.ketua_program_studi_id = d.id
             WHERE ps.id = ?`,
            [id]
        );
        
        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Program studi not found'
            });
        }
        
        res.json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        console.error('Get program studi error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get program studi'
        });
    }
});

// Create program studi (admin only)
router.post('/', authenticate, checkRole('admin'), async (req, res) => {
    try {
        const { kode, nama, jenjang, akreditasi, ketua_program_studi_id } = req.body;
        
        if (!kode || !nama || !jenjang) {
            return res.status(400).json({
                success: false,
                message: 'Kode, nama, and jenjang are required'
            });
        }
        
        // Check if kode exists
        const [existing] = await pool.query(
            'SELECT id FROM program_studi WHERE kode = ?',
            [kode]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Kode program studi already exists'
            });
        }
        
        const [result] = await pool.query(
            `INSERT INTO program_studi (kode, nama, jenjang, akreditasi, ketua_program_studi_id)
             VALUES (?, ?, ?, ?, ?)`,
            [kode, nama, jenjang, akreditasi || null, ketua_program_studi_id || null]
        );
        
        res.status(201).json({
            success: true,
            message: 'Program studi created successfully',
            data: { id: result.insertId, kode, nama }
        });
    } catch (error) {
        console.error('Create program studi error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create program studi'
        });
    }
});

// Update program studi (admin only)
router.put('/:id', authenticate, checkRole('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { kode, nama, jenjang, akreditasi, ketua_program_studi_id } = req.body;
        
        const [existing] = await pool.query('SELECT id FROM program_studi WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Program studi not found'
            });
        }
        
        await pool.query(
            `UPDATE program_studi SET
                kode = COALESCE(?, kode),
                nama = COALESCE(?, nama),
                jenjang = COALESCE(?, jenjang),
                akreditasi = COALESCE(?, akreditasi),
                ketua_program_studi_id = COALESCE(?, ketua_program_studi_id)
             WHERE id = ?`,
            [kode || null, nama || null, jenjang || null, akreditasi || null, 
             ketua_program_studi_id || null, id]
        );
        
        res.json({
            success: true,
            message: 'Program studi updated successfully'
        });
    } catch (error) {
        console.error('Update program studi error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update program studi'
        });
    }
});

// Delete program studi (admin only)
router.delete('/:id', authenticate, checkRole('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if has mata kuliah
        const [mataKuliah] = await pool.query(
            'SELECT COUNT(*) as count FROM mata_kuliah WHERE program_studi_id = ?',
            [id]
        );
        
        if (mataKuliah[0].count > 0) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete program studi with existing mata kuliah'
            });
        }
        
        const [result] = await pool.query('DELETE FROM program_studi WHERE id = ?', [id]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Program studi not found'
            });
        }
        
        res.json({
            success: true,
            message: 'Program studi deleted successfully'
        });
    } catch (error) {
        console.error('Delete program studi error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete program studi'
        });
    }
});

module.exports = router;