const pool = require('../config/database');

class EmbeddingVector {
    constructor(data = {}) {
        this.id = data.id || null;
        this.dokumen_id = data.dokumen_id || null;
        this.embedding_json = data.embedding_json || null;
        this.embedding_text = data.embedding_text || null;
        this.embedding_dimension = data.embedding_dimension || 768;
        this.created_at = data.created_at || null;
        this.updated_at = data.updated_at || null;
    }

    // Find by document ID
    static async findByDokumenId(dokumenId) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM embedding_vector WHERE dokumen_id = ?',
                [dokumenId]
            );
            return rows.length > 0 ? new EmbeddingVector(rows[0]) : null;
        } catch (error) {
            console.error('Error finding embedding by document ID:', error);
            throw error;
        }
    }

    // Find by ID
    static async findById(id) {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM embedding_vector WHERE id = ?',
                [id]
            );
            return rows.length > 0 ? new EmbeddingVector(rows[0]) : null;
        } catch (error) {
            console.error('Error finding embedding by ID:', error);
            throw error;
        }
    }

    // Get all embeddings
    static async findAll() {
        try {
            const [rows] = await pool.query(
                `SELECT ev.*, d.judul, d.nama_file, dos.nama_lengkap as dosen_nama
                 FROM embedding_vector ev
                 JOIN dokumen d ON ev.dokumen_id = d.id
                 LEFT JOIN dosen dos ON d.dosen_id = dos.id
                 ORDER BY ev.created_at DESC`
            );
            return rows.map(row => new EmbeddingVector(row));
        } catch (error) {
            console.error('Error finding all embeddings:', error);
            throw error;
        }
    }

    // Create
    static async create(data) {
        try {
            const { dokumen_id, embedding_json, embedding_text, embedding_dimension } = data;
            
            const [result] = await pool.query(
                `INSERT INTO embedding_vector 
                 (dokumen_id, embedding_json, embedding_text, embedding_dimension)
                 VALUES (?, ?, ?, ?)`,
                [dokumen_id, JSON.stringify(embedding_json), JSON.stringify(embedding_text), embedding_dimension || 768]
            );
            
            return await EmbeddingVector.findById(result.insertId);
        } catch (error) {
            console.error('Error creating embedding:', error);
            throw error;
        }
    }

    // Update
    async update() {
        try {
            const updates = [];
            const params = [];

            if (this.embedding_json) {
                updates.push('embedding_json = ?');
                params.push(JSON.stringify(this.embedding_json));
            }
            if (this.embedding_text) {
                updates.push('embedding_text = ?');
                params.push(JSON.stringify(this.embedding_text));
            }
            if (this.embedding_dimension) {
                updates.push('embedding_dimension = ?');
                params.push(this.embedding_dimension);
            }

            if (updates.length === 0) return false;

            params.push(this.id);
            await pool.query(
                `UPDATE embedding_vector SET ${updates.join(', ')} WHERE id = ?`,
                params
            );
            
            return true;
        } catch (error) {
            console.error('Error updating embedding:', error);
            throw error;
        }
    }

    // Delete
    async delete() {
        try {
            const [result] = await pool.query(
                'DELETE FROM embedding_vector WHERE id = ?',
                [this.id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Error deleting embedding:', error);
            throw error;
        }
    }

    // Get embedding as array
    getEmbeddingArray() {
        try {
            if (this.embedding_json) {
                return typeof this.embedding_json === 'string' 
                    ? JSON.parse(this.embedding_json) 
                    : this.embedding_json;
            }
            return null;
        } catch (error) {
            console.error('Error parsing embedding:', error);
            return null;
        }
    }

    // Calculate cosine similarity with another embedding
    calculateSimilarity(otherEmbedding) {
        const emb1 = this.getEmbeddingArray();
        const emb2 = typeof otherEmbedding === 'string' 
            ? JSON.parse(otherEmbedding) 
            : otherEmbedding;
        
        if (!emb1 || !emb2 || emb1.length !== emb2.length) {
            return 0;
        }
        
        let dotProduct = 0;
        let norm1 = 0;
        let norm2 = 0;
        
        for (let i = 0; i < emb1.length; i++) {
            dotProduct += emb1[i] * emb2[i];
            norm1 += emb1[i] * emb1[i];
            norm2 += emb2[i] * emb2[i];
        }
        
        if (norm1 === 0 || norm2 === 0) {
            return 0;
        }
        
        return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
    }

    // Find similar documents
    static async findSimilar(sourceEmbedding, limit = 5) {
        try {
            const [rows] = await pool.query(
                `SELECT 
                    ev.dokumen_id,
                    ev.embedding_json,
                    d.judul,
                    d.nama_file,
                    dos.nama_lengkap as dosen_nama,
                    k.nama as kategori_nama
                 FROM embedding_vector ev
                 JOIN dokumen d ON ev.dokumen_id = d.id
                 LEFT JOIN dosen dos ON d.dosen_id = dos.id
                 LEFT JOIN kategori k ON d.kategori_id = k.id
                 WHERE d.status = 'processed'
                 ORDER BY ev.created_at DESC`
            );
            
            // Calculate similarity in application layer
            const sourceEmb = typeof sourceEmbedding === 'string' 
                ? JSON.parse(sourceEmbedding) 
                : sourceEmbedding;
            
            const similarities = rows.map(row => {
                const emb = JSON.parse(row.embedding_json);
                const similarity = new EmbeddingVector({ embedding_json: sourceEmb })
                    .calculateSimilarity(emb);
                return {
                    ...row,
                    similarity: similarity
                };
            });
            
            similarities.sort((a, b) => b.similarity - a.similarity);
            return similarities.slice(0, limit);
        } catch (error) {
            console.error('Error finding similar embeddings:', error);
            throw error;
        }
    }

    // To JSON
    toJSON() {
        return {
            id: this.id,
            dokumen_id: this.dokumen_id,
            embedding_dimension: this.embedding_dimension,
            embedding: this.getEmbeddingArray(),
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = EmbeddingVector;