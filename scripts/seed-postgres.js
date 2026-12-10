const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

// Load .env.local
const envPath = path.resolve(__dirname, "..", ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq !== -1) {
      const k = trimmed.substring(0, eq).trim();
      const v = trimmed.substring(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!connectionString || connectionString.includes("ep-xxxx") || connectionString.includes("YOUR_PASSWORD")) {
  console.error(
    "ERROR: Real DATABASE_URL is not set in .env.local.\n" +
      "Copy your actual connection string from https://console.neon.tech -> Connect\n" +
      "(do not use the 'ep-xxxx.region.aws.neon.tech' example placeholder)."
  );
  process.exit(1);
}

const isLocal =
  connectionString.includes("localhost") ||
  connectionString.includes("127.0.0.1") ||
  connectionString.includes("sslmode=disable");

const pool = new Pool({
  connectionString,
  ssl: isLocal ? false : { rejectUnauthorized: false },
});

async function seedPostgres() {
  const client = await pool.connect();
  try {
    console.log("1. Applying PostgreSQL schema (scripts/schema-postgres.sql)...");
    const schemaSql = fs.readFileSync(
      path.resolve(__dirname, "schema-postgres.sql"),
      "utf8"
    );
    await client.query(schemaSql);
    console.log("   Schema ready.");

    console.log("2. Seeding default admin user...");
    await client.query(
      `INSERT INTO users (user_name, password, full_name, role, email, phone)
       VALUES ('admin', 'admin', 'System Administrator', 'Administrator', 'shammiakter2885@gmail.com', '+8801712342885')
       ON CONFLICT (user_name) DO NOTHING`
    );

    console.log("3. Seeding IP_BED...");
    const beds = [
      ["INC-1", "NICU", "NICU Incubator #1 (INC-1)"],
      ["BED-NICU-01", "NICU-L3", "NICU Incubator #01"],
      ["BED-NICU-02", "NICU-L3", "NICU Incubator #02"],
      ["BED-NICU-03", "NICU-L3", "NICU Incubator #03 (Level 3)"],
      ["BED-NICU-04", "NICU-L2", "NICU Cot #04 (Step-down)"],
      ["BED-PICU-01", "PICU-L1", "PICU Pediatric Bed #01"],
    ];
    for (const [bedNo, wardNo, bedName] of beds) {
      await client.query(
        `INSERT INTO ip_bed (bed_no, ward_no, bed_name, company_no)
         VALUES ($1, $2, $3, '1')
         ON CONFLICT (bed_no) DO UPDATE SET bed_name = EXCLUDED.bed_name, ward_no = EXCLUDED.ward_no`,
        [bedNo, wardNo, bedName]
      );
    }

    console.log("4. Seeding sample NICU patients (081, 082, 083)...");
    const patients = [
      {
        regNo: "REG-2026-0081",
        admNo: "NICU-2026-081",
        fullName: "Baby of Shammi Akhter",
        firstName: "Baby",
        middleName: "of Shammi",
        lastName: "Akhter",
        fname: "Md. Tarek",
        mname: "Shammi Akhter",
        dob: "2026-11-01",
        gender: "F",
        bloodGroup: "B+",
        mobile: "+8801711000000",
        birthWt: 1.45,
        disWt: 1.82,
        ageYy: 0,
        ageMm: 0,
        ageDd: 16,
        patAge: "33 Weeks Gestation (16 Days Old)",
        bedNo: "BED-NICU-03",
        wardCabin: "NICU Incubator #03 (Level 3)",
        admDt: "2026-11-01",
        dcDt: "2026-11-18",
        doctor: "Prof. Dr. A. K. M. Shamsuddin",
        diagnosis:
          "Preterm (33+ weeks) with Very Low Birth Weight (VLBW) + Respiratory Distress Syndrome (RDS) - Resolved + Neonatal Hyperbilirubinemia",
        summary:
          "Suspected Neonatal Sepsis (Rule Out, CRP negative, Blood Culture sterile after 72 hrs)",
        treatment:
          "Managed with bubble CPAP (PEEP 5 cmH2O) for 48 hours and intensive phototherapy for 72 hours. Full oral feeds (EBM) established with steady weight gain.",
        investigation:
          "Hb: 14.2 g/dL, TC: 9,800/cu mm, Platelets: 210,000/cu mm, CRP: 2.1 mg/L, S. Bilirubin: 7.2 mg/dL, Blood Culture: No growth at 72 hours.",
        advice:
          "Exclusive Breast Feeding (EBF) or Expressed Breast Milk (EBM) 35-40 ml every 2 hours (12 feeds/day).",
        referral:
          "1. Kangaroo Mother Care (KMC) 4-6 hrs daily. 2. Report immediately for danger signs.",
      },
      {
        regNo: "REG-2026-0082",
        admNo: "NICU-2026-082",
        fullName: "Baby of Nusrat Jahan",
        firstName: "Baby",
        middleName: "of Nusrat",
        lastName: "Jahan",
        fname: "Md. Rahim",
        mname: "Nusrat Jahan",
        dob: "2026-11-13",
        gender: "M",
        bloodGroup: "A+",
        mobile: "+8801812345678",
        birthWt: 2.65,
        disWt: 2.72,
        ageYy: 0,
        ageMm: 0,
        ageDd: 5,
        patAge: "Term Neonate (5 Days Old)",
        bedNo: "BED-NICU-01",
        wardCabin: "NICU Incubator #01",
        admDt: "2026-11-13",
        dcDt: "2026-11-18",
        doctor: "Dr. Farhana Yasmin (MD, Neonatology)",
        diagnosis:
          "Transient Tachypnea of the Newborn (TTN) - Resolved + Physiological Neonatal Jaundice",
        summary: "Early Neonatal Observation (Normal Screening)",
        treatment:
          "Supported with low-flow O2 for 18 hours and phototherapy for 24 hours. Maintained good feeding reflexes on room air.",
        investigation:
          "Hb: 15.6 g/dL, CRP: 1.4 mg/L, S. Bilirubin: 9.1 mg/dL, Blood Sugar: 78 mg/dL.",
        advice: "Exclusive Breast Feeding (EBF) on demand every 2 hours.",
        referral: "Complete BCG immunization within 14 days and monitor umbilical cord hygiene.",
      },
      {
        regNo: "REG-2026-0083",
        admNo: "NICU-2026-083",
        fullName: "Baby of Sadia Afrin",
        firstName: "Baby",
        middleName: "of Sadia",
        lastName: "Afrin",
        fname: "Md. Kabir",
        mname: "Sadia Afrin",
        dob: "2026-10-07",
        gender: "F",
        bloodGroup: "O+",
        mobile: "+8801911223344",
        birthWt: 1.75,
        disWt: 2.48,
        ageYy: 0,
        ageMm: 1,
        ageDd: 12,
        patAge: "6 Weeks (42 Days Old)",
        bedNo: "BED-NICU-04",
        wardCabin: "NICU Cot #04 (Step-down)",
        admDt: "2026-10-10",
        dcDt: "2026-11-18",
        doctor: "Prof. Dr. A. K. M. Shamsuddin",
        diagnosis:
          "Preterm LBW Recovery + Apnea of Prematurity (Resolved) + Retinopathy of Prematurity (ROP) Follow-up",
        summary: "Anemia of Prematurity - Stable on Oral Iron",
        treatment:
          "Graduated from Level 3 NICU to Step-down Cot. Full oral breastfeeding established with steady weight gain.",
        investigation:
          "Hb: 11.8 g/dL, Reticulocyte count: 2.8%, Brain USG: Normal, Hearing Screening (OAE): Passed.",
        advice: "Exclusive Breast Feeding with fortified EBM supplements as advised.",
        referral: "Schedule 6-week EPI vaccination, ROP ophthalmology visit, and neuro assessment.",
      },
    ];

    for (const p of patients) {
      await client.query(
        `INSERT INTO op_registration (
           reg_no, full_name, first_name, middle_name, last_name, fname, mname,
           dob, gender, blood_group, pat_mobile, birth_weight, age_yy, age_mm, age_dd, company_no
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'1')
         ON CONFLICT (reg_no) DO UPDATE SET full_name = EXCLUDED.full_name`,
        [
          p.regNo, p.fullName, p.firstName, p.middleName, p.lastName, p.fname, p.mname,
          p.dob, p.gender, p.bloodGroup, p.mobile, p.birthWt, p.ageYy, p.ageMm, p.ageDd,
        ]
      );

      await client.query(
        `INSERT INTO ip_admission (
           admission_no, reg_no, bed_no, admission_dt, dis_timestamp,
           primary_doctor, doc_name, full_name, pat_age, gender, ward_cabin, new_born_baby, company_no
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'Y','1')
         ON CONFLICT (admission_no) DO UPDATE SET doc_name = EXCLUDED.doc_name`,
        [
          p.admNo, p.regNo, p.bedNo, p.admDt, p.dcDt,
          p.doctor, p.doctor, p.fullName, p.patAge, p.gender, p.wardCabin,
        ]
      );

      await client.query(
        `INSERT INTO ip_nicupicudischarge (
           admission_no, discharge_date, primary_doctor, chief_complaint, hp_treatment,
           birth_weight, dis_weight, gender, case_summary, investigation, diagnosis,
           pat_agedescribe, advice, blood_cgroup, referral_note, company_no
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'1')
         ON CONFLICT (admission_no) DO NOTHING`,
        [
          p.admNo, p.dcDt, p.doctor, p.diagnosis, p.treatment,
          p.birthWt, p.disWt, p.gender, p.summary, p.investigation, p.diagnosis,
          p.patAge, p.advice, p.bloodGroup, p.referral,
        ]
      );
    }

    console.log("5. Seeding sample discharge medications for NICU-2026-081...");
    await client.query(
      `INSERT INTO ip_nicupicudismedicine (
         admission_no, sl_no, medicine_no, medicine_name, strength, uom, quantity, duration, instructions_en, instructions_bn
       ) VALUES
         ('NICU-2026-081', 1, 'I1701010201', 'SYRUP ZINC SULPHATE (20MG/5ML)', '20mg/5ml', 'ml', 1, '14 Days', 'OD (Once Daily) - Give in morning between feeds', 'সকালে খাওয়ার মাঝে খাওয়াবেন'),
         ('NICU-2026-081', 2, 'I1701010202', 'VITAMIN D3 DROPS (400 IU/DROP)', '400 IU', 'drop', 1, '6 Months', 'OD (Once Daily) - Directly into baby mouth before feed', 'খাওয়ানোর আগে সরাসরি মুখে ১ ফোঁটা'),
         ('NICU-2026-081', 3, 'I1701010203', 'IRON POLYMALTOSE COMPLEX DROPS', '50mg/ml', 'drop', 1, '3 Months', 'BD (Twice Daily) - Give after feed', 'খাওয়ানোর পর দেবেন')
       ON CONFLICT (admission_no, sl_no) DO NOTHING`
    );

    console.log("6. Seeding sample currently-admitted patient (A260301175532 - Baby of Runa Akter)...");
    await client.query(
      `INSERT INTO op_registration (
         reg_no, full_name, first_name, last_name, fname, mname,
         dob, gender, blood_group, mother_gender, mother_blood_group,
         national_id, address, pat_mobile, birth_weight, age_yy, age_mm, age_dd, company_no
       ) VALUES (
         'R2603011701149', 'Baby of Runa Akter', 'Baby of', 'Runa Akter', 'Md. Hasan', 'Runa Akter',
         '2026-03-23', 'M', 'O+', 'Female', 'O+',
         '', 'Not Available', '+8801711223344', 2.40, 0, 8, 17, '1'
       )
       ON CONFLICT (reg_no) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         address = COALESCE(op_registration.address, EXCLUDED.address)`
    );
    await client.query(
      `INSERT INTO ip_admission (
         admission_no, reg_no, bed_no, admission_dt,
         primary_doctor, doc_name, full_name, pat_age, gender, ward_cabin, new_born_baby, company_no
       ) VALUES (
         'A260301175532', 'R2603011701149', 'INC-1', '2026-03-27',
         'Prof. Dr. A. K. M. Shamsuddin', 'Prof. Dr. A. K. M. Shamsuddin',
         'Baby of Runa Akter', '0 Y 8 M 17 D', 'M', 'INC-1', 'Y', '1'
       )
       ON CONFLICT (admission_no) DO NOTHING`
    );

    console.log("7. Seeding IP_MEDICINE_MASTER catalog...");
    const masterMeds = [
      ["I1505010144", "SIZONIL 1 MG TAB", "20 mg", "tab", 1, "7 day's", "খাওয়ার পর প্রতিদিন ১ বার", "Once daily after feeding"],
      ["I1603010152", "RETABAC 10GM OINT", "10 mg", "gm", 1, "5 day's", "আক্রান্ত স্থানে দিনে ২ বার লাগাবেন", "Apply topically twice daily"],
      ["I1506010145", "FEMITON 500 MG TAB.", "5 mg", "tab", 1, "2 day's", "চিকিৎসকের পরামর্শ অনুযায়ী খাওয়াবেন", "As directed by physician"],
      ["I1501010011", "PREGCARE 5GM SACHET.", "5 gm", "sachet", 1, "14 day's", "প্রতিদিন ১ স্যাশে পানির সাথে মিশিয়ে", "1 sachet daily dissolved in water"],
      ["I1502010025", "EPOETIN 5000 IU INJ - (0.5ML)", "5000 IU", "inj", 1, "As advised", "চিকিৎসকের তত্ত্বাবধানে ইনজেকশন দেবেন", "Administer under physician supervision"],
      ["I1505010143", "SIZONIL 5 MG TAB", "5 mg", "tab", 1, "7 day's", "প্রতিদিন ১ বার খাওয়ার পর", "Once daily after meal"],
      ["I1504010088", "CANDINIL 50 MG CAP", "50 mg", "cap", 1, "7 day's", "প্রতিদিন ১ টি করে খাওয়াবেন", "Once daily"],
      ["I1601010042", "MIRAKOF 100 ML SYP", "100 ml", "syp", 1, "7 day's", "আধা চামচ করে দিনে ২ বার", "2.5 ml twice daily"],
      ["I1602010090", "AIR MATRESS (SIZE-200*90CM)", "Standard", "pcs", 1, "Continue", "বিছানায় ব্যবহার করবেন", "Use as supportive bedding"],
      ["I1604010110", "SYALOX 300 PLUS (20PCS) TAB", "300 mg", "tab", 1, "10 day's", "দিনে ১ বার খাওয়ার পর", "Once daily after meal"],
      ["I1604010112", "EPASET (30PCS) TAB", "1 tab", "tab", 1, "15 day's", "রাতে খাওয়ার পর ১ টি", "Once daily at night after meal"],
      ["I1605010121", "ASTA KING-2MG CAP", "2 mg", "cap", 1, "14 day's", "প্রতিদিন সকালে ১ টি", "Once daily in morning"],
      ["I1605010122", "ASTA KING-4MG CAP", "4 mg", "cap", 1, "14 day's", "প্রতিদিন সকালে ১ টি", "Once daily in morning"],
      ["I1606010131", "BIOGUT 250MG CAP", "250 mg", "cap", 1, "7 day's", "দিনে ২ বার খাওয়ার পর", "Twice daily after feeding"],
      ["I1606010132", "BIOGUT 500MG CAP", "500 mg", "cap", 1, "7 day's", "দিনে ২ বার খাওয়ার পর", "Twice daily after meal"],
      ["I1607010140", "BEXIPRED 5 MG TAB", "5 mg", "tab", 1, "5 day's", "সকালে খাওয়ার পর ১ টি", "Once daily in morning after meal"],
      ["I1608010148", "MOVICOL LIQUID 200 ML", "200 ml", "ml", 1, "7 day's", "প্রয়োজন অনুযায়ী পানির সাথে", "Dilute with water as advised"],
      ["I1507010155", "LINATAB 5 MG TAB", "5 mg", "tab", 1, "30 day's", "প্রতিদিন ১ বার", "Once daily"],
      ["I1508010160", "OSTOCAL DX TAB. (30PCS) POT.", "500 mg", "tab", 1, "30 day's", "প্রতিদিন দুপুরে খাওয়ার পর ১ টি", "Once daily after lunch"],
      ["I1701010201", "SYRUP ZINC SULPHATE (20MG/5ML)", "20mg/5ml", "ml", 1, "14 day's", "সকালে খাওয়ার মাঝে ২.৫ মি.লি.", "2.5 ml once daily between feeds"],
      ["I1701010202", "VITAMIN D3 DROPS (400 IU/DROP)", "400 IU", "drop", 1, "6 Months", "খাওয়ানোর আগে সরাসরি মুখে ১ ফোঁটা", "1 drop orally once daily before feed"],
      ["I1701010203", "IRON POLYMALTOSE COMPLEX DROPS", "50mg/ml", "drop", 1, "3 Months", "খাওয়ানোর পর ২ ফোঁটা দিনে ২ বার", "2 drops twice daily after feed"],
      ["I1701010204", "MULTIVITAMIN PEDIATRIC DROPS", "0.5 ml", "ml", 1, "2 Months", "প্রতিদিন সকালে ০.৫ মি.লি.", "0.5 ml once daily in the morning"],
      ["I1701010205", "NAPA PEDIATRIC DROPS (80MG/ML)", "80mg/ml", "drop", 1, "SOS (Fever)", "জ্বর হলে প্রতি ৬ ঘণ্টা পর পর ০.৫ মি.লি.", "0.5 ml every 6 hours if fever > 100°F"],
    ];
    for (const [mNo, mName, str, uom, qty, dur, bn, en] of masterMeds) {
      await client.query(
        `INSERT INTO ip_medicine_master (
           medicine_no, medicine_name, default_strength, default_uom, default_qty, default_duration, default_inst_bn, default_inst_en, company_no
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'1')
         ON CONFLICT (medicine_no) DO UPDATE SET
           medicine_name = EXCLUDED.medicine_name,
           default_strength = EXCLUDED.default_strength,
           default_duration = EXCLUDED.default_duration`,
        [mNo, mName, str, uom, qty, dur, bn, en]
      );
    }

    console.log("SUCCESS: PostgreSQL/Neon schema and NICU sample data seeded!");
  } finally {
    client.release();
    await pool.end();
  }
}

seedPostgres().catch((err) => {
  console.error("Failed to seed PostgreSQL/Neon:", err);
  process.exit(1);
});
