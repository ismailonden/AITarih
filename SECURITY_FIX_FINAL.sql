-- =============================================
-- AI TARIH - SUPABASE SECURITY FINAL FIX
-- Tüm tabloları güvenli hale getirir
-- Supabase SQL Editor'da çalıştırın
-- =============================================

-- =============================================
-- ADIM 1: TÜM ESKİ POLICY'LERİ TEMİZLE
-- =============================================
DO $$ 
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public') LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', r.policyname, r.tablename);
    END LOOP;
END $$;

-- =============================================
-- ADIM 2: TÜM TABLOLARDA RLS AÇ
-- =============================================
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Settings tablosu varsa (yoksa hata vermez)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'settings') THEN
        EXECUTE 'ALTER TABLE settings ENABLE ROW LEVEL SECURITY';
    END IF;
END $$;

-- =============================================
-- ADIM 3: PHOTOS POLİCY'LERİ
-- =============================================

-- Herkes onaylı fotoları görebilir
CREATE POLICY "photos_select_approved" ON photos
    FOR SELECT
    TO anon, authenticated
    USING (status = 'approved' OR status IS NULL);

-- Giriş yapmış kullanıcılar kendi fotoğraflarını görebilir (onay durumundan bağımsız)
CREATE POLICY "photos_select_own" ON photos
    FOR SELECT
    TO authenticated
    USING (uploader_id = auth.uid());

-- Admin tüm fotoğrafları görebilir
CREATE POLICY "photos_select_admin" ON photos
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- Giriş yapmış kullanıcılar fotoğraf yükleyebilir
CREATE POLICY "photos_insert" ON photos
    FOR INSERT
    TO authenticated
    WITH CHECK (uploader_id = auth.uid());

-- Sahip kendi fotoğrafını güncelleyebilir
CREATE POLICY "photos_update_own" ON photos
    FOR UPDATE
    TO authenticated
    USING (uploader_id = auth.uid());

-- Admin her fotoğrafı güncelleyebilir (onay/red)
CREATE POLICY "photos_update_admin" ON photos
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- Sahip kendi fotoğrafını silebilir
CREATE POLICY "photos_delete_own" ON photos
    FOR DELETE
    TO authenticated
    USING (uploader_id = auth.uid());

-- Admin her fotoğrafı silebilir
CREATE POLICY "photos_delete_admin" ON photos
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- =============================================
-- ADIM 4: PROFILES POLİCY'LERİ
-- =============================================

-- Herkes profilleri görebilir (giriş ve kullanıcı listesi için gerekli)
CREATE POLICY "profiles_select" ON profiles
    FOR SELECT
    TO anon, authenticated
    USING (true);

-- Kullanıcı kendi profilini oluşturabilir (signup trigger ve manual)
CREATE POLICY "profiles_insert_own" ON profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (id = auth.uid());

-- Anon kullanıcılar da profil ekleyebilir (signup sırasında)
CREATE POLICY "profiles_insert_anon" ON profiles
    FOR INSERT
    TO anon
    WITH CHECK (true);

-- Service role her şeyi yapabilir (trigger'lar için)
CREATE POLICY "profiles_service" ON profiles
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Kullanıcı kendi profilini güncelleyebilir
CREATE POLICY "profiles_update_own" ON profiles
    FOR UPDATE
    TO authenticated
    USING (id = auth.uid());

-- Admin herkesinkini güncelleyebilir (onay, rol değişikliği vb.)
CREATE POLICY "profiles_update_admin" ON profiles
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- Admin profil silebilir
CREATE POLICY "profiles_delete_admin" ON profiles
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- =============================================
-- ADIM 5: COMMENTS POLİCY'LERİ
-- =============================================

-- Herkes yorumları görebilir
CREATE POLICY "comments_select" ON comments
    FOR SELECT
    TO anon, authenticated
    USING (true);

-- Giriş yapmış kullanıcılar yorum ekleyebilir
CREATE POLICY "comments_insert" ON comments
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());

-- Yorum sahibi düzenleyebilir
CREATE POLICY "comments_update_own" ON comments
    FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid());

