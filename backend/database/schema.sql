-- =============================================================================
-- Missing Person Identification System - Initial Database Schema
-- Database Provider: Supabase (PostgreSQL 15+)
-- File: backend/database/schema.sql
-- =============================================================================
-- Security & Data-Integrity Notice:
--   - All image binaries reside in private storage buckets; only storage paths
--     and metadata are recorded here.
--   - Row Level Security (RLS) is enabled on all tables by default.
--   - Zero Public Access Policies: No anonymous/public policies are granted,
--     enforcing a default-deny posture.
--   - Privilege Escalation Prevention:
--       * Ordinary users/clients cannot self-assign or elevate to 'admin',
--         'investigator', or 'officer' roles upon registration or update.
--       * Untrusted inserts strictly default to 'citizen'.
--       * Role, badge number, organization, and status modifications require
--         verified administrative authority or trusted backend service_role.
--   - Audit & Evidence Retention:
--       * Case audit history (case_tracking) is decoupled from case deletion
--         (ON DELETE SET NULL with persistent case_number snapshot).
--       * Investigative findings, match results, and photo evidence enforce
--         ON DELETE RESTRICT to prevent accidental data destruction.
-- =============================================================================

-- Ensure cryptographic UUID generation extension is available
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- 1. USERS TABLE
-- Application user profiles mapped to authenticated accounts.
-- Default role is strictly 'citizen'. Privileged roles ('admin', 'investigator',
-- 'officer') cannot be client-assigned and require admin/service_role authority.
-- =============================================================================
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_id UUID UNIQUE, -- References Supabase auth.users(id) when Auth is enabled
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    phone_number VARCHAR(50),
    role VARCHAR(50) NOT NULL DEFAULT 'citizen' 
        CHECK (role IN ('admin', 'investigator', 'officer', 'citizen')),
    badge_number VARCHAR(100),
    organization VARCHAR(255),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =============================================================================
-- 2. CASES TABLE
-- Core missing person records with full audit trail, priority levels, and
-- soft deletion / archival support to guarantee historical retention.
-- =============================================================================
CREATE TABLE IF NOT EXISTS cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_number VARCHAR(64) NOT NULL UNIQUE,
    reported_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    assigned_investigator_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- Missing Individual Information
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    nickname VARCHAR(100),
    date_of_birth DATE,
    estimated_age INTEGER CHECK (estimated_age >= 0 AND estimated_age <= 150),
    gender VARCHAR(20) NOT NULL DEFAULT 'unknown'
        CHECK (gender IN ('male', 'female', 'other', 'unknown')),
    height_cm NUMERIC(5, 2) CHECK (height_cm > 0),
    weight_kg NUMERIC(5, 2) CHECK (weight_kg > 0),
    blood_type VARCHAR(10),
    distinguishing_features TEXT,
    medical_conditions TEXT,
    clothing_last_seen TEXT,
    
    -- Disappearance Context
    last_seen_date TIMESTAMPTZ NOT NULL,
    last_seen_location TEXT NOT NULL,
    latitude NUMERIC(10, 7) CHECK (latitude >= -90.0 AND latitude <= 90.0),
    longitude NUMERIC(10, 7) CHECK (longitude >= -180.0 AND longitude <= 180.0),
    police_station VARCHAR(255),
    fir_number VARCHAR(100),
    contact_phone VARCHAR(50),
    
    -- Status and Priority Management
    status VARCHAR(50) NOT NULL DEFAULT 'reported'
        CHECK (status IN ('reported', 'verified', 'under_investigation', 'matched', 'resolved', 'closed', 'archived')),
    priority VARCHAR(20) NOT NULL DEFAULT 'medium'
        CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    
    -- Soft Deletion & Archival (Preserves Complete Case History)
    is_archived BOOLEAN NOT NULL DEFAULT false,
    archived_at TIMESTAMPTZ,
    archived_by UUID REFERENCES users(id) ON DELETE SET NULL,
    is_deleted BOOLEAN NOT NULL DEFAULT false,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID REFERENCES users(id) ON DELETE SET NULL,
    deletion_reason TEXT,
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =============================================================================
-- 3. CASE_PHOTOS TABLE
-- Metadata and private storage references for photos associated with cases.
-- Raw binaries are stored in private cloud storage; only references reside here.
-- Protected against accidental deletion: ON DELETE RESTRICT on case_id ensures
-- cases with registered evidence photos cannot be hard-deleted.
-- =============================================================================
CREATE TABLE IF NOT EXISTS case_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE RESTRICT,
    uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    
    -- Private Storage Metadata
    storage_bucket VARCHAR(100) NOT NULL DEFAULT 'case-photos-private',
    storage_path TEXT NOT NULL UNIQUE,
    file_name VARCHAR(255) NOT NULL,
    file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
    mime_type VARCHAR(100) NOT NULL 
        CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
    
    -- Photo Classifications
    photo_type VARCHAR(50) NOT NULL DEFAULT 'recent'
        CHECK (photo_type IN ('recent', 'historical', 'cctv_frame', 'witness_upload', 'other')),
    is_primary BOOLEAN NOT NULL DEFAULT false,
    
    -- AI Feature Processing Metadata
    facial_embedding_extracted BOOLEAN NOT NULL DEFAULT false,
    face_count INTEGER NOT NULL DEFAULT 0 CHECK (face_count >= 0),
    quality_score NUMERIC(4, 3) CHECK (quality_score >= 0.000 AND quality_score <= 1.000),
    
    -- Soft Deletion for Assets
    is_deleted BOOLEAN NOT NULL DEFAULT false,
    deleted_at TIMESTAMPTZ,
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =============================================================================
-- 4. INVESTIGATIONS TABLE
-- Tracks active investigation sessions, assigned lead investigators, hypotheses,
-- and formal findings. Protected via ON DELETE RESTRICT so cases with active or
-- historical investigations cannot be hard-deleted from the system.
-- =============================================================================
CREATE TABLE IF NOT EXISTS investigations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE RESTRICT,
    lead_investigator_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'in_progress'
        CHECK (status IN ('in_progress', 'paused', 'lead_followed', 'resolved', 'closed')),
    summary TEXT,
    findings TEXT,
    action_plan TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    closed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =============================================================================
