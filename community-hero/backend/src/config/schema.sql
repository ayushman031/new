-- Database Schema for Community Hero
-- PostgreSQL with PostGIS extension

-- Enable PostGIS for geospatial functionality
CREATE EXTENSION IF NOT EXISTS postgis;

-- Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    avatar_url TEXT,
    role VARCHAR(50) DEFAULT 'citizen' CHECK (role IN ('citizen', 'moderator', 'admin', 'municipality')),
    reputation_score INTEGER DEFAULT 0,
    verification_count INTEGER DEFAULT 0,
    reports_submitted INTEGER DEFAULT 0,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMP WITH TIME ZONE
);

-- Reports table (core entity)
CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- Location data (PostGIS geography type)
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    zip_code VARCHAR(20),
    country VARCHAR(100) DEFAULT 'USA',
    
    -- Content
    title VARCHAR(255) NOT NULL,
    description TEXT,
    image_urls TEXT[], -- Array of image URLs
    
    -- AI Analysis Results
    ai_category VARCHAR(100), -- e.g., 'pothole', 'streetlight', 'garbage'
    ai_severity VARCHAR(20) CHECK (ai_severity IN ('low', 'medium', 'high', 'critical')),
    ai_confidence_score DECIMAL(5, 2), -- 0-100
    ai_raw_response JSONB, -- Store full AI response for auditing
    
    -- Status tracking
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN 
        ('pending', 'verified', 'in_progress', 'resolved', 'rejected', 'duplicate')),
    priority INTEGER DEFAULT 5, -- 1=highest, 10=lowest (calculated from severity + verification)
    
    -- Verification metrics
    verification_count INTEGER DEFAULT 0,
    upvote_count INTEGER DEFAULT 0,
    downvote_count INTEGER DEFAULT 0,
    
    -- Assignment & resolution
    assigned_to UUID REFERENCES users(id), -- Municipality staff member
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolution_notes TEXT,
    resolution_image_urls TEXT[],
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    verified_at TIMESTAMP WITH TIME ZONE,
    
    -- Indexes for common queries
    CONSTRAINT valid_coordinates CHECK (
        ST_Y(location::geometry) BETWEEN -90 AND 90 AND
        ST_X(location::geometry) BETWEEN -180 AND 180
    )
);

-- Verifications table (community validation)
CREATE TABLE verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID REFERENCES reports(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    
    verification_type VARCHAR(20) DEFAULT 'confirm' CHECK (verification_type IN ('confirm', 'deny', 'spam')),
    comment TEXT,
    image_url TEXT, -- Optional photo evidence
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Prevent duplicate verifications
    UNIQUE(report_id, user_id)
);

-- Comments table for discussions
CREATE TABLE comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID REFERENCES reports(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    content TEXT NOT NULL,
    parent_comment_id UUID REFERENCES comments(id) ON DELETE CASCADE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Categories table (AI-suggested + manual)
CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    icon_url TEXT,
    default_severity VARCHAR(20) DEFAULT 'medium',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Report-Category many-to-many (for manual overrides)
CREATE TABLE report_categories (
    report_id UUID REFERENCES reports(id) ON DELETE CASCADE,
    category_id INTEGER REFERENCES categories(id) ON DELETE RESTRICT,
    is_primary BOOLEAN DEFAULT TRUE,
    added_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (report_id, category_id)
);

-- Activity log for audit trail
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID REFERENCES reports(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    action_type VARCHAR(50) NOT NULL, -- e.g., 'created', 'verified', 'status_changed'
    old_value JSONB,
    new_value JSONB,
    ip_address INET,
    user_agent TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Notifications table
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    report_id UUID REFERENCES reports(id) ON DELETE CASCADE,
    
    type VARCHAR(50) NOT NULL, -- e.g., 'verification_request', 'status_update', 'nearby_issue'
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Analytics/Metrics table for predictive insights
CREATE TABLE area_metrics (
    id SERIAL PRIMARY KEY,
    location GEOGRAPHY(POLYGON, 4326), -- Geographic area (neighborhood, district)
    area_name VARCHAR(255),
    
    total_reports INTEGER DEFAULT 0,
    resolved_reports INTEGER DEFAULT 0,
    avg_resolution_time_hours DECIMAL(10, 2),
    most_common_category VARCHAR(100),
    risk_score DECIMAL(5, 2), -- Calculated metric for proactive maintenance
    
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create spatial indexes for performance
CREATE INDEX idx_reports_location ON reports USING GIST (location);
CREATE INDEX idx_area_metrics_location ON area_metrics USING GIST (location);

-- Create regular indexes
CREATE INDEX idx_reports_status ON reports(status);
CREATE INDEX idx_reports_user_id ON reports(user_id);
CREATE INDEX idx_reports_created_at ON reports(created_at DESC);
CREATE INDEX idx_reports_ai_category ON reports(ai_category);
CREATE INDEX idx_reports_priority ON reports(priority);
CREATE INDEX idx_verifications_report_id ON verifications(report_id);
CREATE INDEX idx_comments_report_id ON comments(report_id);
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_users_email ON users(email);

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for automatic timestamp updates
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reports_updated_at BEFORE UPDATE ON reports
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to calculate priority based on severity and verifications
CREATE OR REPLACE FUNCTION calculate_report_priority()
RETURNS TRIGGER AS $$
DECLARE
    severity_weight INTEGER;
    verification_weight INTEGER;
BEGIN
    -- Severity weights
    CASE NEW.ai_severity
        WHEN 'critical' THEN severity_weight := 1;
        WHEN 'high' THEN severity_weight := 2;
        WHEN 'medium' THEN severity_weight := 3;
        WHEN 'low' THEN severity_weight := 4;
        ELSE severity_weight := 5;
    END CASE;
    
    -- Verification bonus (more verifications = higher priority)
    verification_weight := GREATEST(0, (10 - NEW.verification_count) / 2);
    
    NEW.priority := LEAST(10, GREATEST(1, severity_weight + verification_weight));
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to auto-calculate priority
CREATE TRIGGER calculate_report_priority_trigger
    BEFORE INSERT OR UPDATE ON reports
    FOR EACH ROW EXECUTE FUNCTION calculate_report_priority();

-- View for dashboard analytics
CREATE VIEW dashboard_stats AS
SELECT
    COUNT(*) as total_reports,
    COUNT(*) FILTER (WHERE status = 'resolved') as resolved_count,
    COUNT(*) FILTER (WHERE status = 'verified') as verified_count,
    COUNT(*) FILTER (WHERE status = 'pending') as pending_count,
    AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600) as avg_resolution_hours,
    COUNT(DISTINCT user_id) as active_users
FROM reports;

-- Insert default categories
INSERT INTO categories (name, slug, description, default_severity) VALUES
('Pothole', 'pothole', 'Road damage including potholes and cracks', 'medium'),
('Street Light', 'streetlight', 'Broken or non-functioning street lights', 'medium'),
('Water Leak', 'water-leak', 'Water main breaks and leaks', 'high'),
('Garbage/Litter', 'garbage', 'Illegal dumping or accumulated trash', 'low'),
('Sidewalk Damage', 'sidewalk-damage', 'Cracked or uneven sidewalks', 'medium'),
('Traffic Sign', 'traffic-sign', 'Damaged or missing traffic signs', 'medium'),
('Drainage Issue', 'drainage', 'Clogged drains or flooding', 'high'),
('Electrical Hazard', 'electrical-hazard', 'Exposed wires or electrical dangers', 'critical'),
('Graffiti', 'graffiti', 'Vandalism and graffiti', 'low'),
('Other', 'other', 'Issues not fitting other categories', 'low');
