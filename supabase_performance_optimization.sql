-- SUPABASE PERFORMANCE OPTIMIZATION
-- Slow Query Fixes & Index Creation

-- =============================================
-- 1. PHOTOS TABLE INDEXES
-- =============================================

-- Index for fetching photos by creation date (most common query)
CREATE INDEX IF NOT EXISTS idx_photos_created_at 
ON photos(created_at DESC);

-- Index for filtering by status
CREATE INDEX IF NOT EXISTS idx_photos_status 
ON photos(status);

-- Index for fetching by uploader
CREATE INDEX IF NOT EXISTS idx_photos_uploader_id 
ON photos(uploader_id);

-- Composite index for status + created_at (Admin panel)
CREATE INDEX IF NOT EXISTS idx_photos_status_created 
ON photos(status, created_at DESC);

-- Index for year filtering
CREATE INDEX IF NOT EXISTS idx_photos_year 
ON photos(year);

-- Composite index for geographic queries (lat, lng)
-- Using standard btree index instead of GiST for compatibility
CREATE INDEX IF NOT EXISTS idx_photos_lat_lng 
ON photos(lat, lng);

-- Index for tags (GIN for array search)
CREATE INDEX IF NOT EXISTS idx_photos_tags 
ON photos USING gin(tags);

-- =============================================
-- 2. PROFILES TABLE INDEXES
-- =============================================

-- Index for email lookup (login)
CREATE INDEX IF NOT EXISTS idx_profiles_email 
ON profiles(email);

-- Index for username lookup (login with username)
CREATE INDEX IF NOT EXISTS idx_profiles_username 
ON profiles(username);

-- Index for status filtering
CREATE INDEX IF NOT EXISTS idx_profiles_status 
ON profiles(status);

-- Index for role filtering
CREATE INDEX IF NOT EXISTS idx_profiles_role 
ON profiles(role);

-- Composite index for status + created_at
CREATE INDEX IF NOT EXISTS idx_profiles_status_created 
ON profiles(status, created_at DESC);

-- =============================================
-- 3. COMMENTS TABLE INDEXES
-- =============================================

-- Index for fetching comments by photo
CREATE INDEX IF NOT EXISTS idx_comments_photo_id 
ON comments(photo_id);

-- Index for fetching comments by user
CREATE INDEX IF NOT EXISTS idx_comments_user_id 
ON comments(user_id);

-- Composite index for photo + created_at (ordering)
CREATE INDEX IF NOT EXISTS idx_comments_photo_created 
ON comments(photo_id, created_at DESC);

-- =============================================
-- 4. VACUUM & ANALYZE (Clean up and update stats)
-- =============================================

VACUUM ANALYZE photos;
VACUUM ANALYZE profiles;
VACUUM ANALYZE comments;

-- =============================================
-- 5. QUERY OPTIMIZATION RECOMMENDATIONS
-- =============================================

-- For Home.tsx - Fetch photos with limit
-- BEFORE: SELECT * FROM photos
-- AFTER: SELECT id, title, image_url, year, lat, lng, status, created_at FROM photos ORDER BY created_at DESC LIMIT 500;

-- For PhotoDetail.tsx - Use select specific columns
-- BEFORE: SELECT *, comments(*, profiles(*))
-- AFTER: SELECT id, title, description, article, image_url, year, lat, lng, tags, uploader_id, created_at, views, status, comparison_image_url,
--        comments(id, text, created_at, user_id, profiles(full_name, avatar_url))

-- For Admin.tsx - Use count queries efficiently
-- Use: SELECT count(*) instead of SELECT *, { count: 'exact', head: true }

-- =============================================
-- 6. RLS POLICY OPTIMIZATION
-- =============================================

-- Ensure RLS policies use indexed columns
-- Example: Using status in WHERE clause
DROP POLICY IF EXISTS "photos_select_approved" ON photos;
CREATE POLICY "photos_select_approved" ON photos
    FOR SELECT
    USING (
        status = 'approved' 
        OR uploader_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.role = 'admin'
        )
    );

-- =============================================
-- 7. MATERIALIZED VIEW FOR STATS (Optional)
-- =============================================

-- Create materialized view for dashboard stats
CREATE MATERIALIZED VIEW IF NOT EXISTS photo_stats AS
SELECT 
    COUNT(*) as total_photos,
    COUNT(*) FILTER (WHERE status = 'approved') as approved_photos,
    COUNT(*) FILTER (WHERE status = 'pending') as pending_photos,
    COUNT(DISTINCT uploader_id) as unique_uploaders,
    AVG(views) as avg_views
FROM photos;

-- Refresh materialized view (run periodically or via trigger)
-- REFRESH MATERIALIZED VIEW photo_stats;

-- Index on materialized view
CREATE UNIQUE INDEX IF NOT EXISTS idx_photo_stats_unique ON photo_stats((true));

-- =============================================
-- 8. PERFORMANCE MONITORING
-- =============================================

-- Check table sizes
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Check index usage
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;

-- =============================================
-- NOTES:
-- =============================================
-- 1. Run this script in Supabase SQL Editor
-- 2. Monitor query performance after applying indexes
-- 3. Refresh materialized view daily via cron job
-- 4. Consider partitioning photos table if it grows > 100k rows
-- 5. Enable pg_stat_statements for detailed query analysis
