-- =============================================
-- SUPABASE SECURITY FIXES
-- Run this in Supabase SQL Editor
-- =============================================

-- 1. Fix Function Search Path Mutable issues
-- Set search_path to prevent SQL injection

ALTER FUNCTION public.notify_photo_owner_like() SET search_path = '';
ALTER FUNCTION public.create_notification() SET search_path = '';
ALTER FUNCTION public.notify_admins_new_user() SET search_path = '';
ALTER FUNCTION public.notify_admins_new_photo() SET search_path = '';
ALTER FUNCTION public.notify_user_photo_status() SET search_path = '';
ALTER FUNCTION public.notify_photo_owner_comment() SET search_path = '';
ALTER FUNCTION public.handle_new_user() SET search_path = '';
ALTER FUNCTION public.increment_views() SET search_path = '';

-- 2. Alternative: If above fails, recreate functions with SECURITY DEFINER and search_path

-- Example for handle_new_user (apply same pattern to others if needed):
-- CREATE OR REPLACE FUNCTION public.handle_new_user()
-- RETURNS TRIGGER
-- LANGUAGE plpgsql
-- SECURITY DEFINER
-- SET search_path = ''
-- AS $$
-- BEGIN
--   INSERT INTO public.profiles (id, email, full_name, created_at)
--   VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', ''), NOW());
--   RETURN NEW;
-- END;
-- $$;

-- =============================================
-- 3. RLS POLICIES - Production Ready
-- =============================================

-- Enable RLS on all tables
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- DROP all existing policies first
DO $$ 
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public') LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', r.policyname, r.tablename);
    END LOOP;
END $$;

-- PHOTOS Policies
CREATE POLICY "photos_select" ON photos FOR SELECT USING (true);
CREATE POLICY "photos_insert" ON photos FOR INSERT TO authenticated WITH CHECK (auth.uid() = uploader_id);
CREATE POLICY "photos_update" ON photos FOR UPDATE TO authenticated USING (
    auth.uid() = uploader_id 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "photos_delete" ON photos FOR DELETE TO authenticated USING (
    auth.uid() = uploader_id 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- PROFILES Policies
CREATE POLICY "profiles_select" ON profiles FOR SELECT USING (true);
CREATE POLICY "profiles_insert" ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update" ON profiles FOR UPDATE TO authenticated USING (
    auth.uid() = id 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- COMMENTS Policies
CREATE POLICY "comments_select" ON comments FOR SELECT USING (true);
CREATE POLICY "comments_insert" ON comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "comments_update" ON comments FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "comments_delete" ON comments FOR DELETE TO authenticated USING (
    auth.uid() = user_id 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- LIKES Policies
CREATE POLICY "likes_select" ON likes FOR SELECT USING (true);
CREATE POLICY "likes_insert" ON likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "likes_delete" ON likes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- NOTIFICATIONS Policies
CREATE POLICY "notifications_select" ON notifications FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "notifications_update" ON notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- =============================================
-- 4. GRANT necessary permissions
-- =============================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON photos, comments, likes, notifications TO authenticated;
GRANT UPDATE ON profiles TO authenticated;

-- =============================================
-- NOTES:
-- =============================================
-- For "Leaked Password Protection Disabled":
-- Go to Supabase Dashboard -> Authentication -> Providers -> Email
-- Enable "Leaked Password Protection" toggle
-- This cannot be done via SQL, must be done in dashboard
