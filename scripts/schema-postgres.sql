-- ============================================================================
-- NICU / PICU Discharge Summary - PostgreSQL / Neon Schema
-- Compatible with https://console.neon.tech (Online) and Local PostgreSQL (Offline)
-- ============================================================================

-- 1. USERS (Authentication)
CREATE TABLE IF NOT EXISTS users (
  user_id      SERIAL PRIMARY KEY,
  user_name    VARCHAR(100) UNIQUE NOT NULL,
  password     VARCHAR(255) NOT NULL,
  full_name    VARCHAR(150),
  role         VARCHAR(50) DEFAULT 'Administrator',
  email        VARCHAR(150),
  phone        VARCHAR(50),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- 2. IP_BED (NICU / PICU Beds & Incubators)
CREATE TABLE IF NOT EXISTS ip_bed (
  bed_no       VARCHAR(30) PRIMARY KEY,
  ward_no      VARCHAR(30),
  bed_name     VARCHAR(150) NOT NULL,
  company_no   VARCHAR(10) DEFAULT '1'
);

-- 3. OP_REGISTRATION (Patient Demographics & Parents)
CREATE TABLE IF NOT EXISTS op_registration (
  reg_no        VARCHAR(30) PRIMARY KEY,
  full_name     VARCHAR(150) NOT NULL,
  first_name    VARCHAR(60),
  middle_name   VARCHAR(60),
  last_name     VARCHAR(60),
  fname         VARCHAR(150), -- Father's Name
  mname         VARCHAR(150), -- Mother's Name
  dob           DATE,
  gender        VARCHAR(10),
  blood_group   VARCHAR(20),
  pat_mobile    VARCHAR(30),
  contact_phone VARCHAR(30),
  birth_weight  NUMERIC(6, 3),
  age_yy        INTEGER DEFAULT 0,
  age_mm        INTEGER DEFAULT 0,
  age_dd        INTEGER DEFAULT 0,
  company_no    VARCHAR(10) DEFAULT '1'
);

-- 4. IP_ADMISSION (Inpatient Admission Details)
CREATE TABLE IF NOT EXISTS ip_admission (
  admission_no   VARCHAR(30) PRIMARY KEY,
  reg_no         VARCHAR(30) REFERENCES op_registration(reg_no) ON DELETE SET NULL,
  bed_no         VARCHAR(30) REFERENCES ip_bed(bed_no) ON DELETE SET NULL,
  admission_dt   DATE,
  dis_timestamp  DATE,
  primary_doctor VARCHAR(150),
  doc_name       VARCHAR(150),
  full_name      VARCHAR(150),
  pat_age        VARCHAR(100),
  gender         VARCHAR(10),
  ward_cabin     VARCHAR(150),
  new_born_baby  VARCHAR(5) DEFAULT 'Y',
  company_no     VARCHAR(10) DEFAULT '1'
);

-- 5. IP_NICUPICUDISCHARGE (Main Clinical Discharge Summary)
CREATE TABLE IF NOT EXISTS ip_nicupicudischarge (
  admission_no     VARCHAR(30) PRIMARY KEY,
  discharge_date   DATE,
  delivery_date    DATE,
  primary_doctor   VARCHAR(150),
  chief_complaint  TEXT,
  hp_treatment     TEXT,
  birth_weight     NUMERIC(6, 3),
  dis_weight       NUMERIC(6, 3),
  ofc_adm          VARCHAR(30),
  ofc_dc           VARCHAR(30),
  gender           VARCHAR(10),
  case_summary     TEXT,
  investigation    TEXT,
  diagnosis        TEXT,
  treat_on_dis     TEXT,
  pat_agedescribe  VARCHAR(100),
  advice           TEXT,
  blood_cgroup     VARCHAR(50),
  referral_note    TEXT,
  company_no       VARCHAR(10) DEFAULT '1',
  entered_by       VARCHAR(50) DEFAULT 'WEB_USER',
  entry_timestamp  TIMESTAMPTZ DEFAULT NOW(),
  updated_by       VARCHAR(50),
  update_timestamp TIMESTAMPTZ
);

-- 6. IP_NICUPICUDISMEDICINE (Prescribed Discharge Medications)
CREATE TABLE IF NOT EXISTS ip_nicupicudismedicine (
  admission_no     VARCHAR(30) NOT NULL,
  sl_no            INTEGER NOT NULL,
  medicine_no      VARCHAR(30),
  medicine_name    VARCHAR(150) NOT NULL,
  strength         VARCHAR(50),
  uom              VARCHAR(30),
  quantity         NUMERIC(10, 2) DEFAULT 1,
  duration         VARCHAR(100),
  instructions_en  TEXT,
  instructions_bn  TEXT,
  enter_by         VARCHAR(50) DEFAULT 'WEB_USER',
  enter_dt         TIMESTAMPTZ DEFAULT NOW(),
  company_no       VARCHAR(10) DEFAULT '1',
  PRIMARY KEY (admission_no, sl_no)
);

-- 7. IP_NICUADVICE (Master Bilingual Advice Catalog)
CREATE TABLE IF NOT EXISTS ip_nicuadvice (
  advice_id       VARCHAR(20) PRIMARY KEY,
  advice_bangla   TEXT,
  advice_english  TEXT NOT NULL,
  advice_type     VARCHAR(5) DEFAULT 'G'
);

-- 8. IP_NICUADVICE_ASSIGN (Assigned Patient Advices)
CREATE TABLE IF NOT EXISTS ip_nicuadvice_assign (
  admission_no  VARCHAR(30) NOT NULL,
  advice_id     VARCHAR(20) NOT NULL,
  advice_type   VARCHAR(5) DEFAULT 'G',
  advice_en     TEXT,
  advice_bn     TEXT,
  enter_by      VARCHAR(50) DEFAULT 'WEB_USER',
  enter_dt      TIMESTAMPTZ DEFAULT NOW(),
  company_no    VARCHAR(10) DEFAULT '1',
  PRIMARY KEY (admission_no, advice_id)
);

-- 9. IP_MEDICINE_MASTER (Medicine List LOV Catalog for Discharge Prescriptions)
CREATE TABLE IF NOT EXISTS ip_medicine_master (
  medicine_no      VARCHAR(30) PRIMARY KEY,
  medicine_name    VARCHAR(200) NOT NULL,
  default_strength VARCHAR(50),
  default_uom      VARCHAR(30) DEFAULT 'tab',
  default_qty      NUMERIC(10, 2) DEFAULT 1,
  default_duration VARCHAR(100),
  default_inst_bn  TEXT,
  default_inst_en  TEXT,
  company_no       VARCHAR(10) DEFAULT '1'
);

-- Extended NICU Discharge Form (Step1 & Step2) Columns (Idempotent Migrations)
ALTER TABLE op_registration ADD COLUMN IF NOT EXISTS national_id VARCHAR(60);
ALTER TABLE op_registration ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE op_registration ADD COLUMN IF NOT EXISTS mother_gender VARCHAR(20);
ALTER TABLE op_registration ADD COLUMN IF NOT EXISTS mother_blood_group VARCHAR(20);

ALTER TABLE ip_nicupicudischarge ADD COLUMN IF NOT EXISTS discharge_type VARCHAR(100);
ALTER TABLE ip_nicupicudischarge ADD COLUMN IF NOT EXISTS discharge_note TEXT;
ALTER TABLE ip_nicupicudischarge ADD COLUMN IF NOT EXISTS delivery_hour VARCHAR(30);
ALTER TABLE ip_nicupicudischarge ADD COLUMN IF NOT EXISTS admitting_doctor VARCHAR(150);
ALTER TABLE ip_nicupicudischarge ADD COLUMN IF NOT EXISTS consultant_by VARCHAR(150);
ALTER TABLE ip_nicupicudischarge ADD COLUMN IF NOT EXISTS child_gender VARCHAR(20);
ALTER TABLE ip_nicupicudischarge ADD COLUMN IF NOT EXISTS child_blood_group VARCHAR(20);
ALTER TABLE ip_nicupicudischarge ADD COLUMN IF NOT EXISTS age_comments VARCHAR(150);
ALTER TABLE ip_nicupicudischarge ADD COLUMN IF NOT EXISTS register_doctor VARCHAR(150);

-- 10. PRC_BUILD_PK (Sequence-based Primary Key Builder — Oracle AUTHID CURRENT_USER equivalent)
CREATE OR REPLACE FUNCTION prc_build_pk (
    p_schemaname     IN     TEXT,
    p_sequencename   IN     TEXT,
    p_prefix         IN     TEXT,
    p_company_no     IN     TEXT,
    p_yrmnflag       IN     TEXT DEFAULT 'Y',
    p_pk                OUT TEXT
) RETURNS TEXT
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
    v_sequence_exist   BOOLEAN := FALSE;
    v_last_val         BIGINT;
    v_max_val          BIGINT;
    v_sql_stmt         TEXT;
    v_seq_number       BIGINT;
    v_target_schema    TEXT;
    v_target_seq       TEXT;
    v_company_padded   TEXT;
    v_next_length      INT := 6;
    v_yymm             TEXT;
BEGIN
    -- Default to current_schema() if p_schemaname is NULL or blank
    v_target_schema :=
        COALESCE(NULLIF(BTRIM(p_schemaname), ''), current_schema());
    -- Normalize sequence name (PostgreSQL unquoted identifiers fold to lowercase)
    v_target_seq := LOWER(BTRIM(p_sequencename));

    IF COALESCE(LENGTH(v_target_seq), 0) = 0 OR LENGTH(v_target_seq) > 63 THEN
        RAISE NOTICE 'Invalid sequence name length (%). Must be between 1 and 63 characters.',
            COALESCE(LENGTH(v_target_seq), 0);
        p_pk := NULL;
        RETURN;
    END IF;

    -- Check if the sequence exists in the target schema and inspect sizing
    SELECT TRUE, s.last_value, s.max_value
      INTO v_sequence_exist, v_last_val, v_max_val
      FROM pg_catalog.pg_sequences s
     WHERE s.schemaname = v_target_schema
       AND s.sequencename = v_target_seq;

    IF COALESCE(v_sequence_exist, FALSE) THEN
        IF COALESCE(LENGTH(v_last_val::TEXT), 0) > 6
           AND LENGTH(v_max_val::TEXT) > 6 THEN
            v_next_length := LENGTH(v_last_val::TEXT);
        ELSE
            v_next_length := 6;
        END IF;
    ELSE
        -- Create cycling sequence (1..999999) if it does not exist yet
        v_sql_stmt := format(
            'CREATE SEQUENCE IF NOT EXISTS %I.%I START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 999999 CACHE 1 CYCLE',
            v_target_schema,
            v_target_seq
        );
        EXECUTE v_sql_stmt;
        v_next_length := 6;
    END IF;

    -- Fetch next sequence value
    v_sql_stmt := format(
        'SELECT nextval(%L)',
        format('%I.%I', v_target_schema, v_target_seq)
    );
    EXECUTE v_sql_stmt INTO v_seq_number;

    -- Format company number (2 chars, left-padded with '0', default '1')
    v_company_padded :=
        LPAD(COALESCE(NULLIF(BTRIM(p_company_no), ''), '1'), 2, '0');

    -- Format YYMM (equivalent to Oracle 'RRMM')
    v_yymm := TO_CHAR(clock_timestamp() AT TIME ZONE 'UTC', 'YYMM');

    IF COALESCE(p_yrmnflag, 'Y') = 'Y' THEN
        p_pk := COALESCE(p_prefix, '')
             || v_yymm
             || v_company_padded
             || LPAD(v_seq_number::TEXT, v_next_length, '0');
    ELSE
        p_pk := COALESCE(p_prefix, '')
             || v_company_padded
             || LPAD(v_seq_number::TEXT, v_next_length, '0');
    END IF;
END;
$$;
