const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth');
const { checkRole } = require('../middlewares/role');
const pool = require('../config/database');

// Get all semesters
router.get('/', authenticate, async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT s.*,
                    (SELECT COUNT(*) FROM dokumen WHERE semester_id = s.id) as total_dokumen
             FROM semester s
             ORDER BY s.tahun_akademik DESC, s.periode DESC`
        );
        
        res.json({
            success: true,
            data: rows
        });
    } catch (error) {
        console.error('Get semesters error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get semesters'
        });
    }
});

// Get active semester
router.get('/active', authenticate, async (req, res) => {
    try {
        const [rows] = await pool.query(
            'SELECT * FROM semester WHERE is_active = 1 LIMIT 1'
        );
        
        res.json({
            success: true,
            data: rows[0] || null
        });
    } catch (error) {
        console.error('Get active semester error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get active semester'
        });
    }
});

// Get semester by ID
router.get('/:id', authenticate, async (req, res) => {
    try {
        const { id } = req.params;
        
        const [rows] = await pool.query(
            `SELECT s.*,
                    (SELECT COUNT(*) FROM dokumen WHERE semester_id = s.id) as total_dokumen
             FROM semester s
             WHERE s.id = ?`,
            [id]
        );
        
        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Semester not found'
            });
        }
        
        res.json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        console.error('Get semester error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get semester'
        });
    }
});

// Create semester (admin only)
router.post('/', authenticate, checkRole('admin'), async (req, res) => {
    try {
        const { nama, tahun_akademik, periode, tanggal_mulai, tanggal_selesai, is_active } = req.body;
        
        if (!nama || !tahun_akademik || !periode || !tanggal_mulai || !tanggal_selesai) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required'
            });
        }
        
        // Check duplicate
        const [existing] = await pool.query(
            'SELECT id FROM semester WHERE tahun_akademik = ? AND periode = ?',
            [tahun_akademik, periode]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Semester with this academic year and period already exists'
            });
        }
        
        // If this semester is active, deactivate others
        if (is_active) {
            await pool.query('UPDATE semester SET is_active = 0');
        }
        
        const [result] = await pool.query(
            `INSERT INTO semester (nama, tahun_akademik, periode, tanggal_mulai, tanggal_selesai, is_active)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [nama, tahun_akademik, periode, tanggal_mulai, tanggal_selesai, is_active || false]
        );
        
        res.status(201).json({
            success: true,
            message: 'Semester created successfully',
            data: { id: result.insertId, nama, tahun_akademik }
        });
    } catch (error) {
        console.error('Create semester error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create semester'
        });
    }
});

// Update semester (admin only)
router.put('/:id', authenticate, checkRole('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { nama, tahun_akademik, periode, tanggal_mulai, tanggal_selesai, is_active } = req.body;
        
        const [existing] = await pool.query('SELECT id FROM semester WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Semester not found'
            });
        }
        
        // If this semester is active, deactivate others
        if (is_active) {
            await pool.query('UPDATE semester SET is_active = 0 WHERE id != ?', [id]);
        }
        
        await pool.query(
            `UPDATE semester SET
                nama = COALESCE(?, nama),
                tahun_akademik = COALESCE(?, tahun_akademik),
                periode = COALESCE(?, periode),
                tanggal_mulai = COALESCE(?, tanggal_mulai),
                tanggal_selesai = COALESCE(?, tanggal_selesai),
                is_active = COALESCE(?, is_active)
             WHERE id = ?`,
            [nama || null, tahun_akademik || null, periode || null, 
             tanggal_mulai || null, tanggal_selesai || null, is_active || null, id]
        );
        
        res.json({
            success: true,
            message: 'Semester updated successfully'
        });
    } catch (error) {
        console.error('Update semester error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update semester'
        });
    }
});

// Delete semester (admin only)
router.delete('/:id', authenticate, checkRole('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if has documents
        const [documents] = await pool.query(
            'SELECT COUNT(*) as count FROM dokumen WHERE semester_id = ?',
            [id]
        );
        
        if (documents[0].count > 0) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete semester with existing documents'
            });
        }
        
        const [result] = await pool.query('DELETE FROM semester WHERE id = ?', [id]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Semester not found'
            });
        }
        
        res.json({
            success: true,
            message: 'Semester deleted successfully'
        });
    } catch (error) {
        console.error('Delete semester error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete semester'
        });
    }
});

module.exports = router;