-- Fix photos table for photo upload functionality
-- Run this in Supabase SQL Editor

-- 1. Add status column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'photos' AND column_name = 'status'
    ) THEN
        ALTER TABLE photos ADD COLUMN status TEXT DEFAULT 'pending';
    END IF;
END $$;

-- 2. Add location column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'photos' AND column_name = 'location'
    ) THEN
        ALTER TABLE photos ADD COLUMN location TEXT;
    END IF;
END $$;

-- 3. Add views column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'photos' AND column_name = 'views'
    ) THEN
        ALTER TABLE photos ADD COLUMN views INTEGER DEFAULT 0;
    END IF;
END $$;

-- 4. Drop existing RLS policies for photos
DROP POLICY IF EXISTS "Enable read access for all users" ON photos;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON photos;
DROP POLICY IF EXISTS "Enable update for photo owners" ON photos;
DROP POLICY IF EXISTS "Enable delete for photo owners and admins" ON photos;
DROP POLICY IF EXISTS "photos_select_policy" ON photos;
DROP POLICY IF EXISTS "photos_insert_policy" ON photos;
DROP POLICY IF EXISTS "photos_update_policy" ON photos;
DROP POLICY IF EXISTS "photos_delete_policy" ON photos;

-- 5. Enable RLS
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;

-- 6. Create new policies

-- Anyone can view approved photos
CREATE POLICY "photos_public_read" ON photos
    FOR SELECT
    USING (status = 'approved' OR status IS NULL);

-- Authenticated users can view their own photos (any status)
CREATE POLICY "photos_owner_read" ON photos
    FOR SELECT
    TO authenticated
    USING (uploader_id = auth.uid());

-- Authenticated users can insert photos
CREATE POLICY "photos_authenticated_insert" ON photos
    FOR INSERT
    TO authenticated
    WITH CHECK (uploader_id = auth.uid());

-- Users can update their own photos
CREATE POLICY "photos_owner_update" ON photos
    FOR UPDATE
    TO authenticated
    USING (uploader_id = auth.uid());

-- Users can delete their own photos
CREATE POLICY "photos_owner_delete" ON photos
    FOR DELETE
    TO authenticated
    USING (uploader_id = auth.uid());

-- Grant permissions
GRANT ALL ON photos TO authenticated;
GRANT SELECT ON photos TO anon;

-- Verify
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'photos'
ORDER BY ordinal_position;
