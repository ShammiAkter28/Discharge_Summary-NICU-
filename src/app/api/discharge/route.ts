import { NextRequest, NextResponse } from "next/server";
import { executeOracleQuery } from "@/lib/oracle";
import { executePostgresQuery, getPostgresProviderLabel } from "@/lib/postgres";
import { resolveDatabaseHealth } from "@/lib/db";
import {
  getOfflineDischargeByAdmission,
  listOfflineDischarges,
  saveOfflineDischarge,
} from "@/lib/offline-store";
import { DischargeSummary, MedicationItem, NicuAdviceItem } from "@/types/discharge";
import {
  NICU_ADVICE_CATALOG,
  calculateAgeInDays,
  getBirthAgeCriteriaCategory,
  evaluatePatientAdvices,
} from "@/lib/nicu-advice-criteria";
import { MEDICINE_MASTER_CATALOG } from "@/lib/medicine-catalog";

/**
 * Normalizes a database row (from either Oracle uppercase keys or Postgres lowercase keys)
 * into a unified DischargeSummary object.
 */
function mapRowToDischargeSummary(
  row: Record<string, any>,
  medications: MedicationItem[],
  assignedRows: Record<string, any>[]
): { summary: DischargeSummary; criteriaCategory: ReturnType<typeof getBirthAgeCriteriaCategory> } {
  const get = (key: string) => row[key.toUpperCase()] ?? row[key.toLowerCase()];

  const dob = get("DOB") || "";
  const dischargeDate = get("DISCHARGE_DATE") || new Date().toISOString().slice(0, 10);
  const patAge = get("PAT_AGE") || get("PAT_AGEDESCRIBE") || "";
  const patAgeDescribe = get("PAT_AGEDESCRIBE") || "";
  const diagnosis = get("DIAGNOSIS") || "";
  const birthWeight = get("BIRTH_WEIGHT");
  const disWeight = get("DIS_WEIGHT");

  const calculatedAgeDays = calculateAgeInDays(dob, dischargeDate, patAge);
  const isPreterm =
    (patAgeDescribe && String(patAgeDescribe).toLowerCase().includes("preterm")) ||
    (diagnosis && String(diagnosis).toLowerCase().includes("preterm")) ||
    (birthWeight !== null && birthWeight !== undefined && parseFloat(birthWeight) < 2.0);

  const criteriaCategory = getBirthAgeCriteriaCategory(calculatedAgeDays);

  let assignedAdvices: NicuAdviceItem[] = [];
  if (assignedRows.length > 0) {
    const assignedIds = new Set(
      assignedRows.map((r) => String(r.ADVICE_ID ?? r.advice_id).trim())
    );
    assignedAdvices = NICU_ADVICE_CATALOG.map((catAdv) => {
      const isAssigned = assignedIds.has(catAdv.adviceId);
      const foundRow = assignedRows.find(
        (r) => String(r.ADVICE_ID ?? r.advice_id).trim() === catAdv.adviceId
      );
      return {
        adviceId: catAdv.adviceId,
        adviceType: foundRow?.ADVICE_TYPE ?? foundRow?.advice_type ?? catAdv.adviceType,
        adviceEnglish: foundRow?.ADVICE_EN ?? foundRow?.advice_en ?? catAdv.adviceEnglish,
        adviceBangla: catAdv.adviceBanglaUnicode,
        adviceBanglaRaw: foundRow?.ADVICE_BN ?? foundRow?.advice_bn ?? catAdv.adviceBanglaBijoy,
        minAgeDays: catAdv.minAgeDays,
        maxAgeDays: catAdv.maxAgeDays,
        categoryLabelEn: catAdv.categoryLabelEn,
        categoryLabelBn: catAdv.categoryLabelBn,
        isRecommended:
          catAdv.minAgeDays <= calculatedAgeDays && calculatedAgeDays <= catAdv.maxAgeDays,
        selected: isAssigned,
      };
    });
  } else {
    assignedAdvices = evaluatePatientAdvices(calculatedAgeDays, Boolean(isPreterm)).map(
      (catAdv) => ({
        adviceId: catAdv.adviceId,
        adviceType: catAdv.adviceType,
        adviceEnglish: catAdv.adviceEnglish,
        adviceBangla: catAdv.adviceBanglaUnicode,
        adviceBanglaRaw: catAdv.adviceBanglaBijoy,
        minAgeDays: catAdv.minAgeDays,
        maxAgeDays: catAdv.maxAgeDays,
        categoryLabelEn: catAdv.categoryLabelEn,
        categoryLabelBn: catAdv.categoryLabelBn,
        isRecommended: catAdv.isRecommended,
        selected: catAdv.selected,
      })
    );
  }

  const motherName = get("MOTHER_NAME") || "";
  const fatherName = get("FATHER_NAME") || "";
  const patientName = get("PATIENT_NAME") || `Baby of ${motherName || "Mother"}`;

  const guardianStr =
    [
      motherName ? `${motherName} (Mother)` : "",
      fatherName ? `${fatherName} (Father)` : "",
    ]
      .filter(Boolean)
      .join(" / ") || (patientName ? `Mother of ${patientName}` : "Parents");

  const admissionNo = get("ADMISSION_NO");
  const genderRaw = String(get("GENDER") || "").trim().toUpperCase();
  const normalizedGender: "Male" | "Female" | "Other" =
    genderRaw === "F" || genderRaw === "FEMALE"
      ? "Female"
      : genderRaw === "O" || genderRaw === "OTHER"
      ? "Other"
      : "Male";

  const hasDischargeFlag = get("HAS_DISCHARGE");
  const hasDischargeRecord =
    hasDischargeFlag === undefined
      ? Boolean(diagnosis || get("HP_TREATMENT") || get("CASE_SUMMARY") || disWeight)
      : Boolean(hasDischargeFlag && hasDischargeFlag !== 0 && hasDischargeFlag !== "0");

  const calcFollowUpDate = (() => {
    try {
      const base = new Date(dischargeDate);
      if (!isNaN(base.getTime())) {
        base.setDate(base.getDate() + 7);
        return base.toISOString().slice(0, 10);
      }
    } catch {
      // ignore
    }
    return "";
  })();

  const rawAgeComments = get("AGE_COMMENTS") || "";
  const defaultAgeComments =
    calculatedAgeDays >= 60
      ? `${Math.round(calculatedAgeDays / 30)} months`
      : `${calculatedAgeDays} days`;

  const childGenderRaw = String(get("CHILD_GENDER") || get("GENDER") || "").trim().toUpperCase();
  const normalizedChildGender =
    childGenderRaw === "F" || childGenderRaw === "FEMALE"
      ? "Female"
      : childGenderRaw === "M" || childGenderRaw === "MALE"
      ? "Male"
      : childGenderRaw === "O" || childGenderRaw === "OTHER" || childGenderRaw === "AMBIGUOUS"
      ? "Other"
      : "";

  const summary: DischargeSummary = {
    id: admissionNo,
    admissionId: admissionNo,
    regNo: get("REG_NO") || "",
    patientName,
    guardianName: guardianStr,
    fatherName,
    motherName,
    nationalId: get("NATIONAL_ID") || "",
    address: get("ADDRESS") || "Not Available",
    motherGender: get("MOTHER_GENDER") || "Female",
    motherBloodGroup: get("MOTHER_BLOOD_GROUP") || get("BLOOD_GROUP") || "",
    dob,
    calculatedAgeDays,
    birthAgeCriteriaCategory: criteriaCategory.labelBn,
    age: patAge || `${calculatedAgeDays} Days`,
    ageComments: rawAgeComments || defaultAgeComments,
    gender: normalizedGender,
    childGender: normalizedChildGender || normalizedGender,
    bloodGroup: get("BLOOD_GROUP") || "",
    childBloodGroup: get("CHILD_BLOOD_GROUP") || get("BLOOD_GROUP") || "",
    bedNo: get("BED_NO") || "",
    bedName: get("BED_NAME") || "",
    wardName: get("WARD_NO") || "NICU",
    department: "Department of Neonatology & Inpatient Pediatrics",
    admittingDoctor: get("ADMITTING_DOCTOR") || get("ADMITTING_DOC_DEFAULT") || "",
    consultantName: get("CONSULTANT_BY") || get("CONSULTANT_NAME") || "",
    registerDoctor: get("REGISTER_DOCTOR") || "",
    admissionDate: get("ADMISSION_DATE") || "",
    dischargeDate,
    dischargeType: get("DISCHARGE_TYPE") || "Stable / Improved",
    dischargeNote: get("DISCHARGE_NOTE") || "",
    deliveryDate: get("DELIVERY_DATE") || dob || dischargeDate,
    deliveryHour: get("DELIVERY_HOUR") || "",
    chiefComplaint: hasDischargeRecord ? get("CHIEF_COMPLAINT") || "" : "",
    primaryDiagnosis: hasDischargeRecord ? diagnosis || "" : "",
    secondaryDiagnosis: hasDischargeRecord ? get("CASE_SUMMARY") || "" : "",
    birthWeight: birthWeight !== null && birthWeight !== undefined && String(birthWeight).trim() !== ""
      ? String(birthWeight).replace(/\s*kg$/i, "")
      : "",
    dischargeWeight: disWeight !== null && disWeight !== undefined && String(disWeight).trim() !== ""
      ? String(disWeight).replace(/\s*kg$/i, "")
      : "",
    ofcAdm: get("OFC_ADM") || "",
    ofcDc: get("OFC_DC") || "",
    hospitalCourse: hasDischargeRecord ? get("HP_TREATMENT") || "" : "",
    investigationSummary: hasDischargeRecord ? get("INVESTIGATION") || "" : "",
    conditionAtDischarge: (get("DISCHARGE_TYPE") as DischargeSummary["conditionAtDischarge"]) || "Stable / Improved",
    feedingAdvice: hasDischargeRecord ? get("ADVICE") || "" : "",
    instructions: hasDischargeRecord ? get("REFERRAL_NOTE") || "" : "",
    followUpDate: calcFollowUpDate,
    emergencyContact: get("PAT_MOBILE") || get("CONTACT_PHONE") || "",
    medications,
    advices: assignedAdvices,
    hasDischargeRecord,
  };

  return { summary, criteriaCategory };
}

