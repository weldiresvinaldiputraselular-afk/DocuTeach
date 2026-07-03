-- Create Database
CREATE DATABASE IF NOT EXISTS docuteach_ai;
USE docuteach_ai;

-- Users Table
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'dosen', 'pimpinan') NOT NULL DEFAULT 'dosen',
    role_id INT,
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_username (username),
    INDEX idx_email (email),
    INDEX idx_role (role)
) ENGINE=InnoDB;

-- Roles Table
CREATE TABLE roles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Permissions Table
CREATE TABLE permissions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) UNIQUE NOT NULL,
    resource VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Role Permissions Table
CREATE TABLE role_permissions (
    role_id INT,
    permission_id INT,
    PRIMARY KEY (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Dosen Table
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
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_nidn (nidn),
    INDEX idx_program_studi (program_studi_id)
) ENGINE=InnoDB;

-- Program Studi Table
CREATE TABLE program_studi (
    id INT PRIMARY KEY AUTO_INCREMENT,
    kode VARCHAR(10) UNIQUE NOT NULL,
    nama VARCHAR(100) NOT NULL,
    jenjang ENUM('D3', 'D4', 'S1', 'S2', 'S3') NOT NULL,
    akreditasi VARCHAR(10),
    ketua_program_studi_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (ketua_program_studi_id) REFERENCES dosen(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Mata Kuliah Table
CREATE TABLE mata_kuliah (
    id INT PRIMARY KEY AUTO_INCREMENT,
    kode VARCHAR(20) UNIQUE NOT NULL,
    nama VARCHAR(100) NOT NULL,
    sks INT NOT NULL,
    semester INT NOT NULL,
    program_studi_id INT,
    dosen_pengampu_id INT,
    deskripsi TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (program_studi_id) REFERENCES program_studi(id) ON DELETE CASCADE,
    FOREIGN KEY (dosen_pengampu_id) REFERENCES dosen(id) ON DELETE SET NULL,
    INDEX idx_kode (kode),
    INDEX idx_nama (nama),
    FULLTEXT INDEX ft_deskripsi (deskripsi)
) ENGINE=InnoDB;

-- Semester Table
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
    UNIQUE KEY unique_semester (tahun_akademik, periode)
) ENGINE=InnoDB;

-- Kategori Dokumen Table
CREATE TABLE kategori (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nama VARCHAR(50) UNIQUE NOT NULL,
    deskripsi TEXT,
    icon VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Dokumen Table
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
    upload_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by INT,
    FOREIGN KEY (kategori_id) REFERENCES kategori(id) ON DELETE SET NULL,
    FOREIGN KEY (semester_id) REFERENCES semester(id) ON DELETE SET NULL,
    FOREIGN KEY (mata_kuliah_id) REFERENCES mata_kuliah(id) ON DELETE SET NULL,
    FOREIGN KEY (dosen_id) REFERENCES dosen(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_kategori (kategori_id),
    INDEX idx_semester (semester_id),
    INDEX idx_mata_kuliah (mata_kuliah_id),
    INDEX idx_dosen (dosen_id),
    INDEX idx_tahun_akademik (tahun_akademik),
    INDEX idx_status (status),
    FULLTEXT INDEX ft_judul_deskripsi (judul, deskripsi)
) ENGINE=InnoDB;

-- Embedding Vector Table
CREATE TABLE embedding_vector (
    id INT PRIMARY KEY AUTO_INCREMENT,
    dokumen_id INT UNIQUE,
    embedding_json JSON NOT NULL,
    embedding_text TEXT,
    embedding_dimension INT DEFAULT 768,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (dokumen_id) REFERENCES dokumen(id) ON DELETE CASCADE,
    INDEX idx_dokumen (dokumen_id)
) ENGINE=InnoDB;

-- Audit Log Table
CREATE TABLE audit_log (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    action VARCHAR(50) NOT NULL,
    resource VARCHAR(50) NOT NULL,
    resource_id INT,
    details JSON,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_user (user_id),
    INDEX idx_action (action),
    INDEX idx_resource (resource),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB;

-- Similarity Results Table
CREATE TABLE similarity_results (
    id INT PRIMARY KEY AUTO_INCREMENT,
    source_dokumen_id INT,
    target_dokumen_id INT,
    similarity_score DECIMAL(5,4),
    comparison_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_high_similarity BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (source_dokumen_id) REFERENCES dokumen(id) ON DELETE CASCADE,
    FOREIGN KEY (target_dokumen_id) REFERENCES dokumen(id) ON DELETE CASCADE,
    INDEX idx_source (source_dokumen_id),
    INDEX idx_score (similarity_score),
    UNIQUE KEY unique_comparison (source_dokumen_id, target_dokumen_id)
) ENGINE=InnoDB;

-- Views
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
    u.username AS uploader_username
FROM dokumen d
LEFT JOIN kategori k ON d.kategori_id = k.id
LEFT JOIN semester s ON d.semester_id = s.id
LEFT JOIN mata_kuliah mk ON d.mata_kuliah_id = mk.id
LEFT JOIN dosen dos ON d.dosen_id = dos.id
LEFT JOIN users u ON d.created_by = u.id;

-- Stored Procedure: Get Document Similarity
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
    LIMIT p_limit;
END //
DELIMITER ;

-- Trigger: Audit Log for Document Upload
DELIMITER //
CREATE TRIGGER trg_dokumen_upload_audit
AFTER INSERT ON dokumen
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (user_id, action, resource, resource_id, details)
    VALUES (
        NEW.created_by,
        'CREATE',
        'dokumen',
        NEW.id,
        JSON_OBJECT('judul', NEW.judul, 'nama_file', NEW.nama_file)
    );
END //
DELIMITER ;

-- Trigger: Audit Log for Document Update
DELIMITER //
CREATE TRIGGER trg_dokumen_update_audit
AFTER UPDATE ON dokumen
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (user_id, action, resource, resource_id, details)
    VALUES (
        NEW.created_by,
        'UPDATE',
        'dokumen',
        NEW.id,
        JSON_OBJECT('old_judul', OLD.judul, 'new_judul', NEW.judul)
    );
END //
DELIMITER ;

-- Trigger: Audit Log for Document Delete
DELIMITER //
CREATE TRIGGER trg_dokumen_delete_audit
BEFORE DELETE ON dokumen
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (user_id, action, resource, resource_id, details)
    VALUES (
        OLD.created_by,
        'DELETE',
        'dokumen',
        OLD.id,
        JSON_OBJECT('judul', OLD.judul, 'nama_file', OLD.nama_file)
    );
END //
DELIMITER ;

-- Function: Count Documents by Category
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

-- Function: Get Document Status Count
DELIMITER //
CREATE FUNCTION fn_get_status_count(p_status VARCHAR(20))
RETURNS INT
DETERMINISTIC
BEGIN
    DECLARE status_count INT;
    SELECT COUNT(*) INTO status_count 
    FROM dokumen 
    WHERE status = p_status;
    RETURN status_count;
END //
DELIMITER ;

-- Insert Initial Data
INSERT INTO roles (name, description) VALUES
('admin', 'Administrator with full access'),
('dosen', 'Lecturer with limited access'),
('pimpinan', 'Leadership with view access');

INSERT INTO permissions (name, resource, action) VALUES
('users.view', 'users', 'view'),
('users.create', 'users', 'create'),
('users.edit', 'users', 'edit'),
('users.delete', 'users', 'delete'),
('dosen.view', 'dosen', 'view'),
('dosen.create', 'dosen', 'create'),
('dosen.edit', 'dosen', 'edit'),
('dosen.delete', 'dosen', 'delete'),
('dokumen.view', 'dokumen', 'view'),
('dokumen.create', 'dokumen', 'create'),
('dokumen.edit', 'dokumen', 'edit'),
('dokumen.delete', 'dokumen', 'delete'),
('semester.view', 'semester', 'view'),
('semester.create', 'semester', 'create'),
('semester.edit', 'semester', 'edit'),
('semester.delete', 'semester', 'delete'),
('kategori.view', 'kategori', 'view'),
('kategori.create', 'kategori', 'create'),
('kategori.edit', 'kategori', 'edit'),
('kategori.delete', 'kategori', 'delete'),
('matakuliah.view', 'matakuliah', 'view'),
('matakuliah.create', 'matakuliah', 'create'),
('matakuliah.edit', 'matakuliah', 'edit'),
('matakuliah.delete', 'matakuliah', 'delete'),
('laporan.view', 'laporan', 'view'),
('backup.create', 'backup', 'create');

-- Assign all permissions to admin role
INSERT INTO role_permissions (role_id, permission_id)
SELECT 1, id FROM permissions;

-- Insert default admin user (password: admin123)
INSERT INTO users (username, email, password_hash, role, role_id) VALUES
('admin', 'admin@docuteach.ai', '$2b$10$YQxV6VdJ6dJ6dJ6dJ6dJ6uYQxV6VdJ6dJ6dJ6dJ6dJ6uYQxV6VdJ6', 'admin', 1);

-- Insert categories
INSERT INTO kategori (nama, deskripsi, icon) VALUES
('RPS', 'Rencana Pembelajaran Semester', 'fa-book'),
('Silabus', 'Silabus Mata Kuliah', 'fa-list'),
('Kontrak Perkuliahan', 'Kontrak Perkuliahan', 'fa-file-contract'),
('Modul Praktikum', 'Modul Praktikum', 'fa-flask'),
('Soal UTS', 'Soal Ujian Tengah Semester', 'fa-pencil'),
('Soal UAS', 'Soal Ujian Akhir Semester', 'fa-pencil-square'),
('SAP', 'Satuan Acara Perkuliahan', 'fa-calendar'),
('Dokumen Pendukung', 'Dokumen Pendukung Lainnya', 'fa-paperclip');

-- Insert semester
INSERT INTO semester (nama, tahun_akademik, periode, tanggal_mulai, tanggal_selesai, is_active) VALUES
('Semester Ganjil 2024/2025', '2024/2025', 'ganjil', '2024-08-15', '2024-12-15', FALSE),
('Semester Genap 2024/2025', '2024/2025', 'genap', '2025-01-15', '2025-05-15', TRUE),
('Semester Ganjil 2025/2026', '2025/2026', 'ganjil', '2025-08-15', '2025-12-15', FALSE);