-- ========================================
-- DOCUTEACH AI - COMPLETE DATABASE SCHEMA
-- Version: 1.0.0
-- ========================================

-- ========================================
-- 1. CREATE DATABASE
-- ========================================
CREATE DATABASE IF NOT EXISTS docuteach_ai;
USE docuteach_ai;

-- ========================================
-- 2. TABEL USERS (DENGAN RBAC)
-- ========================================
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'dosen', 'pimpinan') NOT NULL DEFAULT 'dosen',
    role_id INT,
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP NULL,
    preferences JSON, -- Kolom JSON untuk preferensi user
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_username (username),
    INDEX idx_email (email),
    INDEX idx_role (role),
    INDEX idx_active (is_active),
    FULLTEXT INDEX ft_user (username, email)
) ENGINE=InnoDB;

-- ========================================
-- 3. TABEL ROLES (RBAC)
-- ========================================
CREATE TABLE roles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    permissions JSON, -- Kolom JSON untuk menyimpan permissions
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_name (name)
) ENGINE=InnoDB;

-- ========================================
-- 4. TABEL PERMISSIONS
-- ========================================
CREATE TABLE permissions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) UNIQUE NOT NULL,
    resource VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_resource (resource),
    INDEX idx_action (action),
    INDEX idx_name (name)
) ENGINE=InnoDB;