function parseFallbackMedications(treatOnDis: string | null | undefined): MedicationItem[] {
  if (!treatOnDis) return [];
  try {
    if (treatOnDis.startsWith("[")) {
      return JSON.parse(treatOnDis);
    }
    return treatOnDis
      .split("\n")
      .filter(Boolean)
      .map((line: string, i: number) => ({
        id: `med-${i + 1}`,
        name: line.trim(),
        dosage: "",
        frequency: "OD",
        duration: "7 Days",
        instructions: "",
      }));
  } catch {
    return [];
  }
}

/**
 * GET /api/discharge
 * Supports Neon / Local PostgreSQL, Oracle 12c, and Offline Local JSON mode automatically.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const admissionId = searchParams.get("admissionId") || searchParams.get("regNo");
  const action = searchParams.get("action");
  const ageDaysParam = searchParams.get("ageDays");
  const searchQuery = (searchParams.get("q") || "").trim();

  // 1. Health check endpoint
  if (action === "health") {
    const health = await resolveDatabaseHealth();
    return NextResponse.json(health);
  }

  const dbStatus = await resolveDatabaseHealth();

  // 2. Master Advices endpoint with birth age criteria
  if (action === "advices") {
    const ageDays = ageDaysParam ? parseInt(ageDaysParam, 10) : 7;
    const isPreterm = searchParams.get("preterm") === "true";

    try {
      let dbRows: any[] = [];
      if (dbStatus.mode === "postgres") {
        const pgAdv = await executePostgresQuery(
          `SELECT advice_id, advice_bangla, advice_english, advice_type
           FROM ip_nicuadvice
           ORDER BY advice_id`
        );
        dbRows = pgAdv.rows || [];
      } else if (dbStatus.mode === "oracle") {
        const oraAdv = await executeOracleQuery<any>(
          `SELECT ADVICE_ID, ADVICE_BANGLA, ADVICE_ENGLISH, ADVICE_TYPE 
           FROM ATI_REGI.IP_NICUADVICE 
           ORDER BY ADVICE_ID`
        );
        dbRows = oraAdv.rows || [];
      }

      const evaluated = evaluatePatientAdvices(ageDays, isPreterm);
      const resultAdvices = evaluated.map((catAdv) => {
        const foundDb = dbRows.find(
          (r: any) => String(r.ADVICE_ID ?? r.advice_id).trim() === catAdv.adviceId
        );
        return {
          adviceId: catAdv.adviceId,
          adviceType: foundDb?.ADVICE_TYPE ?? foundDb?.advice_type ?? catAdv.adviceType,
          adviceEnglish:
            foundDb?.ADVICE_ENGLISH ?? foundDb?.advice_english ?? catAdv.adviceEnglish,
          adviceBangla: catAdv.adviceBanglaUnicode,
          adviceBanglaRaw:
            foundDb?.ADVICE_BANGLA ?? foundDb?.advice_bangla ?? catAdv.adviceBanglaBijoy,
          minAgeDays: catAdv.minAgeDays,
          maxAgeDays: catAdv.maxAgeDays,
          categoryLabelEn: catAdv.categoryLabelEn,
          categoryLabelBn: catAdv.categoryLabelBn,
          isRecommended: catAdv.isRecommended,
          selected: catAdv.selected,
        };
      });

      return NextResponse.json({
        success: true,
        source: dbStatus.mode,
        providerLabel: dbStatus.providerLabel,
        ageDays,
        criteriaCategory: getBirthAgeCriteriaCategory(ageDays),
        advices: resultAdvices,
      });
    } catch (e: any) {
      console.error("Error fetching advices:", e);
      return NextResponse.json({
        success: true,
        source: "fallback",
        ageDays,
        criteriaCategory: getBirthAgeCriteriaCategory(ageDays),
        advices: evaluatePatientAdvices(ageDays, isPreterm),
      });
    }
  }

  // 2b. Master Medicine List LOV endpoint (supports Oracle-style "%" wildcard & live text filter)
  if (action === "medicines") {
    const cleanQ = searchQuery.replace(/%/g, "").trim();
    try {
      if (dbStatus.mode === "postgres") {
        const hasQ = cleanQ.length > 0;
        const pgMeds = await executePostgresQuery<any>(
          `SELECT medicine_no, medicine_name, default_strength, default_uom,
                  default_qty, default_duration, default_inst_bn, default_inst_en
           FROM ip_medicine_master
           ${hasQ ? `WHERE medicine_name ILIKE $1 OR medicine_no ILIKE $1` : ""}
           ORDER BY medicine_name ASC
           LIMIT 100`,
          hasQ ? [`%${cleanQ}%`] : []
        );
        if (pgMeds.rows && pgMeds.rows.length > 0) {
          return NextResponse.json({
            success: true,
            source: "postgres",
            providerLabel: getPostgresProviderLabel(),
            data: pgMeds.rows.map((m: any) => ({
              medicineNo: m.medicine_no,
              medicineName: m.medicine_name,
              strength: m.default_strength || "",
              uom: m.default_uom || "",
              quantity: Number(m.default_qty) || 1,
              duration: m.default_duration || "",
              instructionsBn: m.default_inst_bn || "",
              instructionsEn: m.default_inst_en || "",
            })),
          });
        }
      }
    } catch (medMasterErr) {
      console.warn("Medicine master DB lookup fallback:", medMasterErr);
    }

    const filtered = cleanQ
      ? MEDICINE_MASTER_CATALOG.filter(
          (m) =>
            m.medicineName.toLowerCase().includes(cleanQ.toLowerCase()) ||
            m.medicineNo.toLowerCase().includes(cleanQ.toLowerCase())
        )
      : MEDICINE_MASTER_CATALOG;

    return NextResponse.json({
      success: true,
      source: "fallback",
      providerLabel: dbStatus.providerLabel,
      data: filtered,
    });
  }

  // 2c. Generate Primary Key via PostgreSQL prc_build_pk on demand
  if (action === "generate-pk") {
    const kind = (searchParams.get("kind") || "both").toLowerCase();
    const companyNo = (searchParams.get("companyNo") || "1").trim() || "1";
    const yrmnFlag = (searchParams.get("yrmnFlag") || "Y").toUpperCase() === "N" ? "N" : "Y";

    const fallbackPk = (prefix: string) => {
      const now = new Date();
      const yymm =
        String(now.getUTCFullYear()).slice(-2) +
        String(now.getUTCMonth() + 1).padStart(2, "0");
      const comp = companyNo.padStart(2, "0");
      const rnd = String(Math.floor(100000 + Math.random() * 899999));
      return yrmnFlag === "Y" ? `${prefix}${yymm}${comp}${rnd}` : `${prefix}${comp}${rnd}`;
    };

    try {
      if (dbStatus.mode === "postgres") {
        let admissionNo: string | undefined;
        let regNo: string | undefined;
        if (kind === "admission" || kind === "both") {
          const r = await executePostgresQuery<{ pk: string }>(
            `SELECT prc_build_pk(NULL, 'seq_ip_admission', 'A', $1, $2) AS pk`,
            [companyNo, yrmnFlag]
          );
          admissionNo = r.rows?.[0]?.pk;
        }
        if (kind === "registration" || kind === "both") {
          const r = await executePostgresQuery<{ pk: string }>(
            `SELECT prc_build_pk(NULL, 'seq_op_registration', 'R', $1, $2) AS pk`,
            [companyNo, yrmnFlag]
          );
          regNo = r.rows?.[0]?.pk;
        }
        return NextResponse.json({
          success: true,
          source: "postgres",
          admissionNo,
          regNo,
        });
      }
    } catch (pkErr: any) {
      console.warn("prc_build_pk call failed, using fallback PK:", pkErr);
    }

    return NextResponse.json({
      success: true,
      source: "fallback",
      admissionNo: kind === "admission" || kind === "both" ? fallbackPk("A") : undefined,
      regNo: kind === "registration" || kind === "both" ? fallbackPk("R") : undefined,
    });
  }

  // 3. Fetch Specific Admission Discharge Summary
  if (admissionId) {
    const cleanAdmNo = admissionId.trim();

    // --- POSTGRES (Neon / Local Postgres) ---
    if (dbStatus.mode === "postgres") {
      try {
        const pgJoin = await executePostgresQuery<any>(
          `SELECT
             a.admission_no AS "ADMISSION_NO",
             a.reg_no AS "REG_NO",
             COALESCE(a.full_name, r.full_name, TRIM(COALESCE(r.first_name,'') || ' ' || COALESCE(r.last_name,''))) AS "PATIENT_NAME",
             r.fname AS "FATHER_NAME",
             r.mname AS "MOTHER_NAME",
             r.national_id AS "NATIONAL_ID",
             r.address AS "ADDRESS",
             r.mother_gender AS "MOTHER_GENDER",
             r.mother_blood_group AS "MOTHER_BLOOD_GROUP",
             TO_CHAR(r.dob, 'YYYY-MM-DD') AS "DOB",
             COALESCE(d.pat_agedescribe, a.pat_age, (COALESCE(r.age_yy,0) || ' Y ' || COALESCE(r.age_mm,0) || ' M ' || COALESCE(r.age_dd,0) || ' D')) AS "PAT_AGE",
             COALESCE(d.gender, a.gender, r.gender) AS "GENDER",
             COALESCE(d.blood_cgroup, r.blood_group, '') AS "BLOOD_GROUP",
             COALESCE(d.birth_weight, r.birth_weight) AS "BIRTH_WEIGHT",
             d.dis_weight AS "DIS_WEIGHT",
             d.ofc_adm AS "OFC_ADM",
             d.ofc_dc AS "OFC_DC",
             a.bed_no AS "BED_NO",
             COALESCE(b.bed_name, a.ward_cabin) AS "BED_NAME",
             b.ward_no AS "WARD_NO",
             TO_CHAR(a.admission_dt, 'YYYY-MM-DD') AS "ADMISSION_DATE",
             TO_CHAR(COALESCE(d.discharge_date, CURRENT_DATE), 'YYYY-MM-DD') AS "DISCHARGE_DATE",
             TO_CHAR(COALESCE(d.delivery_date, r.dob, CURRENT_DATE), 'YYYY-MM-DD') AS "DELIVERY_DATE",
             d.delivery_hour AS "DELIVERY_HOUR",
             d.discharge_type AS "DISCHARGE_TYPE",
             d.discharge_note AS "DISCHARGE_NOTE",
             d.admitting_doctor AS "ADMITTING_DOCTOR",
             COALESCE(a.doc_name, a.primary_doctor) AS "ADMITTING_DOC_DEFAULT",
             d.consultant_by AS "CONSULTANT_BY",
             COALESCE(d.primary_doctor, a.doc_name, a.primary_doctor) AS "CONSULTANT_NAME",
             d.register_doctor AS "REGISTER_DOCTOR",
             d.child_gender AS "CHILD_GENDER",
             d.child_blood_group AS "CHILD_BLOOD_GROUP",
             d.age_comments AS "AGE_COMMENTS",
             d.chief_complaint AS "CHIEF_COMPLAINT",
             d.hp_treatment AS "HP_TREATMENT",
             d.diagnosis AS "DIAGNOSIS",
             d.case_summary AS "CASE_SUMMARY",
             d.investigation AS "INVESTIGATION",
             d.advice AS "ADVICE",
             d.referral_note AS "REFERRAL_NOTE",
             d.treat_on_dis AS "TREAT_ON_DIS",
             d.pat_agedescribe AS "PAT_AGEDESCRIBE",
             r.pat_mobile AS "PAT_MOBILE",
             r.contact_phone AS "CONTACT_PHONE",
             (d.admission_no IS NOT NULL) AS "HAS_DISCHARGE"
           FROM ip_admission a
           LEFT JOIN op_registration r ON r.reg_no = a.reg_no
           LEFT JOIN ip_bed b ON b.bed_no = a.bed_no
           LEFT JOIN ip_nicupicudischarge d ON UPPER(d.admission_no) = UPPER(a.admission_no)
           WHERE UPPER(a.admission_no) = UPPER($1)
              OR UPPER(COALESCE(a.reg_no, '')) = UPPER($1)
           ORDER BY CASE WHEN UPPER(a.admission_no) = UPPER($1) THEN 0 ELSE 1 END,
                    a.admission_dt DESC NULLS LAST
           LIMIT 1`,
          [cleanAdmNo]
        );

        let row = pgJoin.rows?.[0] || null;

        if (!row) {
          const pgDirect = await executePostgresQuery<any>(
            `SELECT
               d.admission_no AS "ADMISSION_NO",
               ('REG-' || d.admission_no) AS "REG_NO",
               ('Baby of Admission ' || d.admission_no) AS "PATIENT_NAME",
               NULL AS "FATHER_NAME",
               NULL AS "MOTHER_NAME",
               TO_CHAR(d.delivery_date, 'YYYY-MM-DD') AS "DOB",
               d.pat_agedescribe AS "PAT_AGE",
               d.gender AS "GENDER",
               d.blood_cgroup AS "BLOOD_GROUP",
               d.birth_weight AS "BIRTH_WEIGHT",
               d.dis_weight AS "DIS_WEIGHT",
               d.ofc_adm AS "OFC_ADM",
               d.ofc_dc AS "OFC_DC",
               'BED-NICU' AS "BED_NO",
               'NICU Step-down Unit' AS "BED_NAME",
               'NICU-L3' AS "WARD_NO",
               TO_CHAR(COALESCE(d.delivery_date, d.discharge_date), 'YYYY-MM-DD') AS "ADMISSION_DATE",
               TO_CHAR(d.discharge_date, 'YYYY-MM-DD') AS "DISCHARGE_DATE",
               d.primary_doctor AS "CONSULTANT_NAME",
               d.chief_complaint AS "CHIEF_COMPLAINT",
               d.hp_treatment AS "HP_TREATMENT",
               d.diagnosis AS "DIAGNOSIS",
               d.case_summary AS "CASE_SUMMARY",
               d.investigation AS "INVESTIGATION",
               d.advice AS "ADVICE",
               d.referral_note AS "REFERRAL_NOTE",
               d.treat_on_dis AS "TREAT_ON_DIS",
               d.pat_agedescribe AS "PAT_AGEDESCRIBE",
               NULL AS "PAT_MOBILE"
             FROM ip_nicupicudischarge d
             WHERE UPPER(d.admission_no) = UPPER($1)
             LIMIT 1`,
            [cleanAdmNo]
          );
          row = pgDirect.rows?.[0] || null;
        }

        if (!row) {
          return NextResponse.json(
            {
              success: false,
              message: `No patient or admission record found for Admission ID: ${admissionId}`,
              data: null,
            },
            { status: 404 }
          );
        }

        const resolvedAdmNo = String(row.ADMISSION_NO || cleanAdmNo).trim();

        const medRes = await executePostgresQuery<any>(
          `SELECT medicine_no, medicine_name, strength, uom, quantity, duration, instructions_en, instructions_bn, sl_no
           FROM ip_nicupicudismedicine
           WHERE UPPER(admission_no) = UPPER($1)
           ORDER BY sl_no, medicine_no`,
          [resolvedAdmNo]
        );

        let medications: MedicationItem[] = (medRes.rows || []).map((m: any, idx: number) => ({
          id: m.medicine_no || `med-${idx + 1}`,
          name: m.medicine_name || "",
          dosage: m.strength ? `${m.strength} ${m.uom || ""}`.trim() : "",
          frequency: m.instructions_en || "OD (Once Daily)",
          duration: m.duration || "7 Days",
          instructions: m.instructions_en || "",
          instructionsBn: m.instructions_bn || "",
          strength: m.strength || "",
          uom: m.uom || "",
          quantity: Number(m.quantity) || 1,
        }));

        if (medications.length === 0) {
          medications = parseFallbackMedications(row.TREAT_ON_DIS);
        }

        const assignRes = await executePostgresQuery<any>(
          `SELECT advice_id, advice_type, advice_en, advice_bn
           FROM ip_nicuadvice_assign
           WHERE UPPER(admission_no) = UPPER($1)
           ORDER BY advice_id`,
          [resolvedAdmNo]
        );

        const { summary, criteriaCategory } = mapRowToDischargeSummary(
          row,
          medications,
          assignRes.rows || []
        );

        return NextResponse.json({
          success: true,
          source: "postgres",
          providerLabel: getPostgresProviderLabel(),
          criteriaCategory,
          data: summary,
        });
      } catch (pgErr: any) {
        console.error("Postgres GET /api/discharge failed, checking offline fallback:", pgErr);
      }
    }

    // --- ORACLE 12c ---
    if (dbStatus.mode === "oracle") {
      try {
        const sqlJoin = `
          SELECT 
            a.ADMISSION_NO, a.REG_NO,
            NVL(a.FULL_NAME, NVL(r.FULL_NAME, r.FIRST_NAME || ' ' || r.LAST_NAME)) AS PATIENT_NAME,
            r.FNAME AS FATHER_NAME, r.MNAME AS MOTHER_NAME,
            TO_CHAR(r.DOB, 'YYYY-MM-DD') AS DOB,
            NVL(d.PAT_AGEDESCRIBE, NVL(a.PAT_AGE, r.AGE_YY || 'Y ' || r.AGE_MM || 'M ' || r.AGE_DD || 'D')) AS PAT_AGE,
            NVL(d.GENDER, NVL(a.GENDER, r.GENDER)) AS GENDER,
            NVL(d.BLOOD_CGROUP, NVL(r.BLOOD_GROUP, 'O+')) AS BLOOD_GROUP,
            NVL(d.BIRTH_WEIGHT, r.BIRTH_WEIGHT) AS BIRTH_WEIGHT,
            d.DIS_WEIGHT, d.OFC_ADM, d.OFC_DC, a.BED_NO,
            NVL(b.BED_NAME, a.WARD_CABIN) AS BED_NAME, b.WARD_NO,
            TO_CHAR(a.ADMISSION_DT, 'YYYY-MM-DD') AS ADMISSION_DATE,
            TO_CHAR(NVL(d.DISCHARGE_DATE, SYSDATE), 'YYYY-MM-DD') AS DISCHARGE_DATE,
            NVL(d.PRIMARY_DOCTOR, NVL(a.DOC_NAME, a.PRIMARY_DOCTOR)) AS CONSULTANT_NAME,
            d.CHIEF_COMPLAINT, d.HP_TREATMENT, d.DIAGNOSIS, d.CASE_SUMMARY,
            d.INVESTIGATION, d.ADVICE, d.REFERRAL_NOTE, d.TREAT_ON_DIS,
            d.PAT_AGEDESCRIBE, r.PAT_MOBILE, r.CONTACT_PHONE,
            CASE WHEN d.ADMISSION_NO IS NOT NULL THEN 1 ELSE 0 END AS HAS_DISCHARGE
          FROM ATI_REGI.IP_ADMISSION a
          LEFT JOIN ATI_REGI.OP_REGISTRATION r ON r.REG_NO = a.REG_NO
          LEFT JOIN ATI_REGI.IP_BED b ON b.BED_NO = a.BED_NO
          LEFT JOIN ATI_REGI.IP_NICUPICUDISCHARGE d ON d.ADMISSION_NO = a.ADMISSION_NO
          WHERE UPPER(a.ADMISSION_NO) = UPPER(:adm_no)
             OR UPPER(a.REG_NO) = UPPER(:adm_no)
          ORDER BY CASE WHEN UPPER(a.ADMISSION_NO) = UPPER(:adm_no) THEN 0 ELSE 1 END,
                   a.ADMISSION_DT DESC NULLS LAST
          FETCH FIRST 1 ROWS ONLY
        `;

        const joinResult = await executeOracleQuery<any>(sqlJoin, { adm_no: cleanAdmNo });
        let row = joinResult.rows && joinResult.rows.length > 0 ? joinResult.rows[0] : null;

        if (!row) {
          const sqlDcDirect = `
            SELECT 
              d.ADMISSION_NO, 'REG-' || d.ADMISSION_NO AS REG_NO,
              NVL(p.PATIENT_NM, 'Baby of Admission ' || d.ADMISSION_NO) AS PATIENT_NAME,
              NULL AS FATHER_NAME, NULL AS MOTHER_NAME,
              TO_CHAR(d.DELIVERY_DATE, 'YYYY-MM-DD') AS DOB,
              d.PAT_AGEDESCRIBE AS PAT_AGE, d.GENDER,
              d.BLOOD_CGROUP AS BLOOD_GROUP, d.BIRTH_WEIGHT, d.DIS_WEIGHT,
              d.OFC_ADM, d.OFC_DC, 'BED-NICU' AS BED_NO,
              'NICU Step-down Unit' AS BED_NAME, 'NICU-L3' AS WARD_NO,
              TO_CHAR(NVL(d.DELIVERY_DATE, d.DISCHARGE_DATE), 'YYYY-MM-DD') AS ADMISSION_DATE,
              TO_CHAR(d.DISCHARGE_DATE, 'YYYY-MM-DD') AS DISCHARGE_DATE,
              d.PRIMARY_DOCTOR AS CONSULTANT_NAME, d.CHIEF_COMPLAINT,
              d.HP_TREATMENT, d.DIAGNOSIS, d.CASE_SUMMARY, d.INVESTIGATION,
              d.ADVICE, d.REFERRAL_NOTE, d.TREAT_ON_DIS, d.PAT_AGEDESCRIBE,
              NULL AS PAT_MOBILE
            FROM ATI_REGI.IP_NICUPICUDISCHARGE d
            LEFT JOIN ATI_REGI.HC_PATIENTS p ON p.PATIENT_NO = d.ADMISSION_NO
            WHERE UPPER(d.ADMISSION_NO) = UPPER(:adm_no)
          `;
          const directResult = await executeOracleQuery<any>(sqlDcDirect, { adm_no: cleanAdmNo });
          if (directResult.rows && directResult.rows.length > 0) {
            row = directResult.rows[0];
          }
        }

        if (!row) {
          return NextResponse.json(
            {
              success: false,
              message: `No patient or admission record found for Admission ID: ${admissionId}`,
              data: null,
            },
            { status: 404 }
          );
        }

        const resolvedOracleAdmNo = String(row.ADMISSION_NO || cleanAdmNo).trim();

        let medications: MedicationItem[] = [];
        try {
          const medResult = await executeOracleQuery<any>(
            `SELECT MEDICINE_NO, MEDICINE_NAME, STRENGTH, UOM, QUANTITY, DURATION, INSTRUCTIONS_EN, INSTRUCTIONS_BN, SL_NO
             FROM ATI_REGI.IP_NICUPICUDISMEDICINE
             WHERE UPPER(ADMISSION_NO) = UPPER(:adm_no)
             ORDER BY SL_NO, MEDICINE_NO`,
            { adm_no: resolvedOracleAdmNo }
          );
          if (medResult.rows && medResult.rows.length > 0) {
            medications = medResult.rows.map((m: any, idx: number) => ({
              id: m.MEDICINE_NO || `med-${idx + 1}`,
              name: m.MEDICINE_NAME || "",
              dosage: m.STRENGTH ? `${m.STRENGTH} ${m.UOM || ""}`.trim() : "",
              frequency: m.INSTRUCTIONS_EN || "OD (Once Daily)",
              duration: m.DURATION || "7 Days",
              instructions: m.INSTRUCTIONS_EN || "",
              instructionsBn: m.INSTRUCTIONS_BN || "",
              strength: m.STRENGTH || "",
              uom: m.UOM || "",
              quantity: m.QUANTITY || 1,
            }));
          }
        } catch (medErr) {
          console.warn("Could not query IP_NICUPICUDISMEDICINE:", medErr);
        }

        if (medications.length === 0) {
          medications = parseFallbackMedications(row.TREAT_ON_DIS);
        }

        let assignRows: any[] = [];
        try {
          const assignResult = await executeOracleQuery<any>(
            `SELECT a.ADVICE_ID, a.ADVICE_TYPE, a.ADVICE_EN, a.ADVICE_BN
             FROM ATI_REGI.IP_NICUADVICE_ASSIGN a
             WHERE UPPER(a.ADMISSION_NO) = UPPER(:adm_no)
             ORDER BY a.ADVICE_ID`,
            { adm_no: resolvedOracleAdmNo }
          );
          assignRows = assignResult.rows || [];
        } catch (advErr) {
          console.warn("Could not query IP_NICUADVICE_ASSIGN:", advErr);
        }

        const { summary, criteriaCategory } = mapRowToDischargeSummary(
          row,
          medications,
          assignRows
        );

        return NextResponse.json({
          success: true,
          source: "oracle",
          providerLabel: "Oracle 12c",
          criteriaCategory,
          data: summary,
        });
      } catch (oraErr: any) {
        console.error("Oracle GET /api/discharge failed:", oraErr);
        return NextResponse.json(
          { success: false, error: oraErr.message || "Database query failed" },
          { status: 500 }
        );
      }
    }

    // --- OFFLINE LOCAL STORE ---
    const offlineRecord = getOfflineDischargeByAdmission(cleanAdmNo);
    if (!offlineRecord) {
      return NextResponse.json(
        {
          success: false,
          source: "offline",
          message: `No offline patient found for Admission ID: ${admissionId}. Try NICU-2026-081, NICU-2026-082, or NICU-2026-083.`,
          data: null,
        },
        { status: 404 }
      );
    }

    const calculatedAgeDays = calculateAgeInDays(
      offlineRecord.dob,
      offlineRecord.dischargeDate,
      offlineRecord.age
    );
    const criteriaCategory = getBirthAgeCriteriaCategory(calculatedAgeDays);

    return NextResponse.json({
      success: true,
      source: "offline",
      providerLabel: dbStatus.providerLabel,
      criteriaCategory,
      data: offlineRecord,
    });
  }

  // 4. List & search ALL admitted patients (IP_ADMISSION + OP_REGISTRATION + IP_BED + optional discharge)
  try {
    if (dbStatus.mode === "postgres") {
      const hasSearch = searchQuery.length > 0;
      const likePattern = `%${searchQuery}%`;
      const pgList = await executePostgresQuery<any>(
        `SELECT 
           a.admission_no AS "ADMISSION_NO",
           COALESCE(a.reg_no, '') AS "REG_NO",
           COALESCE(a.full_name, r.full_name, TRIM(COALESCE(r.first_name,'') || ' ' || COALESCE(r.last_name,'')), ('Patient ' || a.admission_no)) AS "PATIENT_NAME",
           COALESCE(r.mname, '') AS "MOTHER_NAME",
           COALESCE(r.fname, '') AS "FATHER_NAME",
           COALESCE(d.pat_agedescribe, a.pat_age, (COALESCE(r.age_yy,0) || 'Y ' || COALESCE(r.age_mm,0) || 'M ' || COALESCE(r.age_dd,0) || 'D')) AS "PAT_AGE",
           TO_CHAR(r.dob, 'YYYY-MM-DD') AS "DOB",
           COALESCE(d.gender, a.gender, r.gender, '') AS "GENDER",
           COALESCE(d.blood_cgroup, r.blood_group, '') AS "BLOOD_GROUP",
           COALESCE(d.birth_weight, r.birth_weight) AS "BIRTH_WEIGHT",
           COALESCE(d.diagnosis, 'Admitted Inpatient') AS "DIAGNOSIS",
           COALESCE(a.bed_no, '') AS "BED_NO",
           COALESCE(b.bed_name, a.ward_cabin, a.bed_no, '') AS "BED_NAME",
           COALESCE(b.ward_no, '') AS "WARD_NO",
           TO_CHAR(a.admission_dt, 'YYYY-MM-DD') AS "ADMISSION_DATE",
           TO_CHAR(d.discharge_date, 'YYYY-MM-DD') AS "DISCHARGE_DATE",
           COALESCE(d.primary_doctor, a.doc_name, a.primary_doctor, '') AS "PRIMARY_DOCTOR",
           COALESCE(r.pat_mobile, r.contact_phone, '') AS "PAT_MOBILE",
           (d.admission_no IS NOT NULL) AS "HAS_DISCHARGE"
         FROM ip_admission a
         LEFT JOIN op_registration r ON r.reg_no = a.reg_no
         LEFT JOIN ip_bed b ON b.bed_no = a.bed_no
         LEFT JOIN ip_nicupicudischarge d ON UPPER(d.admission_no) = UPPER(a.admission_no)
         ${
           hasSearch
             ? `WHERE a.admission_no ILIKE $1
                OR COALESCE(a.reg_no, '') ILIKE $1
                OR COALESCE(a.full_name, r.full_name, '') ILIKE $1
                OR COALESCE(r.mname, '') ILIKE $1
                OR COALESCE(r.fname, '') ILIKE $1
                OR COALESCE(a.bed_no, '') ILIKE $1
                OR COALESCE(b.bed_name, a.ward_cabin, '') ILIKE $1
                OR COALESCE(r.pat_mobile, r.contact_phone, '') ILIKE $1
                OR COALESCE(a.doc_name, a.primary_doctor, '') ILIKE $1`
             : ""
         }
         ORDER BY a.admission_dt DESC NULLS LAST, a.admission_no DESC
         LIMIT 100`,
        hasSearch ? [likePattern] : []
      );

      return NextResponse.json({
        success: true,
        source: "postgres",
        providerLabel: getPostgresProviderLabel(),
        rowCount: pgList.rows?.length || 0,
        data: pgList.rows || [],
      });
    }

    if (dbStatus.mode === "oracle") {
      const hasSearch = searchQuery.length > 0;
      const likePattern = `%${searchQuery.toUpperCase()}%`;
      const listResult = await executeOracleQuery<any>(
        `SELECT 
           a.ADMISSION_NO,
           a.REG_NO,
           NVL(a.FULL_NAME, NVL(r.FULL_NAME, 'Patient ' || a.ADMISSION_NO)) AS PATIENT_NAME,
           r.MNAME AS MOTHER_NAME,
           r.FNAME AS FATHER_NAME,
           NVL(d.PAT_AGEDESCRIBE, a.PAT_AGE) AS PAT_AGE,
           TO_CHAR(r.DOB, 'YYYY-MM-DD') AS DOB,
           NVL(d.GENDER, NVL(a.GENDER, r.GENDER)) AS GENDER,
           NVL(d.BLOOD_CGROUP, r.BLOOD_GROUP) AS BLOOD_GROUP,
           NVL(d.BIRTH_WEIGHT, r.BIRTH_WEIGHT) AS BIRTH_WEIGHT,
           NVL(d.DIAGNOSIS, 'Admitted Inpatient') AS DIAGNOSIS,
           a.BED_NO,
           NVL(b.BED_NAME, NVL(a.WARD_CABIN, a.BED_NO)) AS BED_NAME,
           b.WARD_NO,
           TO_CHAR(a.ADMISSION_DT, 'YYYY-MM-DD') AS ADMISSION_DATE,
           TO_CHAR(d.DISCHARGE_DATE, 'YYYY-MM-DD') AS DISCHARGE_DATE,
           NVL(d.PRIMARY_DOCTOR, NVL(a.DOC_NAME, a.PRIMARY_DOCTOR)) AS PRIMARY_DOCTOR,
           NVL(r.PAT_MOBILE, r.CONTACT_PHONE) AS PAT_MOBILE,
           CASE WHEN d.ADMISSION_NO IS NOT NULL THEN 1 ELSE 0 END AS HAS_DISCHARGE
         FROM ATI_REGI.IP_ADMISSION a
         LEFT JOIN ATI_REGI.OP_REGISTRATION r ON r.REG_NO = a.REG_NO
         LEFT JOIN ATI_REGI.IP_BED b ON b.BED_NO = a.BED_NO
         LEFT JOIN ATI_REGI.IP_NICUPICUDISCHARGE d ON d.ADMISSION_NO = a.ADMISSION_NO
         ${
           hasSearch
             ? `WHERE UPPER(a.ADMISSION_NO) LIKE :q
                OR UPPER(NVL(a.REG_NO, '')) LIKE :q
                OR UPPER(NVL(a.FULL_NAME, NVL(r.FULL_NAME, ''))) LIKE :q
                OR UPPER(NVL(r.MNAME, '')) LIKE :q
                OR UPPER(NVL(r.FNAME, '')) LIKE :q
                OR UPPER(NVL(a.BED_NO, '')) LIKE :q
                OR UPPER(NVL(b.BED_NAME, NVL(a.WARD_CABIN, ''))) LIKE :q
                OR UPPER(NVL(r.PAT_MOBILE, NVL(r.CONTACT_PHONE, ''))) LIKE :q`
             : ""
         }
         ORDER BY a.ADMISSION_DT DESC NULLS LAST, a.ADMISSION_NO DESC
         FETCH FIRST 100 ROWS ONLY`,
        hasSearch ? { q: likePattern } : {}
      );

      return NextResponse.json({
        success: true,
        source: "oracle",
        providerLabel: "Oracle 12c",
        rowCount: listResult.rows?.length || 0,
        data: listResult.rows || [],
      });
    }

    const offlineList = listOfflineDischarges(searchQuery);
    return NextResponse.json({
      success: true,
      source: "offline",
      providerLabel: dbStatus.providerLabel,
      rowCount: offlineList.length,
      data: offlineList,
    });
  } catch (error: any) {
    console.error("GET /api/discharge List Error:", error);
    const offlineList = listOfflineDischarges(searchQuery);
    return NextResponse.json({
      success: true,
      source: "offline",
      providerLabel: "Offline Local Mode (Fallback)",
      rowCount: offlineList.length,
      data: offlineList,
    });
  }
}

/**
 * POST /api/discharge
 * Saves or updates clinical discharge records into Postgres (Neon/Local), Oracle 12c, or Offline Store.
 */
