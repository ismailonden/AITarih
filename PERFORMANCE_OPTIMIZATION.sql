-- =============================================
-- PERFORMANCE OPTIMIZATION INDEXES
-- AI TARIH - Hızlandırma Paketi
-- =============================================

-- 1. PHOTOS TABLOSU İÇİN INDEKSLER (En kritik yer)
-- "status" sorgularını hızlandırır
CREATE INDEX IF NOT EXISTS idx_photos_status ON photos(status);

-- "created_at" sıralamalarını hızlandırır
CREATE INDEX IF NOT EXISTS idx_photos_created_at_desc ON photos(created_at DESC);

-- "uploader_id" sorgularını hızlandırır
CREATE INDEX IF NOT EXISTS idx_photos_uploader_id ON photos(uploader_id);

-- "year" filtresini hızlandırır
CREATE INDEX IF NOT EXISTS idx_photos_year ON photos(year);

-- KOMPOZİT INDEKSLER (Birlikte kullanıldıklarında çok hızlıdır)
CREATE INDEX IF NOT EXISTS idx_photos_status_created_at ON photos(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_photos_uploader_id_created_at ON photos(uploader_id, created_at DESC);


-- 2. PROFILES TABLOSU İÇİN INDEKSLER
-- Kullanıcı arama ve listeleme
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);
-- Username veya email olmayabilir, hata vermemesi için kontrol etmeyelim (zaten unique constraint index oluşturur)


-- 3. NOTIFICATIONS & COMMENTS HIZLANDIRMA
-- Bildirimleri getirirken (Çan simgesi) - Sütun adı 'read' veya 'is_read' olabilir, ikisini de deneriz
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'read') THEN
        CREATE INDEX IF NOT EXISTS idx_notifications_user_id_read ON notifications(user_id, read);
    ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'is_read') THEN
        CREATE INDEX IF NOT EXISTS idx_notifications_user_id_is_read ON notifications(user_id, is_read);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);

-- Bir fotoğrafın yorumlarını getirirken
CREATE INDEX IF NOT EXISTS idx_comments_photo_id_created_at ON comments(photo_id, created_at ASC);


-- 4. VERITABANI ISTATISTIKLERINI GUNCELLE (Query Planner için)
ANALYZE photos;
ANALYZE profiles;
ANALYZE comments;
ANALYZE notifications;

-- BİLGİ VER
SELECT 
    tablename, 
    indexname, 
    indexdef 
FROM pg_indexes 
WHERE schemaname = 'public' 
ORDER BY tablename, indexname;
