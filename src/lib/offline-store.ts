import fs from "fs";
import path from "path";
import { DischargeSummary } from "@/types/discharge";
import {
  calculateAgeInDays,
  evaluatePatientAdvices,
  getBirthAgeCriteriaCategory,
} from "@/lib/nicu-advice-criteria";

/**
 * Local JSON persistence path for 100% offline usage on a developer's PC
 * or when someone clones the repository from GitHub without an external DB.
 */
const OFFLINE_DATA_DIR = path.join(process.cwd(), "data");
const OFFLINE_STORE_PATH = path.join(OFFLINE_DATA_DIR, "offline-discharge-db.json");

function buildDefaultAdvices(ageDays: number, isPreterm: boolean) {
  return evaluatePatientAdvices(ageDays, isPreterm).map((a) => ({
    adviceId: a.adviceId,
    adviceType: a.adviceType,
    adviceEnglish: a.adviceEnglish,
    adviceBangla: a.adviceBanglaUnicode,
    adviceBanglaRaw: a.adviceBanglaBijoy,
    minAgeDays: a.minAgeDays,
    maxAgeDays: a.maxAgeDays,
    categoryLabelEn: a.categoryLabelEn,
    categoryLabelBn: a.categoryLabelBn,
    isRecommended: a.isRecommended,
    selected: a.selected,
  }));
}

