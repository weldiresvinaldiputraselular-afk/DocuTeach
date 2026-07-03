-- ========================================
-- OPTIMASI DATABASE DOCUTEACH AI
-- ========================================

-- 1. CEK STRUKTUR TABEL
SHOW TABLE STATUS LIKE 'dokumen';
SHOW INDEX FROM dokumen;
SHOW INDEX FROM similarity_results;
SHOW INDEX FROM users;

-- 2. TAMBAHKAN INDEKS
-- Indeks untuk dokumen
CREATE INDEX idx_dokumen_kategori_status ON dokumen(kategori_id, status);
CREATE INDEX idx_dokumen_status_upload ON dokumen(status, upload_date);
CREATE INDEX idx_dokumen_dosen_status ON dokumen(dosen_id, status);
CREATE INDEX idx_dokumen_upload_date ON dokumen(upload_date);
CREATE INDEX idx_dokumen_kategori ON dokumen(kategori_id);
CREATE INDEX idx_dokumen_semester ON dokumen(semester_id);
CREATE INDEX idx_dokumen_matakuliah ON dokumen(mata_kuliah_id);

-- Full-Text Index untuk pencarian
ALTER TABLE dokumen ADD FULLTEXT INDEX ft_dokumen (judul, deskripsi, extracted_text);
ALTER TABLE mata_kuliah ADD FULLTEXT INDEX ft_matakuliah (nama, deskripsi);
ALTER TABLE users ADD FULLTEXT INDEX ft_users (username, email);

-- Indeks untuk similarity
CREATE INDEX idx_similarity_source ON similarity_results(source_dokumen_id);
CREATE INDEX idx_similarity_target ON similarity_results(target_dokumen_id);
CREATE INDEX idx_similarity_score ON similarity_results(similarity_score);
CREATE INDEX idx_similarity_source_score ON similarity_results(source_dokumen_id, similarity_score);

-- Indeks untuk users
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role_active ON users(role, is_active);

-- Indeks untuk dosen
CREATE INDEX idx_dosen_nidn ON dosen(nidn);
CREATE INDEX idx_dosen_program ON dosen(program_studi_id);

-- Indeks untuk mata_kuliah
CREATE INDEX idx_matakuliah_program ON mata_kuliah(program_studi_id);
CREATE INDEX idx_matakuliah_dosen ON mata_kuliah(dosen_pengampu_id);

-- 3. OPTIMASI QUERY DENGAN STORED PROCEDURE
DELIMITER //
CREATE PROCEDURE sp_get_dashboard_stats_optimized()
BEGIN
    SELECT 
        (SELECT COUNT(*) FROM dosen) AS total_dosen,
        (SELECT COUNT(*) FROM mata_kuliah) AS total_matakuliah,
        (SELECT COUNT(*) FROM dokumen) AS total_dokumen,
        (SELECT COUNT(*) FROM dokumen WHERE upload_date >= CURDATE()) AS upload_hari_ini,
        (SELECT COUNT(*) FROM similarity_results WHERE similarity_score >= 0.8) AS high_similarity
    FROM dual;
END //
DELIMITER ;

-- 4. OPTIMASI QUERY SIMILARITY
DELIMITER //
CREATE PROCEDURE sp_get_similar_documents_optimized(
    IN p_dokumen_id INT,
    IN p_limit INT
)
BEGIN
    SELECT 
        sr.target_dokumen_id,
        d.judul,
        dos.nama_lengkap AS dosen_nama,
        ROUND(sr.similarity_score * 100, 2) AS similarity_percentage,
        CASE 
            WHEN sr.similarity_score >= 0.8 THEN 'HIGH'
            WHEN sr.similarity_score >= 0.5 THEN 'MEDIUM'
            ELSE 'LOW'
        END AS similarity_level
    FROM similarity_results sr
    JOIN dokumen d ON sr.target_dokumen_id = d.id
    LEFT JOIN dosen dos ON d.dosen_id = dos.id
    WHERE sr.source_dokumen_id = p_dokumen_id
    ORDER BY sr.similarity_score DESC
    LIMIT p_limit;
END //
DELIMITER ;

-- 5. ANALYZE TABLES
ANALYZE TABLE dokumen;
ANALYZE TABLE similarity_results;
ANALYZE TABLE users;
ANALYZE TABLE dosen;
ANALYZE TABLE mata_kuliah;

-- 6. OPTIMIZE TABLES
OPTIMIZE TABLE dokumen;
OPTIMIZE TABLE similarity_results;
OPTIMIZE TABLE users;
OPTIMIZE TABLE dosen;

-- 7. CEK HASIL OPTIMASI
SHOW INDEX FROM dokumen;
SHOW INDEX FROM similarity_results;
SHOW INDEX FROM users;

-- 8. TEST QUERY SETELAH OPTIMASI
EXPLAIN SELECT * FROM dokumen WHERE status = 'processed' AND kategori_id = 1;
EXPLAIN SELECT * FROM similarity_results WHERE source_dokumen_id = 1 ORDER BY similarity_score DESC;
EXPLAIN SELECT * FROM users WHERE username = 'admin' AND is_active = 1;