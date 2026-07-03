const natural = require('natural');
const { WordTokenizer, PorterStemmer } = natural;

// Simple embedding generation using TF-IDF approach
// In production, use a proper embedding model like sentence-transformers

const generateEmbedding = async (text) => {
    const tokenizer = new WordTokenizer();
    const tokens = tokenizer.tokenize(text.toLowerCase());
    
    // Remove stopwords and stem
    const stopwords = [
        'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
        'of', 'with', 'without', 'by', 'from', 'up', 'down', 'off', 'over',
        'under', 'above', 'below', 'between', 'among', 'through', 'during',
        'within', 'upon', 'towards', 'until', 'since', 'after', 'before'
    ];
    
    const filteredTokens = tokens
        .filter(token => token.length > 2)
        .filter(token => !stopwords.includes(token))
        .map(token => PorterStemmer.stem(token));
    
    // Create frequency map
    const freqMap = {};
    filteredTokens.forEach(token => {
        freqMap[token] = (freqMap[token] || 0) + 1;
    });
    
    // Convert to array of normalized weights
    const dimension = 768; // Common embedding dimension
    const embedding = new Array(dimension).fill(0);
    
    // Hash-based embedding
    const keys = Object.keys(freqMap);
    const totalTokens = filteredTokens.length || 1;
    
    keys.forEach((token, index) => {
        const hash = hashString(token);
        const position = Math.abs(hash) % dimension;
        // Weighted by frequency and normalized
        embedding[position] += (freqMap[token] / totalTokens) * 0.5;
        
        // Add some distribution for better representation
        for (let i = 1; i <= 3; i++) {
            const pos2 = (position + i * 7) % dimension;
            embedding[pos2] += (freqMap[token] / totalTokens) * 0.1;
        }
    });
    
    // Normalize the embedding
    const norm = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    if (norm > 0) {
        embedding.forEach((val, i) => {
            embedding[i] = val / norm;
        });
    }
    
    return embedding;
};

const hashString = (str) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return Math.abs(hash);
};

const calculateCosineSimilarity = (embedding1, embedding2) => {
    if (!embedding1 || !embedding2 || embedding1.length !== embedding2.length) {
        return 0;
    }
    
    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;
    
    for (let i = 0; i < embedding1.length; i++) {
        dotProduct += embedding1[i] * embedding2[i];
        norm1 += embedding1[i] * embedding1[i];
        norm2 += embedding2[i] * embedding2[i];
    }
    
    if (norm1 === 0 || norm2 === 0) {
        return 0;
    }
    
    const similarity = dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
    return Math.max(0, Math.min(1, similarity)); // Clamp to [0, 1]
};

const findSimilarDocuments = async (sourceEmbedding, limit = 5) => {
    const pool = require('../config/database');
    
    // Get all embeddings from database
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
         WHERE d.status = 'processed'`
    );
    
    // Calculate similarity for each document
    const similarities = rows.map(row => {
        try {
            const embedding = JSON.parse(row.embedding_json);
            const similarity = calculateCosineSimilarity(sourceEmbedding, embedding);
            return {
                ...row,
                similarity: similarity
            };
        } catch (error) {
            console.error('Error processing embedding for document', row.dokumen_id, error);
            return {
                ...row,
                similarity: 0
            };
        }
    });
    
    // Sort by similarity descending and take top N
    similarities.sort((a, b) => b.similarity - a.similarity);
    return similarities.slice(0, limit);
};

module.exports = {
    generateEmbedding,
    calculateCosineSimilarity,
    findSimilarDocuments
};