const DEFAULT_OFFLINE_PATIENTS: DischargeSummary[] = [
  {
    id: "NICU-2026-081",
    admissionId: "NICU-2026-081",
    regNo: "REG-2026-0081",
    patientName: "Baby of Shammi Akhter",
    guardianName: "Shammi Akhter (Mother) / Md. Tarek (Father)",
    fatherName: "Md. Tarek",
    motherName: "Shammi Akhter",
    dob: "2026-11-01",
    calculatedAgeDays: 16,
    birthAgeCriteriaCategory: getBirthAgeCriteriaCategory(16).labelBn,
    age: "33 Weeks Gestation (16 Days Old)",
    gender: "Female",
    bloodGroup: "B+",
    bedNo: "BED-NICU-03",
    bedName: "NICU Incubator #03 (Level 3)",
    wardName: "NICU-L3",
    department: "Department of Neonatology & Inpatient Pediatrics",
    consultantName: "Prof. Dr. A. K. M. Shamsuddin",
    admissionDate: "2026-11-01",
    dischargeDate: "2026-11-18",
    birthWeight: "1.45 kg",
    dischargeWeight: "1.82 kg",
    primaryDiagnosis:
      "Preterm (33+ weeks) with Very Low Birth Weight (VLBW) + Respiratory Distress Syndrome (RDS) - Resolved + Neonatal Hyperbilirubinemia",
    secondaryDiagnosis:
      "Suspected Neonatal Sepsis (Rule Out, CRP negative, Blood Culture sterile after 72 hrs)",
    hospitalCourse:
      "Baby was admitted with tachypnea, grunting, and chest in-drawing shortly after birth. Managed with bubble CPAP (PEEP 5 cmH2O) for 48 hours with subsequent weaning to room air. Received 72 hours of intensive phototherapy for indirect hyperbilirubinemia with total bilirubin reducing from 14.8 to 7.2 mg/dL. Trophic feeds started via OG tube and advanced to full oral feeds (EBM) with steady weight gain.",
    investigationSummary:
      "Hb: 14.2 g/dL, TC: 9,800/cu mm, Platelets: 210,000/cu mm, CRP: 2.1 mg/L (Normal), S. Bilirubin (Total): 7.2 mg/dL, Direct: 0.8 mg/dL, Blood Sugar: 84 mg/dL, Electrolytes: Normal, Blood Culture: No growth at 72 hours.",
    conditionAtDischarge: "Stable / Improved",
    feedingAdvice:
      "Exclusive Breast Feeding (EBF) or Expressed Breast Milk (EBM) 35-40 ml every 2 hours (12 feeds/day). Ensure gentle burping after each feed.",
    instructions:
      "1. Kangaroo Mother Care (KMC) for at least 4-6 hours daily.\n2. Umbilical cord care: Keep dry and clean.\n3. Emergency Danger Signs: Refusal to suck, lethargy, fever (>38°C) or hypothermia (<36.5°C), chest retractions.",
    followUpDate: "2026-11-25",
    emergencyContact: "+880 1711-000000",
    medications: [
      {
        id: "med-1",
        name: "Syrup Zinc Sulphate (20mg/5ml)",
        dosage: "2.5 ml (10 mg)",
        frequency: "OD (Once Daily)",
        duration: "14 Days",
        instructions: "Give in morning between feeds",
        instructionsBn: "সকালে খাওয়ার মাঝে খাওয়াবেন",
        strength: "20mg/5ml",
        uom: "ml",
        quantity: 1,
      },
      {
        id: "med-2",
        name: "Vitamin D3 Drops (400 IU/drop)",
        dosage: "1 drop (400 IU)",
        frequency: "OD (Once Daily)",
        duration: "6 Months",
        instructions: "Directly into baby's mouth before feed",
        instructionsBn: "খাওয়ানোর আগে সরাসরি মুখে ১ ফোঁটা",
        strength: "400 IU",
        uom: "drop",
        quantity: 1,
      },
      {
        id: "med-3",
        name: "Iron Polymaltose Complex Drops",
        dosage: "2 drops (3 mg)",
        frequency: "BD (Twice Daily)",
        duration: "3 Months",
        instructions: "Give after feed; do not mix with formula",
        instructionsBn: "খাওয়ানোর পর দেবেন",
        strength: "50mg/ml",
        uom: "drop",
        quantity: 1,
      },
    ],
    advices: buildDefaultAdvices(16, true),
  },
  {
    id: "NICU-2026-082",
    admissionId: "NICU-2026-082",
    regNo: "REG-2026-0082",
    patientName: "Baby of Nusrat Jahan",
    guardianName: "Nusrat Jahan (Mother) / Md. Rahim (Father)",
    fatherName: "Md. Rahim",
    motherName: "Nusrat Jahan",
    dob: "2026-11-13",
    calculatedAgeDays: 5,
    birthAgeCriteriaCategory: getBirthAgeCriteriaCategory(5).labelBn,
    age: "Term Neonate (5 Days Old)",
    gender: "Male",
    bloodGroup: "A+",
    bedNo: "BED-NICU-01",
    bedName: "NICU Incubator #01",
    wardName: "NICU-L3",
    department: "Department of Neonatology & Inpatient Pediatrics",
    consultantName: "Dr. Farhana Yasmin (MD, Neonatology)",
    admissionDate: "2026-11-13",
    dischargeDate: "2026-11-18",
    birthWeight: "2.65 kg",
    dischargeWeight: "2.72 kg",
    primaryDiagnosis:
      "Transient Tachypnea of the Newborn (TTN) - Resolved + Physiological Neonatal Jaundice",
    secondaryDiagnosis: "Early Neonatal Observation (Normal Screening)",
    hospitalCourse:
      "Term male neonate admitted for mild respiratory distress following LSCS. Supported with low-flow O2 for 18 hours and phototherapy for 24 hours. Maintained good feeding reflexes and normal saturation on room air.",
    investigationSummary:
      "Hb: 15.6 g/dL, CRP: 1.4 mg/L, S. Bilirubin: 9.1 mg/dL, Blood Sugar: 78 mg/dL.",
    conditionAtDischarge: "Stable / Improved",
    feedingAdvice: "Exclusive Breast Feeding (EBF) on demand every 2 hours.",
    instructions: "Complete BCG immunization within 14 days and monitor umbilical cord hygiene.",
    followUpDate: "2026-11-24",
    emergencyContact: "+880 1812-345678",
    medications: [
      {
        id: "med-1",
        name: "Vitamin D3 Drops (400 IU/drop)",
        dosage: "1 drop (400 IU)",
        frequency: "OD (Once Daily)",
        duration: "6 Months",
        instructions: "Directly into mouth once daily",
        instructionsBn: "প্রতিদিন একবার ১ ফোঁটা",
        strength: "400 IU",
        uom: "drop",
        quantity: 1,
      },
    ],
    advices: buildDefaultAdvices(5, false),
  },
  {
    id: "NICU-2026-083",
    admissionId: "NICU-2026-083",
    regNo: "REG-2026-0083",
    patientName: "Baby of Sadia Afrin",
    guardianName: "Sadia Afrin (Mother) / Md. Kabir (Father)",
    fatherName: "Md. Kabir",
    motherName: "Sadia Afrin",
    dob: "2026-10-07",
    calculatedAgeDays: 42,
    birthAgeCriteriaCategory: getBirthAgeCriteriaCategory(42).labelBn,
    age: "6 Weeks (42 Days Old)",
    gender: "Female",
    bloodGroup: "O+",
    bedNo: "BED-NICU-04",
    bedName: "NICU Cot #04 (Step-down)",
    wardName: "NICU-L2",
    department: "Department of Neonatology & Inpatient Pediatrics",
    consultantName: "Prof. Dr. A. K. M. Shamsuddin",
    admissionDate: "2026-10-10",
    dischargeDate: "2026-11-18",
    birthWeight: "1.75 kg",
    dischargeWeight: "2.48 kg",
    primaryDiagnosis:
      "Preterm LBW Recovery + Apnea of Prematurity (Resolved) + Retinopathy of Prematurity (ROP) Follow-up",
    secondaryDiagnosis: "Anemia of Prematurity - Stable on Oral Iron",
    hospitalCourse:
      "Graduated from Level 3 NICU to Step-down Cot. Full oral breastfeeding established with steady weight gain (>25g/day). ROP Zone II screening performed.",
    investigationSummary:
      "Hb: 11.8 g/dL, Reticulocyte count: 2.8%, Brain USG: Normal, Hearing Screening (OAE): Passed.",
    conditionAtDischarge: "Stable / Improved",
    feedingAdvice: "Exclusive Breast Feeding with fortified EBM supplements as advised.",
    instructions:
      "Schedule 6-week EPI vaccination, ROP follow-up ophthalmology visit, and neurodevelopmental assessment.",
    followUpDate: "2026-11-26",
    emergencyContact: "+880 1911-223344",
    medications: [
      {
        id: "med-1",
        name: "Iron Polymaltose Complex Drops",
        dosage: "3 drops (4.5 mg)",
        frequency: "BD (Twice Daily)",
        duration: "3 Months",
        instructions: "Give after breastfeed",
        instructionsBn: "খাওয়ানোর পর দেবেন",
        strength: "50mg/ml",
        uom: "drop",
        quantity: 1,
      },
      {
        id: "med-2",
        name: "Multivitamin Pediatric Drops",
        dosage: "0.5 ml",
        frequency: "OD (Once Daily)",
        duration: "2 Months",
        instructions: "Once daily in the morning",
        instructionsBn: "প্রতিদিন সকালে ০.৫ মি.লি.",
        strength: "0.5 ml",
        uom: "ml",
        quantity: 1,
      },
    ],
    advices: buildDefaultAdvices(42, true),
  },
];

