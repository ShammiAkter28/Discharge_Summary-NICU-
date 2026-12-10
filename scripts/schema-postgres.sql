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
