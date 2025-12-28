-- Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL, -- 'new_user', 'new_photo', 'comment', 'like', 'photo_approved', 'photo_rejected'
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(500), -- URL to navigate when clicked
    read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    metadata JSONB -- Extra data like photo_id, comment_id, etc.
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);

-- RLS Policies
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Users can only see their own notifications
CREATE POLICY "Users can view own notifications" ON notifications
    FOR SELECT USING (auth.uid() = user_id);

-- Admins can see all notifications
CREATE POLICY "Admins can view all notifications" ON notifications
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
        )
    );

-- System can insert notifications (via service role or functions)
CREATE POLICY "System can insert notifications" ON notifications
    FOR INSERT WITH CHECK (true);

-- Users can update their own notifications (mark as read)
CREATE POLICY "Users can update own notifications" ON notifications
    FOR UPDATE USING (auth.uid() = user_id);

-- Function to create notification
CREATE OR REPLACE FUNCTION create_notification(
    p_user_id UUID,
    p_type VARCHAR,
    p_title VARCHAR,
    p_message TEXT,
    p_link VARCHAR DEFAULT NULL,
    p_metadata JSONB DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    notification_id UUID;
BEGIN
    INSERT INTO notifications (user_id, type, title, message, link, metadata)
    VALUES (p_user_id, p_type, p_title, p_message, p_link, p_metadata)
    RETURNING id INTO notification_id;
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: Notify admins when new user registers
CREATE OR REPLACE FUNCTION notify_admins_new_user()
RETURNS TRIGGER AS $$
DECLARE
    admin_record RECORD;
BEGIN
    -- Send notification to all admins
    FOR admin_record IN 
        SELECT id FROM profiles WHERE role = 'admin'
    LOOP
        PERFORM create_notification(
            admin_record.id,
            'new_user',
            'New User Registration',
            'A new user "' || COALESCE(NEW.full_name, NEW.username, 'Unknown') || '" has registered and is pending approval.',
            '/admin?view=users',
            jsonb_build_object('user_id', NEW.id)
        );
    END LOOP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_notify_admins_new_user
    AFTER INSERT ON profiles
    FOR EACH ROW
    WHEN (NEW.status = 'pending')
    EXECUTE FUNCTION notify_admins_new_user();

-- Trigger: Notify admins when new photo is uploaded
CREATE OR REPLACE FUNCTION notify_admins_new_photo()
RETURNS TRIGGER AS $$
DECLARE
    admin_record RECORD;
    uploader_name TEXT;
BEGIN
    -- Get uploader name
    SELECT COALESCE(full_name, username, 'Unknown') INTO uploader_name
    FROM profiles WHERE id = NEW.uploader_id;
    
    -- Send notification to all admins
    FOR admin_record IN 
        SELECT id FROM profiles WHERE role = 'admin'
    LOOP
        PERFORM create_notification(
            admin_record.id,
            'new_photo',
            'New Photo Uploaded',
            uploader_name || ' uploaded a new photo: "' || NEW.title || '"',
            '/admin?view=photos',
            jsonb_build_object('photo_id', NEW.id)
        );
    END LOOP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_notify_admins_new_photo
    AFTER INSERT ON photos
    FOR EACH ROW
    WHEN (NEW.status = 'pending')
    EXECUTE FUNCTION notify_admins_new_photo();

-- Trigger: Notify user when their photo is approved/rejected
CREATE OR REPLACE FUNCTION notify_user_photo_status()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status != OLD.status AND NEW.status IN ('approved', 'rejected') THEN
        PERFORM create_notification(
            NEW.uploader_id,
            'photo_' || NEW.status,
            'Photo ' || CASE WHEN NEW.status = 'approved' THEN 'Approved' ELSE 'Rejected' END,
            'Your photo "' || NEW.title || '" has been ' || NEW.status || '.',
            '/photo/' || NEW.id,
            jsonb_build_object('photo_id', NEW.id, 'status', NEW.status)
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_notify_user_photo_status
    AFTER UPDATE ON photos
    FOR EACH ROW
    EXECUTE FUNCTION notify_user_photo_status();

-- Comments table (if not exists)
CREATE TABLE IF NOT EXISTS comments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    photo_id UUID REFERENCES photos(id) ON DELETE CASCADE,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_photo_id ON comments(photo_id);
CREATE INDEX IF NOT EXISTS idx_comments_user_id ON comments(user_id);

ALTER TABLE comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view comments" ON comments FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create comments" ON comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own comments" ON comments FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own comments" ON comments FOR DELETE USING (auth.uid() = user_id);

-- Trigger: Notify photo owner when someone comments
CREATE OR REPLACE FUNCTION notify_photo_owner_comment()
RETURNS TRIGGER AS $$
DECLARE
    photo_owner_id UUID;
    commenter_name TEXT;
    photo_title TEXT;
BEGIN
    -- Get photo owner and title
    SELECT uploader_id, title INTO photo_owner_id, photo_title
    FROM photos WHERE id = NEW.photo_id;
    
    -- Don't notify if user comments on their own photo
    IF photo_owner_id = NEW.user_id THEN
        RETURN NEW;
    END IF;
    
    -- Get commenter name
    SELECT COALESCE(full_name, username, 'Someone') INTO commenter_name
    FROM profiles WHERE id = NEW.user_id;
    
    -- Send notification
    PERFORM create_notification(
        photo_owner_id,
        'comment',
        'New Comment',
        commenter_name || ' commented on your photo "' || photo_title || '"',
        '/photo/' || NEW.photo_id,
        jsonb_build_object('photo_id', NEW.photo_id, 'comment_id', NEW.id)
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_notify_photo_owner_comment
    AFTER INSERT ON comments
    FOR EACH ROW
    EXECUTE FUNCTION notify_photo_owner_comment();

-- Likes table (if not exists)
CREATE TABLE IF NOT EXISTS likes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    photo_id UUID REFERENCES photos(id) ON DELETE CASCADE,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(photo_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_likes_photo_id ON likes(photo_id);
CREATE INDEX IF NOT EXISTS idx_likes_user_id ON likes(user_id);

ALTER TABLE likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view likes" ON likes FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create likes" ON likes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own likes" ON likes FOR DELETE USING (auth.uid() = user_id);

-- Trigger: Notify photo owner when someone likes
CREATE OR REPLACE FUNCTION notify_photo_owner_like()
RETURNS TRIGGER AS $$
DECLARE
    photo_owner_id UUID;
    liker_name TEXT;
    photo_title TEXT;
BEGIN
    -- Get photo owner and title
    SELECT uploader_id, title INTO photo_owner_id, photo_title
    FROM photos WHERE id = NEW.photo_id;
    
    -- Don't notify if user likes their own photo
    IF photo_owner_id = NEW.user_id THEN
        RETURN NEW;
    END IF;
    
    -- Get liker name
    SELECT COALESCE(full_name, username, 'Someone') INTO liker_name
    FROM profiles WHERE id = NEW.user_id;
    
    -- Send notification
    PERFORM create_notification(
        photo_owner_id,
        'like',
        'New Like',
        liker_name || ' liked your photo "' || photo_title || '"',
        '/photo/' || NEW.photo_id,
        jsonb_build_object('photo_id', NEW.photo_id)
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_notify_photo_owner_like
    AFTER INSERT ON likes
    FOR EACH ROW
    EXECUTE FUNCTION notify_photo_owner_like();
