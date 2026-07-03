-- ========================================
-- DOCUTEACH AI - TRIGGERS
-- ========================================

-- ========================================
-- 1. TRIGGER: Audit Log untuk INSERT Dokumen
-- ========================================
DELIMITER //
CREATE TRIGGER trg_dokumen_insert_audit
AFTER INSERT ON dokumen
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (
        user_id, 
        action, 
        resource, 
        resource_id, 
        details,
        created_at
    ) VALUES (
        NEW.created_by,
        'CREATE',
        'dokumen',
        NEW.id,
        JSON_OBJECT(
            'judul', NEW.judul,
            'nama_file', NEW.nama_file,
            'kategori_id', NEW.kategori_id,
            'status', NEW.status
        ),
        NOW()
    );
END //
DELIMITER ;

-- ========================================
-- 2. TRIGGER: Audit Log untuk UPDATE Dokumen
-- ========================================
DELIMITER //
CREATE TRIGGER trg_dokumen_update_audit
AFTER UPDATE ON dokumen
FOR EACH ROW
BEGIN
    -- Hanya log jika ada perubahan
    IF OLD.judul != NEW.judul 
       OR OLD.status != NEW.status 
       OR OLD.kategori_id != NEW.kategori_id THEN
        
        INSERT INTO audit_log (
            user_id, 
            action, 
            resource, 
            resource_id, 
            details,
            created_at
        ) VALUES (
            NEW.created_by,
            'UPDATE',
            'dokumen',
            NEW.id,
            JSON_OBJECT(
                'old_judul', OLD.judul,
                'new_judul', NEW.judul,
                'old_status', OLD.status,
                'new_status', NEW.status,
                'old_kategori_id', OLD.kategori_id,
                'new_kategori_id', NEW.kategori_id
            ),
            NOW()
        );
    END IF;
END //
DELIMITER ;

-- ========================================
-- 3. TRIGGER: Audit Log untuk DELETE Dokumen
-- ========================================
DELIMITER //
CREATE TRIGGER trg_dokumen_delete_audit
BEFORE DELETE ON dokumen
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (
        user_id, 
        action, 
        resource, 
        resource_id, 
        details,
        created_at
    ) VALUES (
        OLD.created_by,
        'DELETE',
        'dokumen',
        OLD.id,
        JSON_OBJECT(
            'judul', OLD.judul,
            'nama_file', OLD.nama_file,
            'kategori_id', OLD.kategori_id,
            'status', OLD.status
        ),
        NOW()
    );
END //
DELIMITER ;

-- ========================================
-- 4. TRIGGER: Audit Log untuk INSERT User
-- ========================================
DELIMITER //
CREATE TRIGGER trg_user_insert_audit
AFTER INSERT ON users
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (
        user_id, 
        action, 
        resource, 
        resource_id, 
        details,
        created_at
    ) VALUES (
        NEW.id,
        'CREATE',
        'users',
        NEW.id,
        JSON_OBJECT(
            'username', NEW.username,
            'email', NEW.email,
            'role', NEW.role
        ),
        NOW()
    );
END //
DELIMITER ;

-- ========================================
-- 5. TRIGGER: Audit Log untuk UPDATE User
-- ========================================
DELIMITER //
CREATE TRIGGER trg_user_update_audit
AFTER UPDATE ON users
FOR EACH ROW
BEGIN
    IF OLD.username != NEW.username 
       OR OLD.email != NEW.email 
       OR OLD.role != NEW.role 
       OR OLD.is_active != NEW.is_active THEN
        
        INSERT INTO audit_log (
            user_id, 
            action, 
            resource, 
            resource_id, 
            details,
            created_at
        ) VALUES (
            NEW.id,
            'UPDATE',
            'users',
            NEW.id,
            JSON_OBJECT(
                'old_username', OLD.username,
                'new_username', NEW.username,
                'old_email', OLD.email,
                'new_email', NEW.email,
                'old_role', OLD.role,
                'new_role', NEW.role,
                'old_is_active', OLD.is_active,
                'new_is_active', NEW.is_active
            ),
            NOW()
        );
    END IF;
END //
DELIMITER ;

-- ========================================
-- 6. TRIGGER: Audit Log untuk DELETE User
-- ========================================
DELIMITER //
CREATE TRIGGER trg_user_delete_audit
BEFORE DELETE ON users
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (
        user_id, 
        action, 
        resource, 
        resource_id, 
        details,
        created_at
    ) VALUES (
        OLD.id,
        'DELETE',
        'users',
        OLD.id,
        JSON_OBJECT(
            'username', OLD.username,
            'email', OLD.email,
            'role', OLD.role
        ),
        NOW()
    );
