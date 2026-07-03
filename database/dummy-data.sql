-- Dummy Data for Testing

-- Insert Program Studi
INSERT INTO program_studi (kode, nama, jenjang, akreditasi) VALUES
('SI', 'Sistem Informasi', 'S1', 'A'),
('TI', 'Teknik Informatika', 'S1', 'A'),
('DKV', 'Desain Komunikasi Visual', 'S1', 'B'),
('MI', 'Manajemen Informatika', 'D4', 'B');

-- Insert Dosen
INSERT INTO dosen (user_id, nidn, nama_lengkap, gelar_depan, gelar_belakang, email, program_studi_id) VALUES
(1, '1234567890', 'Ahmad Rizal', 'Dr.', 'S.Kom., M.Kom.', 'ahmad.rizal@univ.ac.id', 1);

-- Insert more dosen (with dummy users)
INSERT INTO users (username, email, password_hash, role, role_id) VALUES
('dosen1', 'dosen1@univ.ac.id', '$2b$10$YQxV6VdJ6dJ6dJ6dJ6dJ6uYQxV6VdJ6dJ6dJ6dJ6dJ6uYQxV6VdJ6', 'dosen', 2),
('dosen2', 'dosen2@univ.ac.id', '$2b$10$YQxV6VdJ6dJ6dJ6dJ6dJ6uYQxV6VdJ6dJ6dJ6dJ6dJ6uYQxV6VdJ6', 'dosen', 2);

INSERT INTO dosen (user_id, nidn, nama_lengkap, gelar_depan, gelar_belakang, email, program_studi_id) VALUES
(2, '0987654321', 'Siti Rahayu', 'Dra.', 'M.Si.', 'siti.rahayu@univ.ac.id', 2),
(3, '1122334455', 'Budi Santoso', 'Dr.', 'S.T., M.T.', 'budi.santoso@univ.ac.id', 1);

-- Insert Mata Kuliah
INSERT INTO mata_kuliah (kode, nama, sks, semester, program_studi_id, dosen_pengampu_id) VALUES
('SI101', 'Pemrograman Web', 3, 3, 1, 1),
('SI102', 'Basis Data', 3, 3, 1, 1),
('SI103', 'Analisis dan Perancangan Sistem', 3, 5, 1, 3),
('TI101', 'Algoritma dan Struktur Data', 4, 2, 2, 2),
('TI102', 'Jaringan Komputer', 3, 4, 2, 2),
('DKV101', 'Desain Grafis', 3, 3, 3, 3);

-- Insert Dummy Documents
INSERT INTO dokumen (judul, deskripsi, nama_file, ukuran_file, tipe_file, path_file, kategori_id, semester_id, mata_kuliah_id, dosen_id, status, is_public) VALUES
('RPS Pemrograman Web', 'Rencana Pembelajaran Semester mata kuliah Pemrograman Web', 'rps-pemweb.pdf', 1024000, 'application/pdf', 'uploads/2024/ganjil/RPS/rps-pemweb.pdf', 1, 1, 1, 1, 'processed', TRUE),
('Silabus Pemrograman Web', 'Silabus mata kuliah Pemrograman Web', 'silabus-pemweb.pdf', 512000, 'application/pdf', 'uploads/2024/ganjil/Silabus/silabus-pemweb.pdf', 2, 1, 1, 1, 'processed', TRUE),
('Modul Praktikum Basis Data', 'Modul praktikum untuk mata kuliah Basis Data', 'modul-basdat.pdf', 2048000, 'application/pdf', 'uploads/2024/ganjil/Modul/modul-basdat.pdf', 4, 1, 2, 1, 'processed', FALSE),
('Kontrak Perkuliahan Pemrograman Web', 'Kontrak perkuliahan untuk mata kuliah Pemrograman Web', 'kontrak-pemweb.pdf', 256000, 'application/pdf', 'uploads/2024/ganjil/Kontrak/kontrak-pemweb.pdf', 3, 1, 1, 1, 'processed', TRUE),
('Soal UTS Basis Data', 'Soal Ujian Tengah Semester Basis Data', 'uts-basdat.pdf', 128000, 'application/pdf', 'uploads/2024/ganjil/UTS/uts-basdat.pdf', 5, 1, 2, 1, 'processed', TRUE);

-- Insert dummy embeddings (simplified)
INSERT INTO embedding_vector (dokumen_id, embedding_json, embedding_text) VALUES
(1, '[0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9,1.0]', '[0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9,1.0]'),
(2, '[0.15,0.25,0.35,0.45,0.55,0.65,0.75,0.85,0.95,1.05]', '[0.15,0.25,0.35,0.45,0.55,0.65,0.75,0.85,0.95,1.05]'),
(3, '[0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9,1.0,1.1]', '[0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9,1.0,1.1]'),
(4, '[0.12,0.22,0.32,0.42,0.52,0.62,0.72,0.82,0.92,1.02]', '[0.12,0.22,0.32,0.42,0.52,0.62,0.72,0.82,0.92,1.02]'),
(5, '[0.18,0.28,0.38,0.48,0.58,0.68,0.78,0.88,0.98,1.08]', '[0.18,0.28,0.38,0.48,0.58,0.68,0.78,0.88,0.98,1.08]');

-- Insert dummy similarity results
INSERT INTO similarity_results (source_dokumen_id, target_dokumen_id, similarity_score, is_high_similarity) VALUES
(1, 2, 0.85, TRUE),
(1, 4, 0.72, FALSE),
(2, 1, 0.85, TRUE),
(3, 5, 0.92, TRUE),
(3, 2, 0.65, FALSE),
(4, 1, 0.72, FALSE),
(5, 3, 0.92, TRUE);