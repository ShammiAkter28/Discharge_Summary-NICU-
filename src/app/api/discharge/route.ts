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
  const genderRaw = get("GENDER");

  const summary: DischargeSummary = {
    id: admissionNo,
    admissionId: admissionNo,
    regNo: get("REG_NO") || "",
    patientName,
    guardianName: guardianStr,
    fatherName,
    motherName,
    dob,
    calculatedAgeDays,
    birthAgeCriteriaCategory: criteriaCategory.labelBn,
    age: patAge || `${calculatedAgeDays} Days`,
    gender: genderRaw === "F" ? "Female" : "Male",
    bloodGroup: get("BLOOD_GROUP") || "B+",
    bedNo: get("BED_NO") || "BED-NICU-01",
    bedName: get("BED_NAME") || "NICU Incubator",
    wardName: get("WARD_NO") || "NICU Level 3",
    department: "Department of Neonatology & Inpatient Pediatrics",
    consultantName: get("CONSULTANT_NAME") || "Prof. Dr. A. K. M. Shamsuddin",
    admissionDate: get("ADMISSION_DATE") || "2026-11-01",
    dischargeDate,
    primaryDiagnosis: diagnosis || get("CHIEF_COMPLAINT") || "Routine Neonatal Care",
    secondaryDiagnosis: get("CASE_SUMMARY") || "",
    birthWeight: birthWeight ? `${birthWeight} kg` : "",
    dischargeWeight: disWeight ? `${disWeight} kg` : "",
    ofcAdm: get("OFC_ADM") || "",
    ofcDc: get("OFC_DC") || "",
    hospitalCourse:
      get("HP_TREATMENT") || "Standard neonatal care given with full clinical monitoring.",
    investigationSummary: get("INVESTIGATION") || "",
    conditionAtDischarge: "Stable / Improved",
    feedingAdvice:
      get("ADVICE") ||
      "Exclusive Breast Feeding (EBF) or Expressed Breast Milk (EBM) every 2 hours.",
    instructions:
      get("REFERRAL_NOTE") ||
      "Follow neonatal warm care and contact hospital if any emergency signs occur.",
    followUpDate: "2026-11-25",
    emergencyContact: get("PAT_MOBILE") || "+880 1711-000000",
    medications,
    advices: assignedAdvices,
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
  const admissionId = searchParams.get("admissionId");
  const action = searchParams.get("action");
  const ageDaysParam = searchParams.get("ageDays");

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
             TO_CHAR(r.dob, 'YYYY-MM-DD') AS "DOB",
             COALESCE(d.pat_agedescribe, a.pat_age, (COALESCE(r.age_yy,0) || 'Y ' || COALESCE(r.age_mm,0) || 'M ' || COALESCE(r.age_dd,0) || 'D')) AS "PAT_AGE",
             COALESCE(d.gender, a.gender, r.gender) AS "GENDER",
             COALESCE(d.blood_cgroup, r.blood_group, 'O+') AS "BLOOD_GROUP",
             COALESCE(d.birth_weight, r.birth_weight) AS "BIRTH_WEIGHT",
             d.dis_weight AS "DIS_WEIGHT",
             d.ofc_adm AS "OFC_ADM",
             d.ofc_dc AS "OFC_DC",
             a.bed_no AS "BED_NO",
             COALESCE(b.bed_name, a.ward_cabin) AS "BED_NAME",
             b.ward_no AS "WARD_NO",
             TO_CHAR(a.admission_dt, 'YYYY-MM-DD') AS "ADMISSION_DATE",
             TO_CHAR(COALESCE(d.discharge_date, CURRENT_DATE), 'YYYY-MM-DD') AS "DISCHARGE_DATE",
             COALESCE(d.primary_doctor, a.doc_name, a.primary_doctor) AS "CONSULTANT_NAME",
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
             r.contact_phone AS "CONTACT_PHONE"
           FROM ip_admission a
           LEFT JOIN op_registration r ON r.reg_no = a.reg_no
           LEFT JOIN ip_bed b ON b.bed_no = a.bed_no
           LEFT JOIN ip_nicupicudischarge d ON UPPER(d.admission_no) = UPPER(a.admission_no)
           WHERE UPPER(a.admission_no) = UPPER($1)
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

        const medRes = await executePostgresQuery<any>(
          `SELECT medicine_no, medicine_name, strength, uom, quantity, duration, instructions_en, instructions_bn, sl_no
           FROM ip_nicupicudismedicine
           WHERE UPPER(admission_no) = UPPER($1)
           ORDER BY sl_no, medicine_no`,
          [cleanAdmNo]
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
          [cleanAdmNo]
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
            d.PAT_AGEDESCRIBE, r.PAT_MOBILE, r.CONTACT_PHONE
          FROM ATI_REGI.IP_ADMISSION a
          LEFT JOIN ATI_REGI.OP_REGISTRATION r ON r.REG_NO = a.REG_NO
          LEFT JOIN ATI_REGI.IP_BED b ON b.BED_NO = a.BED_NO
          LEFT JOIN ATI_REGI.IP_NICUPICUDISCHARGE d ON d.ADMISSION_NO = a.ADMISSION_NO
          WHERE UPPER(a.ADMISSION_NO) = UPPER(:adm_no)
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

        let medications: MedicationItem[] = [];
        try {
          const medResult = await executeOracleQuery<any>(
            `SELECT MEDICINE_NO, MEDICINE_NAME, STRENGTH, UOM, QUANTITY, DURATION, INSTRUCTIONS_EN, INSTRUCTIONS_BN, SL_NO
             FROM ATI_REGI.IP_NICUPICUDISMEDICINE
             WHERE UPPER(ADMISSION_NO) = UPPER(:adm_no)
             ORDER BY SL_NO, MEDICINE_NO`,
            { adm_no: cleanAdmNo }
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
            { adm_no: cleanAdmNo }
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

  // 4. List recent admissions
  try {
    if (dbStatus.mode === "postgres") {
      const pgList = await executePostgresQuery<any>(
        `SELECT 
           a.admission_no AS "ADMISSION_NO",
           a.reg_no AS "REG_NO",
           COALESCE(a.full_name, r.full_name, ('Baby of Admission ' || a.admission_no)) AS "PATIENT_NAME",
           COALESCE(d.pat_agedescribe, a.pat_age) AS "PAT_AGE",
           TO_CHAR(r.dob, 'YYYY-MM-DD') AS "DOB",
           COALESCE(d.gender, a.gender) AS "GENDER",
           COALESCE(d.diagnosis, 'NICU Inpatient') AS "DIAGNOSIS",
           COALESCE(b.bed_name, a.bed_no) AS "BED_NAME",
           TO_CHAR(a.admission_dt, 'YYYY-MM-DD') AS "ADMISSION_DATE",
           TO_CHAR(d.discharge_date, 'YYYY-MM-DD') AS "DISCHARGE_DATE",
           COALESCE(d.primary_doctor, a.doc_name) AS "PRIMARY_DOCTOR"
         FROM ip_admission a
         LEFT JOIN op_registration r ON r.reg_no = a.reg_no
         LEFT JOIN ip_bed b ON b.bed_no = a.bed_no
         LEFT JOIN ip_nicupicudischarge d ON d.admission_no = a.admission_no
         ORDER BY a.admission_dt DESC NULLS LAST, a.admission_no DESC
         LIMIT 20`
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
      const listResult = await executeOracleQuery<any>(
        `SELECT 
           a.ADMISSION_NO, a.REG_NO,
           NVL(a.FULL_NAME, NVL(r.FULL_NAME, 'Baby of Admission ' || a.ADMISSION_NO)) AS PATIENT_NAME,
           NVL(d.PAT_AGEDESCRIBE, a.PAT_AGE) AS PAT_AGE,
           TO_CHAR(r.DOB, 'YYYY-MM-DD') AS DOB,
           NVL(d.GENDER, a.GENDER) AS GENDER,
           NVL(d.DIAGNOSIS, 'NICU Inpatient') AS DIAGNOSIS,
           NVL(b.BED_NAME, a.BED_NO) AS BED_NAME,
           TO_CHAR(a.ADMISSION_DT, 'YYYY-MM-DD') AS ADMISSION_DATE,
           TO_CHAR(d.DISCHARGE_DATE, 'YYYY-MM-DD') AS DISCHARGE_DATE,
           NVL(d.PRIMARY_DOCTOR, a.DOC_NAME) AS PRIMARY_DOCTOR
         FROM ATI_REGI.IP_ADMISSION a
         LEFT JOIN ATI_REGI.OP_REGISTRATION r ON r.REG_NO = a.REG_NO
         LEFT JOIN ATI_REGI.IP_BED b ON b.BED_NO = a.BED_NO
         LEFT JOIN ATI_REGI.IP_NICUPICUDISCHARGE d ON d.ADMISSION_NO = a.ADMISSION_NO
         ORDER BY a.ADMISSION_DT DESC NULLS LAST, a.ADMISSION_NO DESC
         FETCH FIRST 20 ROWS ONLY`
      );

      return NextResponse.json({
        success: true,
        source: "oracle",
        providerLabel: "Oracle 12c",
        rowCount: listResult.rows?.length || 0,
        data: listResult.rows || [],
      });
    }

    const offlineList = listOfflineDischarges();
    return NextResponse.json({
      success: true,
      source: "offline",
      providerLabel: dbStatus.providerLabel,
      rowCount: offlineList.length,
      data: offlineList,
    });
  } catch (error: any) {
    console.error("GET /api/discharge List Error:", error);
    const offlineList = listOfflineDischarges();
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
    const body: DischargeSummary = await request.json();

    if (!body.admissionId || !body.patientName) {
      return NextResponse.json(
        {
          success: false,
          error: "Admission ID and Patient Name are required fields.",
        },
        { status: 400 }
      );
    }

    const cleanAdmNo = body.admissionId.trim();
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

    const dbStatus = await resolveDatabaseHealth();

    // --- POSTGRES (Neon / Local Postgres) ---
    if (dbStatus.mode === "postgres") {
      const dcDate = body.dischargeDate || new Date().toISOString().slice(0, 10);
      const doctor = (body.consultantName || "Attending Consultant").slice(0, 150);
      const complaint = (body.primaryDiagnosis || "Routine NICU Discharge").slice(0, 2000);
      const treatment = (body.hospitalCourse || "Standard neonatal care given").slice(0, 2000);
      const gender = body.gender === "Female" ? "F" : "M";
      const summary = (body.secondaryDiagnosis || "").slice(0, 2000);
      const investigation = (body.investigationSummary || "").slice(0, 2000);
      const diagnosis = (body.primaryDiagnosis || "").slice(0, 2000);
      const ageDesc = (body.age || "Neonate").slice(0, 100);
      const advice = (body.feedingAdvice || body.instructions || "").slice(0, 2000);
      const bldCgroup = (body.bloodGroup || "O+").slice(0, 50);
      const referral = (body.instructions || "Follow-up at Outpatient Clinic").slice(0, 2000);

      await executePostgresQuery(
        `INSERT INTO ip_nicupicudischarge (
           admission_no, discharge_date, primary_doctor, chief_complaint,
           hp_treatment, birth_weight, dis_weight, gender, case_summary,
           investigation, diagnosis, treat_on_dis, pat_agedescribe,
           advice, blood_cgroup, referral_note, company_no, entered_by, entry_timestamp
         ) VALUES (
           $1, $2::date, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, '1', 'WEB_USER', NOW()
         )
         ON CONFLICT (admission_no) DO UPDATE SET
           discharge_date   = EXCLUDED.discharge_date,
           primary_doctor   = EXCLUDED.primary_doctor,
           chief_complaint  = EXCLUDED.chief_complaint,
           hp_treatment     = EXCLUDED.hp_treatment,
           birth_weight     = EXCLUDED.birth_weight,
           dis_weight       = EXCLUDED.dis_weight,
           gender           = EXCLUDED.gender,
           case_summary     = EXCLUDED.case_summary,
           investigation    = EXCLUDED.investigation,
           diagnosis        = EXCLUDED.diagnosis,
           treat_on_dis     = EXCLUDED.treat_on_dis,
           pat_agedescribe  = EXCLUDED.pat_agedescribe,
           advice           = EXCLUDED.advice,
           blood_cgroup     = EXCLUDED.blood_cgroup,
           referral_note    = EXCLUDED.referral_note,
           updated_by       = 'WEB_USER',
           update_timestamp = NOW()`,
        [
          cleanAdmNo,
          dcDate,
          doctor,
          complaint,
          treatment,
          birthWeightNum,
          disWeightNum,
          gender,
          summary,
          investigation,
          diagnosis,
          medicationsJson.slice(0, 2000),
          ageDesc,
          advice,
          bldCgroup,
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
    saveOfflineDischarge(body);
    return NextResponse.json({
      success: true,
      source: "offline",
      providerLabel: dbStatus.providerLabel,
      message: `Saved offline to local storage (${cleanAdmNo}) with ${
        body.medications?.length || 0
      } medications and ${body.advices?.filter((a) => a.selected).length || 0} advices!`,
      admissionId: cleanAdmNo,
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
