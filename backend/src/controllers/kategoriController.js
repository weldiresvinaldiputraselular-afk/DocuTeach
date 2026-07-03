const pool = require('../config/database');

const getKategori = async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT k.*, 
                    (SELECT COUNT(*) FROM dokumen WHERE kategori_id = k.id) as total_dokumen
             FROM kategori k
             ORDER BY k.nama ASC`
        );
        
        res.json({
            success: true,
            data: rows
        });
    } catch (error) {
        console.error('Get kategori error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get kategori list'
        });
    }
};

const getKategoriById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const [rows] = await pool.query(
            `SELECT k.*, 
                    (SELECT COUNT(*) FROM dokumen WHERE kategori_id = k.id) as total_dokumen
             FROM kategori k
             WHERE k.id = ?`,
            [id]
        );
        
        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Kategori not found'
            });
        }
        
        res.json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        console.error('Get kategori error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get kategori'
        });
    }
};

const createKategori = async (req, res) => {
    try {
        const { nama, deskripsi, icon } = req.body;
        
        if (!nama) {
            return res.status(400).json({
                success: false,
                message: 'Nama kategori is required'
            });
        }
        
        // Check if exists
        const [existing] = await pool.query(
            'SELECT id FROM kategori WHERE nama = ?',
            [nama]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Kategori name already exists'
            });
        }
        
        const [result] = await pool.query(
            'INSERT INTO kategori (nama, deskripsi, icon) VALUES (?, ?, ?)',
            [nama, deskripsi || null, icon || null]
        );
        
        res.status(201).json({
            success: true,
            message: 'Kategori created successfully',
            data: { id: result.insertId, nama }
        });
    } catch (error) {
        console.error('Create kategori error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create kategori'
        });
    }
};

const updateKategori = async (req, res) => {
    try {
        const { id } = req.params;
        const { nama, deskripsi, icon } = req.body;
        
        // Check if exists
        const [existing] = await pool.query('SELECT id FROM kategori WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Kategori not found'
            });
        }
        
        // Check name uniqueness
        if (nama) {
            const [duplicate] = await pool.query(
                'SELECT id FROM kategori WHERE nama = ? AND id != ?',
                [nama, id]
            );
            if (duplicate.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Kategori name already exists'
                });
            }
        }
        
        await pool.query(
            `UPDATE kategori SET
                nama = COALESCE(?, nama),
                deskripsi = COALESCE(?, deskripsi),
                icon = COALESCE(?, icon)
             WHERE id = ?`,
            [nama || null, deskripsi || null, icon || null, id]
        );
        
        res.json({
            success: true,
            message: 'Kategori updated successfully'
        });
    } catch (error) {
        console.error('Update kategori error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update kategori'
        });
    }
};

const deleteKategori = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if has documents
        const [documents] = await pool.query(
            'SELECT COUNT(*) as count FROM dokumen WHERE kategori_id = ?',
            [id]
        );
        
        if (documents[0].count > 0) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete kategori with existing documents'
            });
        }
        
        const [result] = await pool.query('DELETE FROM kategori WHERE id = ?', [id]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Kategori not found'
            });
        }
        
        res.json({
            success: true,
            message: 'Kategori deleted successfully'
        });
    } catch (error) {
        console.error('Delete kategori error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete kategori'
        });
    }
};

module.exports = {
    getKategori,
    getKategoriById,
    createKategori,
    updateKategori,
    deleteKategori
};