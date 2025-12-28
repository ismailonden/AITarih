-- ==============================================
-- PRODUCTION READY SUPABASE SETUP
-- History Map Explorer - Final Configuration
-- ==============================================

-- 1. DISABLE RLS FOR PRODUCTION (Temporary - until proper policies are set)
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE photos DISABLE ROW LEVEL SECURITY;
ALTER TABLE comments DISABLE ROW LEVEL SECURITY;
ALTER TABLE likes DISABLE ROW LEVEL SECURITY;
ALTER TABLE notifications DISABLE ROW LEVEL SECURITY;

-- 2. FIX INCREMENT_VIEWS FUNCTION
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

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.increment_views(uuid) TO anon, authenticated, service_role;

-- 3. ENSURE INDEXES EXIST (Performance)
CREATE INDEX IF NOT EXISTS idx_photos_created_at ON photos(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_photos_status ON photos(status);
CREATE INDEX IF NOT EXISTS idx_photos_uploader_id ON photos(uploader_id);
CREATE INDEX IF NOT EXISTS idx_photos_year ON photos(year);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);
CREATE INDEX IF NOT EXISTS idx_comments_photo_id ON comments(photo_id);

-- 4. ADMIN USER SETUP (Set your admin email here)
UPDATE auth.users
SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
WHERE email = 'gururcokgungordu@gmail.com';

UPDATE profiles
SET role = 'admin', status = 'approved'
WHERE email = 'gururcokgungordu@gmail.com';

-- 5. VERIFY SETUP
SELECT 'Tables RLS Status:' as info;
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('profiles', 'photos', 'comments', 'likes', 'notifications');

SELECT 'Admin Users:' as info;
SELECT id, email, role, status FROM profiles WHERE role = 'admin';

-- ==============================================
-- RUN THIS SCRIPT IN SUPABASE SQL EDITOR
-- ==============================================