function ensureStoreFile(): Record<string, DischargeSummary> {
  try {
    if (!fs.existsSync(OFFLINE_DATA_DIR)) {
      fs.mkdirSync(OFFLINE_DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(OFFLINE_STORE_PATH)) {
      const initialMap: Record<string, DischargeSummary> = {};
      for (const p of DEFAULT_OFFLINE_PATIENTS) {
        initialMap[p.admissionId.toUpperCase()] = p;
      }
      fs.writeFileSync(OFFLINE_STORE_PATH, JSON.stringify(initialMap, null, 2), "utf8");
      return initialMap;
    }
    const raw = fs.readFileSync(OFFLINE_STORE_PATH, "utf8");
    return JSON.parse(raw);
  } catch (err) {
    console.warn("Offline JSON store fallback to in-memory defaults:", err);
    const fallbackMap: Record<string, DischargeSummary> = {};
    for (const p of DEFAULT_OFFLINE_PATIENTS) {
      fallbackMap[p.admissionId.toUpperCase()] = p;
    }
    return fallbackMap;
  }
}

export function getOfflineDischargeByAdmission(admissionId: string): DischargeSummary | null {
  const store = ensureStoreFile();
  const key = admissionId.trim().toUpperCase();
  if (store[key]) return store[key];
  // Also allow lookup by Registration No
  const byReg = Object.values(store).find(
    (d) => d.regNo && d.regNo.trim().toUpperCase() === key
  );
  return byReg || null;
}

export function listOfflineDischarges(searchQuery?: string) {
  const store = ensureStoreFile();
  const q = (searchQuery || "").trim().toLowerCase();
  const all = Object.values(store).map((d) => ({
    ADMISSION_NO: d.admissionId,
    REG_NO: d.regNo || "",
    PATIENT_NAME: d.patientName,
    MOTHER_NAME: d.motherName || "",
    FATHER_NAME: d.fatherName || "",
    PAT_AGE: d.age,
    DOB: d.dob || "",
    GENDER: d.gender === "Female" ? "F" : d.gender === "Other" ? "O" : "M",
    BLOOD_GROUP: d.bloodGroup || "",
    BIRTH_WEIGHT: d.birthWeight || "",
    DIAGNOSIS: d.primaryDiagnosis || "Admitted Inpatient",
    BED_NO: d.bedNo || "",
    BED_NAME: d.bedName || d.bedNo,
    WARD_NO: d.wardName || "",
    ADMISSION_DATE: d.admissionDate,
    DISCHARGE_DATE: d.hasDischargeRecord === false ? null : d.dischargeDate,
    PRIMARY_DOCTOR: d.consultantName,
    PAT_MOBILE: d.emergencyContact || "",
    HAS_DISCHARGE: d.hasDischargeRecord !== false,
  }));

  if (!q) return all;
  return all.filter((item) =>
    [
      item.ADMISSION_NO,
      item.REG_NO,
      item.PATIENT_NAME,
      item.MOTHER_NAME,
      item.FATHER_NAME,
      item.BED_NO,
      item.BED_NAME,
      item.PAT_MOBILE,
      item.PRIMARY_DOCTOR,
    ]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q))
  );
}

export function saveOfflineDischarge(summary: DischargeSummary): DischargeSummary {
  const store = ensureStoreFile();
  const key = summary.admissionId.trim().toUpperCase();

  const calculatedAgeDays = calculateAgeInDays(
    summary.dob,
    summary.dischargeDate,
    summary.age
  );
  const criteriaCategory = getBirthAgeCriteriaCategory(calculatedAgeDays);

  const normalized: DischargeSummary = {
    ...summary,
    id: summary.admissionId.trim(),
    admissionId: summary.admissionId.trim(),
    calculatedAgeDays,
    birthAgeCriteriaCategory: criteriaCategory.labelBn,
    updatedAt: new Date().toISOString(),
    createdAt: store[key]?.createdAt || new Date().toISOString(),
  };

  store[key] = normalized;

  try {
    if (!fs.existsSync(OFFLINE_DATA_DIR)) {
      fs.mkdirSync(OFFLINE_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(OFFLINE_STORE_PATH, JSON.stringify(store, null, 2), "utf8");
  } catch (err) {
    console.warn("Could not persist offline store to disk (read-only fs?):", err);
  }

  return normalized;
}
