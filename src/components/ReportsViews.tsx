"use client";

import React, { useState } from "react";
import { Printer, ClipboardList, Search, FileText } from "lucide-react";
import { AdmittedPatientListItem } from "@/types/discharge";

interface AdmissionRegisterReportViewProps {
  admittedPatients: AdmittedPatientListItem[];
  onOpenDischargeReport: (admissionNo: string) => void;
}

export function AdmissionRegisterReportView({
  admittedPatients,
  onOpenDischargeReport,
}: AdmissionRegisterReportViewProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | "admitted" | "discharged">("all");
  const [query, setQuery] = useState("");

  const filtered = admittedPatients.filter((p) => {
    if (statusFilter === "admitted" && p.HAS_DISCHARGE) return false;
    if (statusFilter === "discharged" && !p.HAS_DISCHARGE) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return [p.ADMISSION_NO, p.REG_NO, p.PATIENT_NAME, p.BED_NO, p.PRIMARY_DOCTOR, p.DIAGNOSIS]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  const dischargedCount = filtered.filter((p) => p.HAS_DISCHARGE).length;
  const admittedOnlyCount = filtered.length - dischargedCount;

  return (
    <div className="space-y-4">
      {/* Report Controls (Hidden when printing) */}
      <div className="no-print rounded-2xl bg-gradient-to-r from-emerald-700 via-teal-700 to-slate-900 p-5 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/25">
            <ClipboardList className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest bg-white/20 px-2 py-0.5 rounded">
              REPORTS MODULE
            </span>
            <h1 className="text-lg font-extrabold tracking-tight mt-0.5">
              Inpatient Admission &amp; Discharge Register Report
            </h1>
            <p className="text-xs text-emerald-100">
              Official printable register of all NICU / PICU admissions and discharges
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="self-start md:self-center flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-emerald-950 hover:bg-emerald-50 font-black text-xs shadow-md"
        >
          <Printer className="w-4 h-4 text-emerald-700" />
          <span>Print / Save PDF</span>
        </button>
      </div>

      {/* Filters (No Print) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter register report..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs">
          {(["all", "admitted", "discharged"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1 rounded-lg font-bold capitalize transition-all ${
                statusFilter === tab
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Printable Official Register Document */}
      <div className="print-container bg-white rounded-2xl border-2 border-slate-300 border-t-8 border-t-emerald-700 shadow-lg p-6 md:p-10 text-slate-900">
        {/* Letterhead */}
        <div className="border-b-2 border-slate-800 pb-4 mb-5 flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-black text-blue-950">
              METROPOLITAN HOSPITAL &amp; RESEARCH CENTER
            </h2>
            <p className="text-xs font-extrabold text-emerald-800 uppercase tracking-wider">
              Department of Neonatology &amp; Inpatient Pediatrics — Admission &amp; Discharge Register
            </p>
          </div>
          <div className="text-right text-xs">
            <div className="font-bold text-slate-700">
              Generated: <span className="font-mono">{new Date().toISOString().slice(0, 10)}</span>
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              Total: <strong>{filtered.length}</strong> • Admitted: <strong>{admittedOnlyCount}</strong> • Discharged:{" "}
              <strong>{dischargedCount}</strong>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border border-slate-300 border-collapse">
            <thead className="bg-slate-100 border-b-2 border-slate-400 text-slate-900 font-black">
              <tr>
                <th className="py-2 px-2.5 border-r border-slate-300 w-10">SL</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Admission No</th>
                <th className="py-2 px-2.5 border-r border-slate-300">HN / Reg No</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Patient Name</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Bed</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Adm. Date</th>
                <th className="py-2 px-2.5 border-r border-slate-300">D/C Date</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Consultant</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Status</th>
                <th className="no-print py-2 px-2.5 text-right">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((pat, i) => (
                <tr key={pat.ADMISSION_NO} className={i % 2 === 0 ? "bg-white" : "bg-slate-50/60"}>
                  <td className="py-2 px-2.5 border-r border-slate-200 font-mono font-bold text-center">
                    {i + 1}
                  </td>
                  <td className="py-2 px-2.5 border-r border-slate-200 font-mono font-bold text-blue-950">
                    {pat.ADMISSION_NO}
                  </td>
                  <td className="py-2 px-2.5 border-r border-slate-200 font-mono">
                    {pat.REG_NO || "—"}
                  </td>
                  <td className="py-2 px-2.5 border-r border-slate-200 font-bold">
                    {pat.PATIENT_NAME}
                  </td>
                  <td className="py-2 px-2.5 border-r border-slate-200 font-mono">
                    {pat.BED_NO || "—"}
                  </td>
                  <td className="py-2 px-2.5 border-r border-slate-200 font-mono">
                    {pat.ADMISSION_DATE || "—"}
                  </td>
                  <td className="py-2 px-2.5 border-r border-slate-200 font-mono">
                    {pat.DISCHARGE_DATE || "—"}
                  </td>
                  <td className="py-2 px-2.5 border-r border-slate-200">
                    {pat.PRIMARY_DOCTOR || "—"}
                  </td>
                  <td className="py-2 px-2.5 border-r border-slate-200 font-bold">
                    {pat.HAS_DISCHARGE ? "Discharged" : "Admitted"}
                  </td>
                  <td className="no-print py-2 px-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenDischargeReport(pat.ADMISSION_NO)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 font-bold text-[11px]"
                    >
                      <FileText className="w-3 h-3" />
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