-- ========================================
-- 5. TABEL ROLE_PERMISSIONS
-- ========================================
CREATE TABLE role_permissions (
    role_id INT,
    permission_id INT,
    PRIMARY KEY (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ========================================
-- 6. TABEL DOSEN
-- ========================================
CREATE TABLE dosen (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT UNIQUE,
    nidn VARCHAR(20) UNIQUE NOT NULL,
    nama_lengkap VARCHAR(100) NOT NULL,
    gelar_depan VARCHAR(20),
    gelar_belakang VARCHAR(20),
    no_telepon VARCHAR(15),
    email VARCHAR(100),
    alamat TEXT,
    foto_profile VARCHAR(255),
    program_studi_id INT,
    status ENUM('aktif', 'cuti', 'pensiun') DEFAULT 'aktif',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_nidn (nidn),
    INDEX idx_nama (nama_lengkap),
    INDEX idx_program_studi (program_studi_id),
    INDEX idx_status (status),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ========================================
-- 7. TABEL PROGRAM_STUDI
-- ========================================
CREATE TABLE program_studi (
    id INT PRIMARY KEY AUTO_INCREMENT,
    kode VARCHAR(10) UNIQUE NOT NULL,
    nama VARCHAR(100) NOT NULL,
    jenjang ENUM('D3', 'D4', 'S1', 'S2', 'S3') NOT NULL,
    akreditasi VARCHAR(10),
    ketua_program_studi_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_kode (kode),
    INDEX idx_nama (nama),
    FULLTEXT INDEX ft_program (nama, kode),
    FOREIGN KEY (ketua_program_studi_id) REFERENCES dosen(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ========================================
-- 8. TABEL MATA_KULIAH
-- ========================================
CREATE TABLE mata_kuliah (
    id INT PRIMARY KEY AUTO_INCREMENT,
    kode VARCHAR(20) UNIQUE NOT NULL,
    nama VARCHAR(100) NOT NULL,
    sks INT NOT NULL,
    semester INT NOT NULL,
    program_studi_id INT,
    dosen_pengampu_id INT,
    deskripsi TEXT,
    metadata JSON, -- Kolom JSON untuk metadata tambahan
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_kode (kode),
    INDEX idx_nama (nama),
    INDEX idx_semester (semester),
    INDEX idx_sks (sks),
    FULLTEXT INDEX ft_matkul (nama, deskripsi),
    FOREIGN KEY (program_studi_id) REFERENCES program_studi(id) ON DELETE CASCADE,
    FOREIGN KEY (dosen_pengampu_id) REFERENCES dosen(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ========================================
-- 9. TABEL SEMESTER
-- ========================================
CREATE TABLE semester (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nama VARCHAR(50) NOT NULL,
    tahun_akademik VARCHAR(20) NOT NULL,
    periode ENUM('ganjil', 'genap') NOT NULL,
    tanggal_mulai DATE NOT NULL,
    tanggal_selesai DATE NOT NULL,
    is_active BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_semester (tahun_akademik, periode),
    INDEX idx_active (is_active),
    INDEX idx_tahun (tahun_akademik)
) ENGINE=InnoDB;

-- ========================================
-- 10. TABEL KATEGORI
-- ========================================
CREATE TABLE kategori (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nama VARCHAR(50) UNIQUE NOT NULL,
    deskripsi TEXT,
    icon VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_nama (nama)
) ENGINE=InnoDB;

-- ========================================
-- 11. TABEL DOKUMEN (DENGAN VECTOR)
-- ========================================
CREATE TABLE dokumen (
    id INT PRIMARY KEY AUTO_INCREMENT,
    judul VARCHAR(200) NOT NULL,
    deskripsi TEXT,
    nama_file VARCHAR(255) NOT NULL,
    ukuran_file BIGINT NOT NULL,
    tipe_file VARCHAR(50) NOT NULL,
    path_file VARCHAR(500) NOT NULL,
    kategori_id INT,
    semester_id INT,
    mata_kuliah_id INT,
    dosen_id INT,
    tahun_akademik VARCHAR(20),
    status ENUM('uploaded', 'processing', 'processed', 'error') DEFAULT 'uploaded',
    is_public BOOLEAN DEFAULT FALSE,
    extracted_text LONGTEXT,
    file_hash VARCHAR(64),
    metadata JSON, -- Kolom JSON untuk metadata dokumen
    upload_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by INT,
    INDEX idx_kategori (kategori_id),
    INDEX idx_semester (semester_id),
    INDEX idx_mata_kuliah (mata_kuliah_id),
    INDEX idx_dosen (dosen_id),
    INDEX idx_tahun_akademik (tahun_akademik),
    INDEX idx_status (status),
    INDEX idx_upload_date (upload_date),
    INDEX idx_is_public (is_public),
    FULLTEXT INDEX ft_dokumen (judul, deskripsi, extracted_text),
    FOREIGN KEY (kategori_id) REFERENCES kategori(id) ON DELETE SET NULL,
    FOREIGN KEY (semester_id) REFERENCES semester(id) ON DELETE SET NULL,
    FOREIGN KEY (mata_kuliah_id) REFERENCES mata_kuliah(id) ON DELETE SET NULL,
    FOREIGN KEY (dosen_id) REFERENCES dosen(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ========================================
-- 12. TABEL EMBEDDING_VECTOR
-- ========================================
CREATE TABLE embedding_vector (
    id INT PRIMARY KEY AUTO_INCREMENT,
    dokumen_id INT UNIQUE,
    embedding_json JSON NOT NULL, -- Menyimpan embedding sebagai JSON
    embedding_text TEXT, -- Backup teks embedding
    embedding_dimension INT DEFAULT 768,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_dokumen (dokumen_id),
    FOREIGN KEY (dokumen_id) REFERENCES dokumen(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ========================================
-- 13. TABEL SIMILARITY_RESULTS
-- ========================================
CREATE TABLE similarity_results (
    id INT PRIMARY KEY AUTO_INCREMENT,
    source_dokumen_id INT,
    target_dokumen_id INT,
    similarity_score DECIMAL(5,4),
    comparison_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_high_similarity BOOLEAN DEFAULT FALSE,
    metadata JSON, -- Kolom JSON untuk metadata tambahan
    INDEX idx_source (source_dokumen_id),
    INDEX idx_target (target_dokumen_id),
    INDEX idx_score (similarity_score),
    INDEX idx_high_similarity (is_high_similarity),
    INDEX idx_date (comparison_date),
    UNIQUE KEY unique_comparison (source_dokumen_id, target_dokumen_id),
    FOREIGN KEY (source_dokumen_id) REFERENCES dokumen(id) ON DELETE CASCADE,
    FOREIGN KEY (target_dokumen_id) REFERENCES dokumen(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ========================================
-- 14. TABEL AUDIT_LOG
-- ========================================
CREATE TABLE audit_log (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    action VARCHAR(50) NOT NULL,
    resource VARCHAR(50) NOT NULL,
    resource_id INT,
    details JSON, -- Kolom JSON untuk detail log
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user (user_id),
    INDEX idx_action (action),
    INDEX idx_resource (resource),
    INDEX idx_created_at (created_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ========================================
-- 15. VIEWS
-- ========================================
CREATE VIEW vw_dokumen_info AS
SELECT 
    d.id,
    d.judul,
    d.deskripsi,
    d.nama_file,
    d.ukuran_file,
    d.tipe_file,
    d.tahun_akademik,
    d.upload_date,
    d.status,
    d.is_public,
    k.nama AS kategori_nama,
    s.nama AS semester_nama,
    mk.nama AS mata_kuliah_nama,
    dos.nama_lengkap AS dosen_nama,
    u.username AS uploader_username,
    (SELECT COUNT(*) FROM similarity_results WHERE source_dokumen_id = d.id AND is_high_similarity = 1) AS high_similarity_count
FROM dokumen d
LEFT JOIN kategori k ON d.kategori_id = k.id
LEFT JOIN semester s ON d.semester_id = s.id
LEFT JOIN mata_kuliah mk ON d.mata_kuliah_id = mk.id
LEFT JOIN dosen dos ON d.dosen_id = dos.id
LEFT JOIN users u ON d.created_by = u.id;

-- ========================================
-- 16. STORED PROCEDURES
-- ========================================

-- Procedure: Get Document Similarity
DELIMITER //
CREATE PROCEDURE sp_get_similar_documents(
    IN p_dokumen_id INT,
    IN p_limit INT
)
BEGIN
    SELECT 
        d.id,
        d.judul,
        d.nama_file,
        dos.nama_lengkap AS dosen_nama,
        k.nama AS kategori_nama,
        ev.embedding_json
    FROM dokumen d
    JOIN embedding_vector ev ON d.id = ev.dokumen_id
    LEFT JOIN dosen dos ON d.dosen_id = dos.id
    LEFT JOIN kategori k ON d.kategori_id = k.id
    WHERE d.id != p_dokumen_id
    AND d.status = 'processed'
    ORDER BY d.upload_date DESC
    LIMIT p_limit;
END //
DELIMITER ;

-- Procedure: Get Dashboard Statistics
DELIMITER //
CREATE PROCEDURE sp_get_dashboard_stats(
    IN p_dosen_id INT
)
BEGIN
    SELECT 
        (SELECT COUNT(*) FROM dosen) AS total_dosen,
        (SELECT COUNT(*) FROM mata_kuliah) AS total_matakuliah,
        (SELECT COUNT(*) FROM dokumen) AS total_dokumen,
        (SELECT COUNT(*) FROM dokumen WHERE dosen_id = p_dosen_id) AS dokumen_dosen,
        (SELECT COUNT(*) FROM similarity_results WHERE similarity_score >= 0.8) AS high_similarity,
        (SELECT COUNT(*) FROM dokumen WHERE DATE(upload_date) = CURDATE()) AS upload_hari_ini;
END //
DELIMITER ;

-- Procedure: Search Documents
DELIMITER //
CREATE PROCEDURE sp_search_documents(
    IN p_search_term VARCHAR(255),
    IN p_limit INT,
    IN p_offset INT
)
BEGIN
    SELECT 
        d.*,
        k.nama AS kategori_nama,
        dos.nama_lengkap AS dosen_nama,
        MATCH(d.judul, d.deskripsi, d.extracted_text) AGAINST(p_search_term) AS relevance
    FROM dokumen d
    LEFT JOIN kategori k ON d.kategori_id = k.id
    LEFT JOIN dosen dos ON d.dosen_id = dos.id
    WHERE MATCH(d.judul, d.deskripsi, d.extracted_text) AGAINST(p_search_term)
    AND d.status = 'processed'
    ORDER BY relevance DESC
    LIMIT p_limit OFFSET p_offset;
END //
DELIMITER ;

-- ========================================
-- 17. FUNCTIONS
-- ========================================

-- Function: Count Documents by Kategori
DELIMITER //
CREATE FUNCTION fn_count_documents_by_kategori(p_kategori_id INT)
RETURNS INT
DETERMINISTIC
BEGIN
    DECLARE doc_count INT;
    SELECT COUNT(*) INTO doc_count 
    FROM dokumen 
    WHERE kategori_id = p_kategori_id;
    RETURN doc_count;
END //
DELIMITER ;

-- Function: Get Similarity Percentage
DELIMITER //
CREATE FUNCTION fn_get_similarity_percentage(p_dokumen_id INT)
RETURNS DECIMAL(5,2)
DETERMINISTIC
BEGIN
    DECLARE avg_similarity DECIMAL(5,2);
    SELECT AVG(similarity_score) * 100 INTO avg_similarity
    FROM similarity_results
    WHERE source_dokumen_id = p_dokumen_id
    OR target_dokumen_id = p_dokumen_id;
    RETURN COALESCE(avg_similarity, 0);
END //
DELIMITER ;

-- ========================================
-- 18. TRIGGERS
-- ========================================

-- Trigger: Audit Log for Document Insert
DELIMITER //
CREATE TRIGGER trg_dokumen_insert_audit
AFTER INSERT ON dokumen
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (user_id, action, resource, resource_id, details, created_at)
    VALUES (
        NEW.created_by,
        'CREATE',
        'dokumen',
        NEW.id,
        JSON_OBJECT('judul', NEW.judul, 'nama_file', NEW.nama_file, 'status', NEW.status),
        NOW()
    );
END //
DELIMITER ;

-- Trigger: Update Document Status after Embedding
DELIMITER //
CREATE TRIGGER trg_embedding_after_insert
AFTER INSERT ON embedding_vector
FOR EACH ROW
BEGIN
    UPDATE dokumen 
    SET status = 'processed' 
    WHERE id = NEW.dokumen_id;
END //
DELIMITER ;

-- ========================================
-- 19. INDEX OPTIMIZATION
-- ========================================

-- Composite Indexes for Common Queries
CREATE INDEX idx_dokumen_kategori_status ON dokumen(kategori_id, status);
CREATE INDEX idx_dokumen_semester_status ON dokumen(semester_id, status);
CREATE INDEX idx_dokumen_mata_kuliah_status ON dokumen(mata_kuliah_id, status);
CREATE INDEX idx_dokumen_dosen_status ON dokumen(dosen_id, status);
CREATE INDEX idx_dokumen_upload_date_status ON dokumen(upload_date, status);

-- Index for Similarity Queries
CREATE INDEX idx_similarity_source_score ON similarity_results(source_dokumen_id, similarity_score);
CREATE INDEX idx_similarity_target_score ON similarity_results(target_dokumen_id, similarity_score);

-- Index for User Queries
CREATE INDEX idx_users_role_active ON users(role, is_active);

-- ========================================
-- 20. INSERT INITIAL RBAC DATA
-- ========================================

-- Insert Roles
INSERT INTO roles (name, description, permissions) VALUES
('admin', 'Administrator with full access', '["*"]'),
('dosen', 'Lecturer with limited access', '["dokumen.create", "dokumen.view", "dokumen.edit", "dokumen.delete", "similarity.view"]'),
('pimpinan', 'Leadership with view access', '["dokumen.view", "similarity.view", "laporan.view"]');

-- Insert Permissions
INSERT INTO permissions (name, resource, action) VALUES
-- Users
('users.view', 'users', 'view'),
('users.create', 'users', 'create'),
('users.edit', 'users', 'edit'),
('users.delete', 'users', 'delete'),
-- Dosen
('dosen.view', 'dosen', 'view'),
('dosen.create', 'dosen', 'create'),
('dosen.edit', 'dosen', 'edit'),
('dosen.delete', 'dosen', 'delete'),
-- Dokumen
('dokumen.view', 'dokumen', 'view'),
('dokumen.create', 'dokumen', 'create'),
('dokumen.edit', 'dokumen', 'edit'),
('dokumen.delete', 'dokumen', 'delete'),
-- Semester
('semester.view', 'semester', 'view'),
('semester.create', 'semester', 'create'),
('semester.edit', 'semester', 'edit'),
('semester.delete', 'semester', 'delete'),
-- Kategori
('kategori.view', 'kategori', 'view'),
('kategori.create', 'kategori', 'create'),
('kategori.edit', 'kategori', 'edit'),
('kategori.delete', 'kategori', 'delete'),
-- Mata Kuliah
('matakuliah.view', 'matakuliah', 'view'),
('matakuliah.create', 'matakuliah', 'create'),
('matakuliah.edit', 'matakuliah', 'edit'),
('matakuliah.delete', 'matakuliah', 'delete'),
-- Similarity
('similarity.view', 'similarity', 'view'),
('similarity.check', 'similarity', 'check'),
-- Laporan
('laporan.view', 'laporan', 'view'),
-- Backup
('backup.create', 'backup', 'create');

-- Assign all permissions to admin role
INSERT INTO role_permissions (role_id, permission_id)
SELECT 1, id FROM permissions;

-- Assign some permissions to dosen role
INSERT INTO role_permissions (role_id, permission_id)
SELECT 2, id FROM permissions 
WHERE resource IN ('dokumen', 'similarity') 
AND action IN ('view', 'create', 'edit', 'delete', 'check');

-- ========================================
-- 21. INSERT DEFAULT ADMIN USER
-- ========================================
INSERT INTO users (username, email, password_hash, role, is_active) 
VALUES ('admin', 'admin@docuteach.ai', '$2b$10$YQxV6VdJ6dJ6dJ6dJ6dJ6uYQxV6VdJ6dJ6dJ6dJ6dJ6uYQxV6VdJ6', 'admin', 1);

-- ========================================
-- 22. INSERT DEFAULT CATEGORIES
-- ========================================
INSERT INTO kategori (nama, deskripsi, icon) VALUES
('RPS', 'Rencana Pembelajaran Semester', 'fa-book'),
('Silabus', 'Silabus Mata Kuliah', 'fa-list'),
('Kontrak Perkuliahan', 'Kontrak Perkuliahan', 'fa-file-contract'),
('Modul Praktikum', 'Modul Praktikum', 'fa-flask'),
('Soal UTS', 'Soal Ujian Tengah Semester', 'fa-pencil'),
('Soal UAS', 'Soal Ujian Akhir Semester', 'fa-pencil-square'),
('SAP', 'Satuan Acara Perkuliahan', 'fa-calendar'),
('Dokumen Pendukung', 'Dokumen Pendukung Lainnya', 'fa-paperclip');

-- ========================================
-- 23. INSERT DEFAULT SEMESTER
-- ========================================
INSERT INTO semester (nama, tahun_akademik, periode, tanggal_mulai, tanggal_selesai, is_active) VALUES
('Semester Ganjil 2024/2025', '2024/2025', 'ganjil', '2024-08-15', '2024-12-15', FALSE),
('Semester Genap 2024/2025', '2024/2025', 'genap', '2025-01-15', '2025-05-15', TRUE);

-- ========================================
-- 24. ANALYZE TABLES FOR OPTIMIZATION
-- ========================================
ANALYZE TABLE users;
ANALYZE TABLE dosen;
ANALYZE TABLE dokumen;
ANALYZE TABLE mata_kuliah;
ANALYZE TABLE semester;
ANALYZE TABLE kategori;
ANALYZE TABLE embedding_vector;
ANALYZE TABLE similarity_results;

-- ========================================
-- 25. QUERY EXPLAIN EXAMPLES
-- ========================================

-- Example 1: EXPLAIN for Document Search
-- EXPLAIN SELECT * FROM dokumen WHERE status = 'processed' AND kategori_id = 1;

-- Example 2: EXPLAIN for Similarity Query
-- EXPLAIN SELECT * FROM similarity_results WHERE source_dokumen_id = 1 ORDER BY similarity_score DESC;

-- Example 3: EXPLAIN for User Authentication
-- EXPLAIN SELECT * FROM users WHERE username = 'admin' AND is_active = 1;

-- Example 4: EXPLAIN for Dashboard Stats
-- EXPLAIN SELECT COUNT(*) FROM dokumen WHERE DATE(upload_date) = CURDATE();

-- Example 5: EXPLAIN for Full Text Search
-- EXPLAIN SELECT * FROM dokumen WHERE MATCH(judul, deskripsi) AGAINST('pemrograman web');

-- ========================================
-- END OF SCRIPT
-- ========================================