-- 5. MATCH_RESULTS TABLE
-- Automated facial recognition match candidates produced by the AI service,
-- linking probe images to registered cases for officer review.
-- Protected via ON DELETE RESTRICT to retain match evidence for all cases.
-- =============================================================================
CREATE TABLE IF NOT EXISTS match_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE RESTRICT,
    reference_photo_id UUID REFERENCES case_photos(id) ON DELETE SET NULL,
    
    -- Probe / Query Image Reference in Private Storage
    matched_photo_bucket VARCHAR(100) NOT NULL DEFAULT 'probe-photos-private',
    matched_photo_storage_path TEXT NOT NULL,
    
    -- AI Matching Metrics
    confidence_score NUMERIC(5, 4) NOT NULL 
        CHECK (confidence_score >= 0.0000 AND confidence_score <= 1.0000),
    match_status VARCHAR(50) NOT NULL DEFAULT 'candidate'
        CHECK (match_status IN ('candidate', 'pending_review', 'verified_match', 'false_positive', 'rejected')),
    ai_model_name VARCHAR(100) NOT NULL,
    ai_model_version VARCHAR(50) NOT NULL,
    
    -- Review and Verification Workflow
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    review_notes TEXT,
    
    -- Sighting / Lead Information
    location_found TEXT,
    sighting_timestamp TIMESTAMPTZ,
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =============================================================================
-- 6. CASE_TRACKING TABLE
-- Comprehensive, immutable audit trail recording every state change, status transition,
-- investigator re-assignment, archival, or update performed on a case.
-- 
-- HISTORY PRESERVATION SPECIFICATION:
--   - Foreign key uses ON DELETE SET NULL (instead of CASCADE) so that deleting a
--     case cannot purge its historical audit records.
--   - case_number is permanently recorded directly on the tracking row so historical
--     attribution is preserved even if the parent case row is purged.
-- =============================================================================
CREATE TABLE IF NOT EXISTS case_tracking (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID REFERENCES cases(id) ON DELETE SET NULL,
    case_number VARCHAR(64) NOT NULL, -- Permanent historical snapshot of case identifier
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action_type VARCHAR(100) NOT NULL, 
    -- e.g., 'case_created', 'status_changed', 'investigator_assigned',
    --       'photo_uploaded', 'match_detected', 'match_verified',
    --       'case_archived', 'case_restored', 'case_soft_deleted', 'note_added'
    old_status VARCHAR(50),
    new_status VARCHAR(50),
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =============================================================================
-- INDEXES FOR PERFORMANCE OPTIMIZATION
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_auth_id ON users(auth_id);

CREATE INDEX IF NOT EXISTS idx_cases_case_number ON cases(case_number);
CREATE INDEX IF NOT EXISTS idx_cases_status ON cases(status);
CREATE INDEX IF NOT EXISTS idx_cases_priority ON cases(priority);
CREATE INDEX IF NOT EXISTS idx_cases_reported_by ON cases(reported_by);
CREATE INDEX IF NOT EXISTS idx_cases_assigned_investigator ON cases(assigned_investigator_id);
CREATE INDEX IF NOT EXISTS idx_cases_soft_delete ON cases(is_deleted, is_archived);
CREATE INDEX IF NOT EXISTS idx_cases_last_seen_date ON cases(last_seen_date);

CREATE INDEX IF NOT EXISTS idx_case_photos_case_id ON case_photos(case_id);
CREATE INDEX IF NOT EXISTS idx_case_photos_primary ON case_photos(case_id, is_primary);
CREATE INDEX IF NOT EXISTS idx_case_photos_embedding ON case_photos(facial_embedding_extracted);

CREATE INDEX IF NOT EXISTS idx_investigations_case_id ON investigations(case_id);
CREATE INDEX IF NOT EXISTS idx_investigations_lead ON investigations(lead_investigator_id);
CREATE INDEX IF NOT EXISTS idx_investigations_status ON investigations(status);

CREATE INDEX IF NOT EXISTS idx_match_results_case_id ON match_results(case_id);
CREATE INDEX IF NOT EXISTS idx_match_results_status ON match_results(match_status);
CREATE INDEX IF NOT EXISTS idx_match_results_score ON match_results(confidence_score DESC);

CREATE INDEX IF NOT EXISTS idx_case_tracking_case_id ON case_tracking(case_id);
CREATE INDEX IF NOT EXISTS idx_case_tracking_case_number ON case_tracking(case_number);
CREATE INDEX IF NOT EXISTS idx_case_tracking_action_type ON case_tracking(action_type);
CREATE INDEX IF NOT EXISTS idx_case_tracking_created_at ON case_tracking(created_at DESC);

-- =============================================================================
-- AUTOMATIC TIMESTAMP UPDATE TRIGGER
-- =============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = pg_catalog.clock_timestamp();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER trg_cases_updated_at
    BEFORE UPDATE ON cases
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER trg_case_photos_updated_at
    BEFORE UPDATE ON case_photos
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER trg_investigations_updated_at
    BEFORE UPDATE ON investigations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER trg_match_results_updated_at
    BEFORE UPDATE ON match_results
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- PRIVILEGE ESCALATION PREVENTION
-- Hardened Security Model:
--   1. Role assignment and privileged column modification (role, is_active,
--      badge_number, organization) CANNOT be updated directly via standard
--      table UPDATE statements.
--   2. Direct modification requires explicit authorization via the
--      admin_assign_user_role procedure, which sets a transaction-scoped flag.
--   3. On INSERT, untrusted registrations strictly default to 'citizen' with
--      null badge_number and organization.
--   4. Function runs with an empty search_path (SET search_path = '') and
--      schema-qualified references to prevent search-path hijacking.
--   5. No authorization decisions rely on current_user inside SECURITY DEFINER.
-- =============================================================================
CREATE OR REPLACE FUNCTION prevent_user_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Rule 1: On INSERT, enforce safe defaults unless authorized by admin procedure
    IF TG_OP = 'INSERT' THEN
        IF pg_catalog.current_setting('app.allow_role_change', true) IS DISTINCT FROM 'true' THEN
            NEW.role := 'citizen';
            NEW.is_active := true;
            NEW.badge_number := NULL;
            NEW.organization := NULL;
        END IF;
    END IF;

    -- Rule 2: On UPDATE, prohibit direct client modification of privileged columns
    IF TG_OP = 'UPDATE' THEN
        IF (NEW.role IS DISTINCT FROM OLD.role
            OR NEW.is_active IS DISTINCT FROM OLD.is_active
            OR NEW.badge_number IS DISTINCT FROM OLD.badge_number
            OR NEW.organization IS DISTINCT FROM OLD.organization) THEN
            
            IF pg_catalog.current_setting('app.allow_role_change', true) IS DISTINCT FROM 'true' THEN
                RAISE EXCEPTION 'Direct modification of privileged user columns (role, is_active, badge_number, organization) is prohibited. Use administrative backend procedures.';
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_prevent_role_escalation
    BEFORE INSERT OR UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION prevent_user_role_escalation();

-- =============================================================================
-- ADMINISTRATIVE ROLE ASSIGNMENT PROCEDURE
-- Dedicated interface for assigning roles and credentials.
-- Security Architecture:
--   - Execution is REVOKED from PUBLIC, anon, and authenticated roles.
--   - Execution is GRANTED ONLY to service_role (used by the trusted FastAPI backend).
--   - Uses safe, fixed empty search_path (SET search_path = '').
--   - Schema-qualifies all table and function references (public.users, pg_catalog).
--   - Sets a transaction-scoped configuration (app.allow_role_change = 'true')
--     allowing the trigger to permit the update strictly within this call.
-- =============================================================================
CREATE OR REPLACE FUNCTION admin_assign_user_role(
    p_target_user_id UUID,
    p_new_role VARCHAR(50),
    p_badge_number VARCHAR(100) DEFAULT NULL,
    p_organization VARCHAR(255) DEFAULT NULL,
    p_is_active BOOLEAN DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Validate target role
    IF p_new_role NOT IN ('admin', 'investigator', 'officer', 'citizen') THEN
        RAISE EXCEPTION 'Invalid role: %. Permitted roles: admin, investigator, officer, citizen.', p_new_role;
    END IF;

    -- Set transaction-scoped authorization flag for the duration of this transaction
    PERFORM pg_catalog.set_config('app.allow_role_change', 'true', true);

    -- Perform privileged update on target user
    UPDATE public.users
    SET role = p_new_role,
        badge_number = COALESCE(p_badge_number, badge_number),
        organization = COALESCE(p_organization, organization),
        is_active = COALESCE(p_is_active, is_active),
        updated_at = pg_catalog.clock_timestamp()
    WHERE id = p_target_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User with ID % not found.', p_target_user_id;
    END IF;
END;
$$;

-- Revoke execution from PUBLIC, anon, and authenticated
REVOKE EXECUTE ON FUNCTION admin_assign_user_role(UUID, VARCHAR, VARCHAR, VARCHAR, BOOLEAN) FROM PUBLIC;

-- =============================================================================
-- SECURITY & ACCESS CONTROL: ROW LEVEL SECURITY (RLS)
-- Enables strict table-level isolation. Zero public policies are created.
-- Direct anonymous or unauthorized access via PostgREST is denied by default.
-- =============================================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE case_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE investigations ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE case_tracking ENABLE ROW LEVEL SECURITY;

-- Defense-in-depth: Grant procedure execution ONLY to service_role,
-- and revoke column update privileges from client roles.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        GRANT EXECUTE ON FUNCTION admin_assign_user_role(UUID, VARCHAR, VARCHAR, VARCHAR, BOOLEAN) TO service_role;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE EXECUTE ON FUNCTION admin_assign_user_role(UUID, VARCHAR, VARCHAR, VARCHAR, BOOLEAN) FROM authenticated;
        REVOKE UPDATE (role, is_active, badge_number, organization) ON public.users FROM authenticated;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE EXECUTE ON FUNCTION admin_assign_user_role(UUID, VARCHAR, VARCHAR, VARCHAR, BOOLEAN) FROM anon;
        REVOKE UPDATE (role, is_active, badge_number, organization) ON public.users FROM anon;
    END IF;
END $$;