END //
DELIMITER ;

-- ========================================
-- 7. TRIGGER: Update last_updated pada dokumen
-- ========================================
DELIMITER //
CREATE TRIGGER trg_dokumen_before_update
BEFORE UPDATE ON dokumen
FOR EACH ROW
BEGIN
    SET NEW.updated_at = NOW();
END //
DELIMITER ;

-- ========================================
-- 8. TRIGGER: Update last_updated pada users
-- ========================================
DELIMITER //
CREATE TRIGGER trg_user_before_update
BEFORE UPDATE ON users
FOR EACH ROW
BEGIN
    SET NEW.updated_at = NOW();
END //
DELIMITER ;

-- ========================================
-- 9. TRIGGER: Update last_updated pada dosen
-- ========================================
DELIMITER //
CREATE TRIGGER trg_dosen_before_update
BEFORE UPDATE ON dosen
FOR EACH ROW
BEGIN
    SET NEW.updated_at = NOW();
END //
DELIMITER ;

-- ========================================
-- 10. TRIGGER: Cek Similarity Tinggi setelah insert similarity
-- ========================================
DELIMITER //
CREATE TRIGGER trg_similarity_after_insert
AFTER INSERT ON similarity_results
FOR EACH ROW
BEGIN
    -- Jika similarity > 80%, tandai sebagai high similarity
    IF NEW.similarity_score >= 0.8 THEN
        UPDATE similarity_results 
        SET is_high_similarity = 1 
        WHERE id = NEW.id;
        
        -- Log ke audit
        INSERT INTO audit_log (
            user_id, 
            action, 
            resource, 
            resource_id, 
            details,
            created_at
        ) VALUES (
            NULL,
            'HIGH_SIMILARITY',
            'similarity_results',
            NEW.id,
            JSON_OBJECT(
                'source_dokumen_id', NEW.source_dokumen_id,
                'target_dokumen_id', NEW.target_dokumen_id,
                'similarity_score', NEW.similarity_score
            ),
            NOW()
        );
    END IF;
END //
DELIMITER ;

-- ========================================
-- 11. TRIGGER: Update total dokumen di kategori
-- ========================================
DELIMITER //
CREATE TRIGGER trg_dokumen_insert_update_kategori
AFTER INSERT ON dokumen
FOR EACH ROW
BEGIN
    -- Tidak ada kolom total_dokumen di tabel kategori,
    -- tapi trigger ini bisa digunakan untuk keperluan lain
    -- Atau bisa dihapus jika tidak diperlukan
END //
DELIMITER ;

-- ========================================
-- 12. TRIGGER: Update status dokumen setelah diproses
-- ========================================
DELIMITER //
CREATE TRIGGER trg_embedding_after_insert
AFTER INSERT ON embedding_vector
FOR EACH ROW
BEGIN
    -- Update status dokumen menjadi 'processed'
    UPDATE dokumen 
    SET status = 'processed' 
    WHERE id = NEW.dokumen_id;
END //
DELIMITER ;

-- ========================================
-- CEK TRIGGER YANG SUDAH ADA
-- ========================================
-- SELECT 
--     TRIGGER_NAME,
--     EVENT_MANIPULATION,
--     EVENT_OBJECT_TABLE,
--     ACTION_TIMING,
--     ACTION_STATEMENT
-- FROM information_schema.TRIGGERS
-- WHERE TRIGGER_SCHEMA = 'docuteach_ai';

-- ========================================
-- HAPUS TRIGGER (jika perlu reinstall)
-- ========================================
-- DROP TRIGGER IF EXISTS trg_dokumen_insert_audit;
-- DROP TRIGGER IF EXISTS trg_dokumen_update_audit;
-- DROP TRIGGER IF EXISTS trg_dokumen_delete_audit;
-- DROP TRIGGER IF EXISTS trg_user_insert_audit;
-- DROP TRIGGER IF EXISTS trg_user_update_audit;
-- DROP TRIGGER IF EXISTS trg_user_delete_audit;
-- DROP TRIGGER IF EXISTS trg_dokumen_before_update;
-- DROP TRIGGER IF EXISTS trg_user_before_update;
-- DROP TRIGGER IF EXISTS trg_dosen_before_update;
-- DROP TRIGGER IF EXISTS trg_similarity_after_insert;
-- DROP TRIGGER IF EXISTS trg_embedding_after_insert;