export async function POST(request: NextRequest) {
  try {
    const body: DischargeSummary & { action?: "admit" | "discharge" } = await request.json();
    const isAdmitOnly = body.action === "admit";

    if (!body.patientName || (!isAdmitOnly && !body.admissionId)) {
      return NextResponse.json(
        {
          success: false,
          error: isAdmitOnly
            ? "Patient Name is required."
            : "Admission ID and Patient Name are required fields.",
        },
        { status: 400 }
      );
    }

    const dbStatus = await resolveDatabaseHealth();

    const generateFallbackPk = (prefix: string) => {
      const now = new Date();
      const yymm =
        String(now.getUTCFullYear()).slice(-2) +
        String(now.getUTCMonth() + 1).padStart(2, "0");
      const seq = String(Date.now()).slice(-6);
      return `${prefix}${yymm}01${seq}`;
    };

    let cleanAdmNo = (body.admissionId || "").trim();
    let cleanRegNo = (body.regNo || "").trim().slice(0, 30);

    // Auto-generate Admission No & Registration No via PostgreSQL prc_build_pk when blank
    if (dbStatus.mode === "postgres") {
      if (!cleanAdmNo) {
        const admPkRes = await executePostgresQuery<{ pk: string }>(
          `SELECT prc_build_pk(NULL, 'seq_ip_admission', 'A', '1', 'Y') AS pk`
        );
        cleanAdmNo = (admPkRes.rows?.[0]?.pk || generateFallbackPk("A")).trim();
      }
      if (!cleanRegNo) {
        const regPkRes = await executePostgresQuery<{ pk: string }>(
          `SELECT prc_build_pk(NULL, 'seq_op_registration', 'R', '1', 'Y') AS pk`
        );
        cleanRegNo = (regPkRes.rows?.[0]?.pk || generateFallbackPk("R")).trim().slice(0, 30);
      }
    } else {
      if (!cleanAdmNo) cleanAdmNo = generateFallbackPk("A");
      if (!cleanRegNo) cleanRegNo = generateFallbackPk("R").slice(0, 30);
    }

    const cleanBedNo = (body.bedNo || "").trim().slice(0, 30);
    const birthWeightNum = body.birthWeight
      ? parseFloat(body.birthWeight.replace(/[^0-9.]/g, "")) || null
      : null;
    const disWeightNum = body.dischargeWeight
      ? parseFloat(body.dischargeWeight.replace(/[^0-9.]/g, "")) || null
      : null;
    const medicationsJson =
      body.medications && body.medications.length > 0
        ? JSON.stringify(body.medications)
        : "";

    // --- POSTGRES (Neon / Local Postgres) ---
    if (dbStatus.mode === "postgres") {
      const dcDate = body.dischargeDate || new Date().toISOString().slice(0, 10);
      const admDate = body.admissionDate || new Date().toISOString().slice(0, 10);
      const dobVal = body.dob && /^\d{4}-\d{2}-\d{2}$/.test(body.dob) ? body.dob : null;
      const deliveryDateVal =
        body.deliveryDate && /^\d{4}-\d{2}-\d{2}$/.test(body.deliveryDate)
          ? body.deliveryDate
          : dobVal;
      const doctor = (body.consultantName || body.admittingDoctor || "Attending Consultant").slice(0, 150);
      const admittingDoc = (body.admittingDoctor || doctor).slice(0, 150);
      const consultantBy = (body.consultantName || "").slice(0, 150);
      const registerDoc = (body.registerDoctor || "").slice(0, 150);
      const complaint = (body.chiefComplaint || body.primaryDiagnosis || "").slice(0, 2000);
      const treatment = (body.hospitalCourse || "").slice(0, 2000);
      const gender = body.gender === "Female" ? "F" : body.gender === "Other" ? "O" : "M";
      const childGender = (body.childGender || body.gender || "").slice(0, 20);
      const childBloodGroup = (body.childBloodGroup || body.bloodGroup || "").slice(0, 20);
      const summary = (body.secondaryDiagnosis || "").slice(0, 2000);
      const investigation = (body.investigationSummary || "").slice(0, 2000);
      const diagnosis = (body.primaryDiagnosis || "").slice(0, 2000);
      const ageDesc = (body.age || "").slice(0, 100);
      const ageComments = (body.ageComments || "").slice(0, 150);
      const advice = (body.feedingAdvice || body.instructions || "").slice(0, 2000);
      const bldCgroup = (body.childBloodGroup || body.bloodGroup || "").slice(0, 50);
      const referral = (body.instructions || "").slice(0, 2000);
      const dischargeType = (body.dischargeType || body.conditionAtDischarge || "Stable / Improved").slice(0, 100);
      const dischargeNote = (body.dischargeNote || "").slice(0, 2000);
      const deliveryHour = (body.deliveryHour || "").slice(0, 30);
      const ofcAdm = body.ofcAdm !== undefined && body.ofcAdm !== null ? String(body.ofcAdm).slice(0, 30) : null;
      const ofcDc = body.ofcDc !== undefined && body.ofcDc !== null ? String(body.ofcDc).slice(0, 30) : null;
      const patMobile = (body.emergencyContact || "").slice(0, 30);
      const nationalId = (body.nationalId || "").slice(0, 60);
      const address = (body.address || "").slice(0, 500);
      const motherGender = (body.motherGender || "").slice(0, 20);
      const motherBloodGroup = (body.motherBloodGroup || "").slice(0, 20);
      const bedName = (body.bedName || cleanBedNo || "Inpatient Bed").slice(0, 150);
      const wardNo = (body.wardName || "NICU").slice(0, 30);

      // 1. Sync IP_BED if bedNo provided
      if (cleanBedNo) {
        await executePostgresQuery(
          `INSERT INTO ip_bed (bed_no, ward_no, bed_name, company_no)
           VALUES ($1, $2, $3, '1')
           ON CONFLICT (bed_no) DO UPDATE SET
             ward_no  = COALESCE(NULLIF(EXCLUDED.ward_no, ''), ip_bed.ward_no),
             bed_name = COALESCE(NULLIF(EXCLUDED.bed_name, ''), ip_bed.bed_name)`,
          [cleanBedNo, wardNo, bedName]
        );
      }

      // 2. Sync OP_REGISTRATION (patient demographics, NID, address & parents)
      await executePostgresQuery(
        `INSERT INTO op_registration (
           reg_no, full_name, fname, mname, national_id, address,
           mother_gender, mother_blood_group, dob, gender, blood_group,
           pat_mobile, contact_phone, birth_weight, company_no
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9::date, $10, $11, $12, $12, $13, '1'
         )
         ON CONFLICT (reg_no) DO UPDATE SET
           full_name          = EXCLUDED.full_name,
           fname              = COALESCE(NULLIF(EXCLUDED.fname, ''), op_registration.fname),
           mname              = COALESCE(NULLIF(EXCLUDED.mname, ''), op_registration.mname),
           national_id        = COALESCE(NULLIF(EXCLUDED.national_id, ''), op_registration.national_id),
           address            = COALESCE(NULLIF(EXCLUDED.address, ''), op_registration.address),
           mother_gender      = COALESCE(NULLIF(EXCLUDED.mother_gender, ''), op_registration.mother_gender),
           mother_blood_group = COALESCE(NULLIF(EXCLUDED.mother_blood_group, ''), op_registration.mother_blood_group),
           dob                = COALESCE(EXCLUDED.dob, op_registration.dob),
           gender             = COALESCE(NULLIF(EXCLUDED.gender, ''), op_registration.gender),
           blood_group        = COALESCE(NULLIF(EXCLUDED.blood_group, ''), op_registration.blood_group),
           pat_mobile         = COALESCE(NULLIF(EXCLUDED.pat_mobile, ''), op_registration.pat_mobile),
           contact_phone      = COALESCE(NULLIF(EXCLUDED.contact_phone, ''), op_registration.contact_phone),
           birth_weight       = COALESCE(EXCLUDED.birth_weight, op_registration.birth_weight)`,
        [
          cleanRegNo,
          body.patientName.trim().slice(0, 150),
          (body.fatherName || "").trim().slice(0, 150) || null,
          (body.motherName || "").trim().slice(0, 150) || null,
          nationalId || null,
          address || null,
          motherGender || null,
          motherBloodGroup || null,
          dobVal,
          gender,
          bldCgroup || null,
          patMobile || null,
          birthWeightNum,
        ]
      );

      // 3. Sync IP_ADMISSION (inpatient admission details)
      await executePostgresQuery(
        `INSERT INTO ip_admission (
           admission_no, reg_no, bed_no, admission_dt, dis_timestamp,
           primary_doctor, doc_name, full_name, pat_age, gender, ward_cabin, company_no
         ) VALUES (
           $1, $2, $3, $4::date, $5::date, $6, $6, $7, $8, $9, $10, '1'
         )
         ON CONFLICT (admission_no) DO UPDATE SET
           reg_no         = EXCLUDED.reg_no,
           bed_no         = COALESCE(EXCLUDED.bed_no, ip_admission.bed_no),
           admission_dt   = COALESCE(EXCLUDED.admission_dt, ip_admission.admission_dt),
           dis_timestamp  = COALESCE(EXCLUDED.dis_timestamp, ip_admission.dis_timestamp),
           primary_doctor = COALESCE(NULLIF(EXCLUDED.primary_doctor, ''), ip_admission.primary_doctor),
           doc_name       = COALESCE(NULLIF(EXCLUDED.doc_name, ''), ip_admission.doc_name),
           full_name      = EXCLUDED.full_name,
           pat_age        = COALESCE(NULLIF(EXCLUDED.pat_age, ''), ip_admission.pat_age),
           gender         = COALESCE(NULLIF(EXCLUDED.gender, ''), ip_admission.gender),
           ward_cabin     = COALESCE(NULLIF(EXCLUDED.ward_cabin, ''), ip_admission.ward_cabin)`,
        [
          cleanAdmNo,
          cleanRegNo,
          cleanBedNo || null,
          admDate,
          isAdmitOnly ? null : dcDate,
          admittingDoc,
          body.patientName.trim().slice(0, 150),
          ageDesc || null,
          gender,
          bedName,
        ]
      );

      if (isAdmitOnly) {
        return NextResponse.json({
          success: true,
          source: "postgres",
          providerLabel: dbStatus.providerLabel,
          message: `Patient ${body.patientName} (${cleanAdmNo} / ${cleanRegNo}) registered & admitted in ${dbStatus.providerLabel}!`,
          admissionId: cleanAdmNo,
          regNo: cleanRegNo,
        });
      }

      await executePostgresQuery(
        `INSERT INTO ip_nicupicudischarge (
           admission_no, discharge_date, delivery_date, delivery_hour,
           discharge_type, discharge_note, primary_doctor, admitting_doctor,
           consultant_by, register_doctor, chief_complaint, hp_treatment,
           birth_weight, dis_weight, ofc_adm, ofc_dc, gender, child_gender,
           child_blood_group, case_summary, investigation, diagnosis,
           treat_on_dis, pat_agedescribe, age_comments, advice, blood_cgroup,
           referral_note, company_no, entered_by, entry_timestamp
         ) VALUES (
           $1, $2::date, $3::date, $4, $5, $6, $7, $8, $9, $10, $11, $12,
           $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25,
           $26, $27, $28, '1', 'WEB_USER', NOW()
         )
         ON CONFLICT (admission_no) DO UPDATE SET
           discharge_date    = EXCLUDED.discharge_date,
           delivery_date     = EXCLUDED.delivery_date,
           delivery_hour     = EXCLUDED.delivery_hour,
           discharge_type    = EXCLUDED.discharge_type,
           discharge_note    = EXCLUDED.discharge_note,
           primary_doctor    = EXCLUDED.primary_doctor,
           admitting_doctor  = EXCLUDED.admitting_doctor,
           consultant_by     = EXCLUDED.consultant_by,
           register_doctor   = EXCLUDED.register_doctor,
           chief_complaint   = EXCLUDED.chief_complaint,
           hp_treatment      = EXCLUDED.hp_treatment,
           birth_weight      = EXCLUDED.birth_weight,
           dis_weight        = EXCLUDED.dis_weight,
           ofc_adm           = EXCLUDED.ofc_adm,
           ofc_dc            = EXCLUDED.ofc_dc,
           gender            = EXCLUDED.gender,
           child_gender      = EXCLUDED.child_gender,
           child_blood_group = EXCLUDED.child_blood_group,
           case_summary      = EXCLUDED.case_summary,
           investigation     = EXCLUDED.investigation,
           diagnosis         = EXCLUDED.diagnosis,
           treat_on_dis      = EXCLUDED.treat_on_dis,
           pat_agedescribe   = EXCLUDED.pat_agedescribe,
           age_comments      = EXCLUDED.age_comments,
           advice            = EXCLUDED.advice,
           blood_cgroup      = EXCLUDED.blood_cgroup,
           referral_note     = EXCLUDED.referral_note,
           updated_by        = 'WEB_USER',
           update_timestamp  = NOW()`,
        [
          cleanAdmNo,
          dcDate,
          deliveryDateVal,
          deliveryHour || null,
          dischargeType,
          dischargeNote || null,
          doctor,
          admittingDoc,
          consultantBy || null,
          registerDoc || null,
          complaint,
          treatment,
          birthWeightNum,
          disWeightNum,
          ofcAdm,
          ofcDc,
          gender,
          childGender || null,
          childBloodGroup || null,
          summary,
          investigation,
          diagnosis,
          medicationsJson.slice(0, 2000),
          ageDesc || "Neonate",
          ageComments || null,
          advice,
          bldCgroup || "O+",
          referral,
        ]
      );

      if (body.medications && Array.isArray(body.medications)) {
        await executePostgresQuery(
          `DELETE FROM ip_nicupicudismedicine WHERE UPPER(admission_no) = UPPER($1)`,
          [cleanAdmNo]
        );

        for (let idx = 0; idx < body.medications.length; idx++) {
          const med = body.medications[idx];
          if (!med.name) continue;
          await executePostgresQuery(
            `INSERT INTO ip_nicupicudismedicine (
               admission_no, sl_no, medicine_no, medicine_name, strength,
               uom, quantity, duration, instructions_en, instructions_bn,
               enter_by, enter_dt, company_no
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'WEB_USER', NOW(), '1')`,
            [
              cleanAdmNo,
              idx + 1,
              (med.id || `MED-${idx + 1}`).slice(0, 30),
              (med.name || "").slice(0, 150),
              (med.strength || med.dosage || "").slice(0, 50),
              (med.uom || "dose").slice(0, 30),
              med.quantity || 1,
              (med.duration || "7 Days").slice(0, 100),
              (med.frequency || med.instructions || "").slice(0, 2000),
              (med.instructionsBn || "").slice(0, 2000),
            ]
          );
        }
      }

      if (body.advices && Array.isArray(body.advices)) {
        await executePostgresQuery(
          `DELETE FROM ip_nicuadvice_assign WHERE UPPER(admission_no) = UPPER($1)`,
          [cleanAdmNo]
        );
        const selectedAdvices = body.advices.filter((a) => a.selected);
        for (const adv of selectedAdvices) {
          await executePostgresQuery(
            `INSERT INTO ip_nicuadvice_assign (
               admission_no, advice_id, advice_type, advice_en, advice_bn,
               enter_by, enter_dt, company_no
             ) VALUES ($1, $2, $3, $4, $5, 'WEB_USER', NOW(), '1')
             ON CONFLICT (admission_no, advice_id) DO UPDATE SET
               advice_en = EXCLUDED.advice_en,
               advice_bn = EXCLUDED.advice_bn`,
            [
              cleanAdmNo,
              (adv.adviceId || "A01").slice(0, 20),
              (adv.adviceType || "G").slice(0, 5),
              (adv.adviceEnglish || "").slice(0, 2000),
              (adv.adviceBanglaRaw || adv.adviceBangla || "").slice(0, 2000),
            ]
          );
        }
      }

      return NextResponse.json({
        success: true,
        source: "postgres",
        providerLabel: dbStatus.providerLabel,
        message: `Discharge summary, medications (${body.medications?.length || 0}), and advices (${
          body.advices?.filter((a) => a.selected).length || 0
        }) saved to ${dbStatus.providerLabel}!`,
        admissionId: cleanAdmNo,
      });
    }

    // --- ORACLE 12c ---
    if (dbStatus.mode === "oracle") {
      const mergeDischargeSql = `
        MERGE INTO ATI_REGI.IP_NICUPICUDISCHARGE target
        USING (
          SELECT 
            :adm_no AS ADMISSION_NO,
            TO_DATE(:dc_date, 'YYYY-MM-DD') AS DISCHARGE_DATE,
            :doctor AS PRIMARY_DOCTOR,
            :complaint AS CHIEF_COMPLAINT,
            :treatment AS HP_TREATMENT,
            :birth_wt AS BIRTH_WEIGHT,
            :dis_wt AS DIS_WEIGHT,
            :gender AS GENDER,
            :summary AS CASE_SUMMARY,
            :investigation AS INVESTIGATION,
            :diagnosis AS DIAGNOSIS,
            :treat_on_dis AS TREAT_ON_DIS,
            :age_desc AS PAT_AGEDESCRIBE,
            :advice AS ADVICE,
            :bld_cgroup AS BLOOD_CGROUP,
            :referral AS REFERRAL_NOTE,
            '1' AS COMPANY_NO,
            'WEB_USER' AS ENTERED_BY,
            SYSDATE AS ENTRY_TIMESTAMP
          FROM DUAL
        ) src
        ON (target.ADMISSION_NO = src.ADMISSION_NO)
        WHEN MATCHED THEN
          UPDATE SET 
            target.DISCHARGE_DATE   = src.DISCHARGE_DATE,
            target.PRIMARY_DOCTOR   = src.PRIMARY_DOCTOR,
            target.CHIEF_COMPLAINT  = src.CHIEF_COMPLAINT,
            target.HP_TREATMENT     = src.HP_TREATMENT,
            target.BIRTH_WEIGHT     = src.BIRTH_WEIGHT,
            target.DIS_WEIGHT       = src.DIS_WEIGHT,
            target.GENDER           = src.GENDER,
            target.CASE_SUMMARY     = src.CASE_SUMMARY,
            target.INVESTIGATION    = src.INVESTIGATION,
            target.DIAGNOSIS        = src.DIAGNOSIS,
            target.TREAT_ON_DIS     = src.TREAT_ON_DIS,
            target.PAT_AGEDESCRIBE  = src.PAT_AGEDESCRIBE,
            target.ADVICE           = src.ADVICE,
            target.BLOOD_CGROUP     = src.BLOOD_CGROUP,
            target.REFERRAL_NOTE    = src.REFERRAL_NOTE,
            target.UPDATED_BY       = 'WEB_USER',
            target.UPDATE_TIMESTAMP = SYSDATE
        WHEN NOT MATCHED THEN
          INSERT (
            ADMISSION_NO, DISCHARGE_DATE, PRIMARY_DOCTOR, CHIEF_COMPLAINT,
            HP_TREATMENT, BIRTH_WEIGHT, DIS_WEIGHT, GENDER, CASE_SUMMARY,
            INVESTIGATION, DIAGNOSIS, TREAT_ON_DIS, PAT_AGEDESCRIBE,
            ADVICE, BLOOD_CGROUP, REFERRAL_NOTE, COMPANY_NO, ENTERED_BY, ENTRY_TIMESTAMP
          )
          VALUES (
            src.ADMISSION_NO, src.DISCHARGE_DATE, src.PRIMARY_DOCTOR, src.CHIEF_COMPLAINT,
            src.HP_TREATMENT, src.BIRTH_WEIGHT, src.DIS_WEIGHT, src.GENDER, src.CASE_SUMMARY,
            src.INVESTIGATION, src.DIAGNOSIS, src.TREAT_ON_DIS, src.PAT_AGEDESCRIBE,
            src.ADVICE, src.BLOOD_CGROUP, src.REFERRAL_NOTE, src.COMPANY_NO, src.ENTERED_BY, src.ENTRY_TIMESTAMP
          )
      `;

      const binds = {
        adm_no: cleanAdmNo,
        dc_date: body.dischargeDate || new Date().toISOString().slice(0, 10),
        doctor: (body.consultantName || "Attending Consultant").slice(0, 16),
        complaint: (body.primaryDiagnosis || "Routine NICU Discharge").slice(0, 2000),
        treatment: (body.hospitalCourse || "Standard neonatal care given").slice(0, 2000),
        birth_wt: birthWeightNum,
        dis_wt: disWeightNum,
        gender: body.gender === "Female" ? "F" : "M",
        summary: (body.secondaryDiagnosis || "").slice(0, 2000),
        investigation: (body.investigationSummary || "").slice(0, 2000),
        diagnosis: (body.primaryDiagnosis || "").slice(0, 2000),
        treat_on_dis: medicationsJson.slice(0, 2000),
        age_desc: (body.age || "Neonate").slice(0, 100),
        advice: (body.feedingAdvice || body.instructions || "").slice(0, 2000),
        bld_cgroup: (body.bloodGroup || "O+").slice(0, 50),
        referral: (body.instructions || "Follow-up at Outpatient Clinic").slice(0, 100),
      };

      await executeOracleQuery(mergeDischargeSql, binds, { autoCommit: true });

      if (body.medications && Array.isArray(body.medications)) {
        await executeOracleQuery(
          `DELETE FROM ATI_REGI.IP_NICUPICUDISMEDICINE WHERE UPPER(ADMISSION_NO) = UPPER(:adm_no)`,
          { adm_no: cleanAdmNo },
          { autoCommit: true }
        );
        for (let idx = 0; idx < body.medications.length; idx++) {
          const med = body.medications[idx];
          if (!med.name) continue;
          await executeOracleQuery(
            `INSERT INTO ATI_REGI.IP_NICUPICUDISMEDICINE (
               ADMISSION_NO, SL_NO, MEDICINE_NO, MEDICINE_NAME, STRENGTH,
               UOM, QUANTITY, DURATION, INSTRUCTIONS_EN, INSTRUCTIONS_BN,
               ENTER_BY, ENTER_DT, COMPANY_NO
             ) VALUES (
               :adm_no, :sl_no, :med_no, :med_name, :strength,
               :uom, :qty, :duration, :inst_en, :inst_bn,
               'WEB_USER', SYSDATE, '1'
             )`,
            {
              adm_no: cleanAdmNo,
              sl_no: idx + 1,
              med_no: (med.id || `MED-${idx + 1}`).slice(0, 20),
              med_name: (med.name || "").slice(0, 150),
              strength: (med.strength || med.dosage || "").slice(0, 10),
              uom: (med.uom || "dose").slice(0, 20),
              qty: med.quantity || 1,
              duration: (med.duration || "7 Days").slice(0, 100),
              inst_en: (med.frequency || med.instructions || "").slice(0, 2000),
              inst_bn: (med.instructionsBn || "").slice(0, 2000),
            },
            { autoCommit: true }
          );
        }
      }

      if (body.advices && Array.isArray(body.advices)) {
        await executeOracleQuery(
          `DELETE FROM ATI_REGI.IP_NICUADVICE_ASSIGN WHERE UPPER(ADMISSION_NO) = UPPER(:adm_no)`,
          { adm_no: cleanAdmNo },
          { autoCommit: true }
        );
        const selectedAdvices = body.advices.filter((a) => a.selected);
        for (const adv of selectedAdvices) {
          await executeOracleQuery(
            `INSERT INTO ATI_REGI.IP_NICUADVICE_ASSIGN (
               ADMISSION_NO, ADVICE_ID, ADVICE_TYPE, ADVICE_EN, ADVICE_BN,
               ENTER_BY, ENTER_DT, COMPANY_NO
             ) VALUES (
               :adm_no, :adv_id, :adv_type, :adv_en, :adv_bn,
               'WEB_USER', SYSDATE, '1'
             )`,
            {
              adm_no: cleanAdmNo,
              adv_id: (adv.adviceId || "A01").slice(0, 16),
              adv_type: (adv.adviceType || "G").slice(0, 1),
              adv_en: (adv.adviceEnglish || "").slice(0, 2000),
              adv_bn: (adv.adviceBanglaRaw || adv.adviceBangla || "").slice(0, 2000),
            },
            { autoCommit: true }
          );
        }
      }

      return NextResponse.json({
        success: true,
        source: "oracle",
        providerLabel: "Oracle 12c",
        message: `Discharge summary, medications (${body.medications?.length || 0}), and Bangla advices (${
          body.advices?.filter((a) => a.selected).length || 0
        }) saved successfully into Oracle DB!`,
        admissionId: cleanAdmNo,
      });
    }

    // --- OFFLINE LOCAL STORE ---
    saveOfflineDischarge({
      ...body,
      admissionId: cleanAdmNo,
      regNo: cleanRegNo,
      hasDischargeRecord: !isAdmitOnly,
    });
    return NextResponse.json({
      success: true,
      source: "offline",
      providerLabel: dbStatus.providerLabel,
      message: isAdmitOnly
        ? `Registered & admitted ${body.patientName} (${cleanAdmNo}) in offline local storage!`
        : `Saved offline to local storage (${cleanAdmNo}) with ${
            body.medications?.length || 0
          } medications and ${body.advices?.filter((a) => a.selected).length || 0} advices!`,
      admissionId: cleanAdmNo,
      regNo: cleanRegNo,
    });
  } catch (error: any) {
    console.error("POST /api/discharge Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to save discharge records.",
      },
      { status: 500 }
    );
  }
}
