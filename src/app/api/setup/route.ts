import { NextRequest, NextResponse } from "next/server";
import { executePostgresQuery } from "@/lib/postgres";
import { resolveDatabaseHealth } from "@/lib/db";
import { MEDICINE_MASTER_CATALOG } from "@/lib/medicine-catalog";
import { NICU_ADVICE_CATALOG } from "@/lib/nicu-advice-criteria";

const FALLBACK_BEDS = [
  { bed_no: "INC-1", ward_no: "NICU", bed_name: "NICU Incubator #1 (INC-1)" },
  { bed_no: "BED-NICU-01", ward_no: "NICU-L3", bed_name: "NICU Incubator #01" },
  { bed_no: "BED-NICU-02", ward_no: "NICU-L3", bed_name: "NICU Incubator #02" },
  { bed_no: "BED-NICU-03", ward_no: "NICU-L3", bed_name: "NICU Incubator #03 (Level 3)" },
  { bed_no: "BED-NICU-04", ward_no: "NICU-L2", bed_name: "NICU Cot #04 (Step-down)" },
  { bed_no: "BED-PICU-01", ward_no: "PICU-L1", bed_name: "PICU Pediatric Bed #01" },
];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const entity = (searchParams.get("entity") || "summary").toLowerCase();

  try {
    const dbStatus = await resolveDatabaseHealth();

    if (entity === "beds") {
      if (dbStatus.mode === "postgres") {
        const res = await executePostgresQuery(
          `SELECT bed_no, ward_no, bed_name FROM ip_bed ORDER BY ward_no NULLS LAST, bed_no ASC`
        );
        return NextResponse.json({ success: true, source: "postgres", data: res.rows || [] });
      }
      return NextResponse.json({ success: true, source: "fallback", data: FALLBACK_BEDS });
    }

    if (entity === "medicines") {
      if (dbStatus.mode === "postgres") {
        const res = await executePostgresQuery(
          `SELECT medicine_no, medicine_name, default_strength, default_uom,
                  default_qty, default_duration, default_inst_bn, default_inst_en
           FROM ip_medicine_master
           ORDER BY medicine_name ASC`
        );
        return NextResponse.json({ success: true, source: "postgres", data: res.rows || [] });
      }
      return NextResponse.json({
        success: true,
        source: "fallback",
        data: MEDICINE_MASTER_CATALOG.map((m) => ({
          medicine_no: m.medicineNo,
          medicine_name: m.medicineName,
          default_strength: m.strength || "",
          default_uom: m.uom || "tab",
          default_qty: m.quantity || 1,
          default_duration: m.duration || "",
          default_inst_bn: m.instructionsBn || "",
          default_inst_en: m.instructionsEn || "",
        })),
      });
    }

    if (entity === "advices") {
      if (dbStatus.mode === "postgres") {
        const res = await executePostgresQuery(
          `SELECT advice_id, advice_type, advice_english, advice_bangla
           FROM ip_nicuadvice
           ORDER BY advice_id ASC`
        );
        if (res.rows && res.rows.length > 0) {
          return NextResponse.json({ success: true, source: "postgres", data: res.rows });
        }
      }
      return NextResponse.json({
        success: true,
        source: "fallback",
        data: NICU_ADVICE_CATALOG.map((a) => ({
          advice_id: a.adviceId,
          advice_type: a.adviceType,
          advice_english: a.adviceEnglish,
          advice_bangla: a.adviceBanglaUnicode,
        })),
      });
    }

    if (entity === "users") {
      if (dbStatus.mode === "postgres") {
        const res = await executePostgresQuery(
          `SELECT user_id, user_name, full_name, role, email, phone,
                  TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS created_at
           FROM users
           ORDER BY user_id ASC`
        );
        return NextResponse.json({ success: true, source: "postgres", data: res.rows || [] });
      }
      return NextResponse.json({
        success: true,
        source: "fallback",
        data: [
          {
            user_id: 1,
            user_name: "admin",
            full_name: "System Administrator",
            role: "Administrator",
            email: "shammiakter2885@gmail.com",
            phone: "+8801712342885",
            created_at: "2026-01-01 00:00",
          },
        ],
      });
    }

    // Summary counts for sidebar badges / KPI cards
    if (dbStatus.mode === "postgres") {
      const [bedsC, medsC, advC, usersC, admC, dcC] = await Promise.all([
        executePostgresQuery(`SELECT COUNT(*)::int AS c FROM ip_bed`),
        executePostgresQuery(`SELECT COUNT(*)::int AS c FROM ip_medicine_master`),
        executePostgresQuery(`SELECT COUNT(*)::int AS c FROM ip_nicuadvice`),
        executePostgresQuery(`SELECT COUNT(*)::int AS c FROM users`),
        executePostgresQuery(`SELECT COUNT(*)::int AS c FROM ip_admission`),
        executePostgresQuery(`SELECT COUNT(*)::int AS c FROM ip_nicupicudischarge`),
      ]);
      return NextResponse.json({
        success: true,
        source: "postgres",
        data: {
          beds: bedsC.rows?.[0]?.c || 0,
          medicines: medsC.rows?.[0]?.c || 0,
          advices: advC.rows?.[0]?.c || NICU_ADVICE_CATALOG.length,
          users: usersC.rows?.[0]?.c || 0,
          admissions: admC.rows?.[0]?.c || 0,
          discharges: dcC.rows?.[0]?.c || 0,
        },
      });
    }

    return NextResponse.json({
      success: true,
      source: "fallback",
      data: {
        beds: FALLBACK_BEDS.length,
        medicines: MEDICINE_MASTER_CATALOG.length,
        advices: NICU_ADVICE_CATALOG.length,
        users: 1,
        admissions: 3,
        discharges: 3,
      },
    });
  } catch (error: any) {
    console.error("GET /api/setup error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load setup records." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const entity = String(body.entity || "").toLowerCase();
    const dbStatus = await resolveDatabaseHealth();

    if (dbStatus.mode !== "postgres") {
      return NextResponse.json(
        {
          success: false,
          error: "Setup persistence requires an active PostgreSQL/Neon connection.",
        },
        { status: 400 }
      );
    }

    if (entity === "beds") {
      const bedNo = String(body.bed_no || "").trim().toUpperCase().slice(0, 30);
      const wardNo = String(body.ward_no || "NICU").trim().slice(0, 30);
      const bedName = String(body.bed_name || "").trim().slice(0, 150);
      if (!bedNo || !bedName) {
        return NextResponse.json(
          { success: false, error: "Bed No and Bed Name are required." },
          { status: 400 }
        );
      }
      await executePostgresQuery(
        `INSERT INTO ip_bed (bed_no, ward_no, bed_name, company_no)
         VALUES ($1, $2, $3, '1')
         ON CONFLICT (bed_no) DO UPDATE SET
           ward_no = EXCLUDED.ward_no,
           bed_name = EXCLUDED.bed_name`,
        [bedNo, wardNo, bedName]
      );
      return NextResponse.json({ success: true, message: `Bed ${bedNo} saved successfully.` });
    }

    if (entity === "medicines") {
      let medNo = String(body.medicine_no || "").trim().toUpperCase().slice(0, 30);
      const medName = String(body.medicine_name || "").trim().slice(0, 200);
      if (!medName) {
        return NextResponse.json(
          { success: false, error: "Medicine Name is required." },
          { status: 400 }
        );
      }
      if (!medNo) {
        const pk = await executePostgresQuery<{ pk: string }>(
          `SELECT prc_build_pk(NULL, 'seq_ip_medicine_master', 'I', '1', 'Y') AS pk`
        );
        medNo = (pk.rows?.[0]?.pk || `I${Date.now().toString().slice(-10)}`).slice(0, 30);
      }
      await executePostgresQuery(
        `INSERT INTO ip_medicine_master (
           medicine_no, medicine_name, default_strength, default_uom,
           default_qty, default_duration, default_inst_bn, default_inst_en, company_no
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, '1')
         ON CONFLICT (medicine_no) DO UPDATE SET
           medicine_name    = EXCLUDED.medicine_name,
           default_strength = EXCLUDED.default_strength,
           default_uom      = EXCLUDED.default_uom,
           default_qty      = EXCLUDED.default_qty,
           default_duration = EXCLUDED.default_duration,
           default_inst_bn  = EXCLUDED.default_inst_bn,
           default_inst_en  = EXCLUDED.default_inst_en`,
        [
          medNo,
          medName,
          String(body.default_strength || "").trim().slice(0, 50) || null,
          String(body.default_uom || "tab").trim().slice(0, 30),
          Number(body.default_qty) || 1,
          String(body.default_duration || "").trim().slice(0, 100) || null,
          String(body.default_inst_bn || "").trim() || null,
          String(body.default_inst_en || "").trim() || null,
        ]
      );
      return NextResponse.json({
        success: true,
        message: `Medicine ${medName} (${medNo}) saved to Medicine List catalog.`,
        medicineNo: medNo,
      });
    }

    if (entity === "advices") {
      const adviceId = String(body.advice_id || "").trim().toUpperCase().slice(0, 20);
      const adviceType = String(body.advice_type || "G").trim().toUpperCase().slice(0, 5);
      const adviceEnglish = String(body.advice_english || "").trim();
      const adviceBangla = String(body.advice_bangla || "").trim();
      if (!adviceId || !adviceEnglish) {
        return NextResponse.json(
          { success: false, error: "Advice ID and English Advice text are required." },
          { status: 400 }
        );
      }
      await executePostgresQuery(
        `INSERT INTO ip_nicuadvice (advice_id, advice_type, advice_english, advice_bangla)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (advice_id) DO UPDATE SET
           advice_type    = EXCLUDED.advice_type,
           advice_english = EXCLUDED.advice_english,
           advice_bangla  = EXCLUDED.advice_bangla`,
        [adviceId, adviceType, adviceEnglish, adviceBangla]
      );
      return NextResponse.json({ success: true, message: `Advice ${adviceId} saved successfully.` });
    }

    if (entity === "users") {
      const userName = String(body.user_name || "").trim().toLowerCase().slice(0, 100);
      const password = String(body.password || "").trim().slice(0, 255);
      const fullName = String(body.full_name || "").trim().slice(0, 150);
      const role = String(body.role || "Clinician").trim().slice(0, 50);
      const email = String(body.email || "").trim().slice(0, 150);
      const phone = String(body.phone || "").trim().slice(0, 50);

      if (!userName || !password) {
        return NextResponse.json(
          { success: false, error: "Username and Password are required." },
          { status: 400 }
        );
      }
      await executePostgresQuery(
        `INSERT INTO users (user_name, password, full_name, role, email, phone)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_name) DO UPDATE SET
           password  = EXCLUDED.password,
           full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), users.full_name),
           role      = EXCLUDED.role,
           email     = COALESCE(NULLIF(EXCLUDED.email, ''), users.email),
           phone     = COALESCE(NULLIF(EXCLUDED.phone, ''), users.phone)`,
        [userName, password, fullName || userName, role, email || null, phone || null]
      );
      return NextResponse.json({ success: true, message: `User "${userName}" saved successfully.` });
    }

    return NextResponse.json({ success: false, error: "Unsupported setup entity." }, { status: 400 });
  } catch (error: any) {
    console.error("POST /api/setup error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to save setup record." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const entity = (searchParams.get("entity") || "").toLowerCase();
    const id = (searchParams.get("id") || "").trim();
    if (!entity || !id) {
      return NextResponse.json({ success: false, error: "Entity and ID are required." }, { status: 400 });
    }

    const dbStatus = await resolveDatabaseHealth();
    if (dbStatus.mode !== "postgres") {
      return NextResponse.json({ success: false, error: "PostgreSQL/Neon required." }, { status: 400 });
    }

    if (entity === "beds") {
      await executePostgresQuery(`DELETE FROM ip_bed WHERE bed_no = $1`, [id]);
    } else if (entity === "medicines") {
      await executePostgresQuery(`DELETE FROM ip_medicine_master WHERE medicine_no = $1`, [id]);
    } else if (entity === "advices") {
      await executePostgresQuery(`DELETE FROM ip_nicuadvice WHERE advice_id = $1`, [id]);
    } else if (entity === "users") {
      if (id.toLowerCase() === "admin") {
        return NextResponse.json(
          { success: false, error: "Default admin user cannot be deleted." },
          { status: 400 }
        );
      }
      await executePostgresQuery(`DELETE FROM users WHERE user_name = $1`, [id]);
    } else {
      return NextResponse.json({ success: false, error: "Unsupported entity." }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: `Deleted ${id} successfully.` });
  } catch (error: any) {
    console.error("DELETE /api/setup error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Delete failed." },
      { status: 500 }
    );
  }
}