-- Yorum sahibi veya admin silebilir
CREATE POLICY "comments_delete_own" ON comments
    FOR DELETE
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "comments_delete_admin" ON comments
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- =============================================
-- ADIM 6: LIKES POLİCY'LERİ
-- =============================================

-- Herkes beğenileri görebilir
CREATE POLICY "likes_select" ON likes
    FOR SELECT
    TO anon, authenticated
    USING (true);

-- Giriş yapmış kullanıcılar beğenebilir
CREATE POLICY "likes_insert" ON likes
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());

-- Kendi beğenisini kaldırabilir
CREATE POLICY "likes_delete_own" ON likes
    FOR DELETE
    TO authenticated
    USING (user_id = auth.uid());

-- =============================================
-- ADIM 7: NOTIFICATIONS POLİCY'LERİ
-- =============================================

-- Kullanıcı sadece kendi bildirimlerini görebilir
CREATE POLICY "notifications_select_own" ON notifications
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- Sistem/service role bildirim oluşturabilir
CREATE POLICY "notifications_insert_service" ON notifications
    FOR INSERT
    TO service_role
    WITH CHECK (true);

-- Authenticated kullanıcılar da bildirim oluşturabilir (trigger'lar için)
CREATE POLICY "notifications_insert_auth" ON notifications
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- Kullanıcı kendi bildirimlerini güncelleyebilir (okundu işaretleme)
CREATE POLICY "notifications_update_own" ON notifications
    FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid());

-- Kullanıcı kendi bildirimlerini silebilir
CREATE POLICY "notifications_delete_own" ON notifications
    FOR DELETE
    TO authenticated
    USING (user_id = auth.uid());

-- =============================================
-- ADIM 8: SETTINGS POLİCY'LERİ
-- =============================================
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'settings') THEN
        -- Herkes ayarları okuyabilir (site ayarları)
        EXECUTE 'CREATE POLICY "settings_select" ON settings FOR SELECT TO anon, authenticated USING (true)';
        -- Sadece admin değiştirebilir
        EXECUTE 'CREATE POLICY "settings_update_admin" ON settings FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = ''admin''))';
        EXECUTE 'CREATE POLICY "settings_insert_admin" ON settings FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = ''admin''))';
        EXECUTE 'CREATE POLICY "settings_delete_admin" ON settings FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = ''admin''))';
    END IF;
END $$;

-- =============================================
-- ADIM 9: FONKSİYONLAR (search_path güvenliği)
-- =============================================

-- increment_views güvenli fonksiyon (RLS'yi bypass eder)
CREATE OR REPLACE FUNCTION public.increment_views(photo_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.photos
  SET views = COALESCE(views, 0) + 1
  WHERE id = photo_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_views(uuid) TO anon, authenticated, service_role;

-- Mevcut fonksiyonlarda search_path düzelt (hata verirse yoksay)
DO $$ BEGIN
    EXECUTE 'ALTER FUNCTION public.handle_new_user() SET search_path = ''''';
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
    EXECUTE 'ALTER FUNCTION public.create_notification() SET search_path = ''''';
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
    EXECUTE 'ALTER FUNCTION public.notify_admins_new_user() SET search_path = ''''';
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
    EXECUTE 'ALTER FUNCTION public.notify_admins_new_photo() SET search_path = ''''';
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
    EXECUTE 'ALTER FUNCTION public.notify_user_photo_status() SET search_path = ''''';
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
    EXECUTE 'ALTER FUNCTION public.notify_photo_owner_comment() SET search_path = ''''';
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
    EXECUTE 'ALTER FUNCTION public.notify_photo_owner_like() SET search_path = ''''';
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- =============================================
-- ADIM 10: İZİNLERİ DÜZENLE
-- =============================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- =============================================
-- ADIM 11: DOĞRULAMA
-- =============================================
SELECT '✅ RLS Durumu:' as info;
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('profiles', 'photos', 'comments', 'likes', 'notifications', 'settings')
ORDER BY tablename;

SELECT '✅ Aktif Policy Sayısı:' as info;
SELECT tablename, COUNT(*) as policy_count
FROM pg_policies 
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;
