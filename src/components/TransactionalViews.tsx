"use client";

import React, { useState, useEffect } from "react";
import {
  UserPlus,
  Users,
  Search,
  FileText,
  Printer,
  CheckCircle2,
  AlertTriangle,
  BedDouble,
  Activity,
  Sparkles,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { AdmittedPatientListItem } from "@/types/discharge";

interface AdmissionRegistrationViewProps {
  admittedPatients: AdmittedPatientListItem[];
  onPatientAdmitted: (admissionNo: string) => void;
  onOpenDischarge: (admissionNo: string) => void;
  onRefresh: () => void;
}

export function AdmissionRegistrationView({
  admittedPatients,
  onPatientAdmitted,
  onOpenDischarge,
  onRefresh,
}: AdmissionRegistrationViewProps) {
  const [beds, setBeds] = useState<{ bed_no: string; ward_no: string; bed_name: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [form, setForm] = useState({
    admissionId: "",
    regNo: "",
    patientName: "",
    motherName: "",
    fatherName: "",
    nationalId: "",
    address: "",
    motherGender: "Female",
    motherBloodGroup: "O+",
    dob: "",
    age: "",
    gender: "Male" as "Male" | "Female" | "Other",
    bloodGroup: "O+",
    birthWeight: "",
    bedNo: "INC-1",
    wardName: "NICU",
    admissionDate: new Date().toISOString().slice(0, 10),
    deliveryDate: new Date().toISOString().slice(0, 10),
    deliveryHour: "",
    admittingDoctor: "Dr. Farhana Yasmin",
    consultantName: "Prof. Dr. A. K. M. Shamsuddin",
    emergencyContact: "",
  });

  useEffect(() => {
    fetch("/api/setup?entity=beds")
      .then((r) => r.json())
      .then((j) => {
        if (j.success && Array.isArray(j.data)) setBeds(j.data);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientName.trim()) {
      setNotice({ type: "error", text: "Patient Name is required." });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const selectedBed = beds.find((b) => b.bed_no === form.bedNo);
      const res = await fetch("/api/discharge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "admit",
          ...form,
          bedName: selectedBed?.bed_name || form.bedNo,
          wardName: selectedBed?.ward_no || form.wardName,
          department: "Department of Neonatology & Inpatient Pediatrics",
          dischargeDate: new Date().toISOString().slice(0, 10),
          primaryDiagnosis: "",
          hospitalCourse: "",
          conditionAtDischarge: "Stable / Improved",
          instructions: "",
          medications: [],
        }),
      });
      const json = await res.json();
      if (json.success) {
        setNotice({
          type: "success",
          text: `${json.message} (Admission No: ${json.admissionId} • HN: ${json.regNo})`,
        });
        setForm((p) => ({
          ...p,
          admissionId: "",
          regNo: "",
          patientName: "",
          motherName: "",
          fatherName: "",
          nationalId: "",
          address: "",
          dob: "",
          age: "",
          birthWeight: "",
          deliveryHour: "",
          emergencyContact: "",
        }));
        onRefresh();
        if (json.admissionId) {
          onPatientAdmitted(json.admissionId);
        }
      } else {
        setNotice({ type: "error", text: json.error || "Failed to admit patient." });
      }
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Network error." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 p-5 text-white shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/25">
            <UserPlus className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest bg-white/20 px-2 py-0.5 rounded">
              TRANSACTIONAL MODULE
            </span>
            <h1 className="text-lg font-extrabold tracking-tight mt-0.5">
              Patient Registration &amp; Inpatient Admission
            </h1>
            <p className="text-xs text-emerald-100">
              Auto-generates Admission No (A...) &amp; HN / Reg No (R...) via PostgreSQL{" "}
              <code className="font-mono bg-black/20 px-1 rounded">prc_build_pk</code>
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 ${
            notice.type === "success"
              ? "bg-emerald-50 text-emerald-900 border-emerald-200"
              : "bg-rose-50 text-rose-900 border-rose-200"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Full Registration & Admission Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5 text-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="flex items-center justify-between font-bold text-slate-700 mb-1">
              <span>Admission No</span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                Auto (prc_build_pk)
              </span>
            </label>
            <input
              type="text"
              placeholder="Leave blank to auto-generate (A...)"
              value={form.admissionId}
              onChange={(e) => setForm((p) => ({ ...p, admissionId: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50/40 font-mono font-bold focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="flex items-center justify-between font-bold text-slate-700 mb-1">
              <span>HN / Registration No</span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                Auto (prc_build_pk)
              </span>
            </label>
            <input
              type="text"
              placeholder="Leave blank to auto-generate (R...)"
              value={form.regNo}
              onChange={(e) => setForm((p) => ({ ...p, regNo: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50/40 font-mono focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">
              Patient / Baby Full Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Baby of Runa Akter"
              value={form.patientName}
              onChange={(e) => setForm((p) => ({ ...p, patientName: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Mother&apos;s Name</label>
            <input
              type="text"
              placeholder="Mother's Name"
              value={form.motherName}
              onChange={(e) => setForm((p) => ({ ...p, motherName: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Father&apos;s Name</label>
            <input
              type="text"
              placeholder="Father's Name"
              value={form.fatherName}
              onChange={(e) => setForm((p) => ({ ...p, fatherName: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">National ID</label>
            <input
              type="text"
              placeholder="NID Number"
              value={form.nationalId}
              onChange={(e) => setForm((p) => ({ ...p, nationalId: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Guardian Mobile</label>
            <input
              type="text"
              placeholder="+88017..."
              value={form.emergencyContact}
              onChange={(e) => setForm((p) => ({ ...p, emergencyContact: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">Address</label>
            <input
              type="text"
              placeholder="Patient / Guardian Address"
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Mother Gender / Blood</label>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={form.motherGender}
                onChange={(e) => setForm((p) => ({ ...p, motherGender: e.target.value }))}
                className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
              <select
                value={form.motherBloodGroup}
                onChange={(e) => setForm((p) => ({ ...p, motherBloodGroup: e.target.value }))}
                className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Bed / Incubator (IP_BED)</label>
            <select
              value={form.bedNo}
              onChange={(e) => setForm((p) => ({ ...p, bedNo: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-semibold"
            >
              {beds.length > 0 ? (
                beds.map((b) => (
                  <option key={b.bed_no} value={b.bed_no}>
                    {b.bed_no} — {b.bed_name}
                  </option>
                ))
              ) : (
                <option value="INC-1">INC-1</option>
              )}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Date of Birth</label>
            <input
              type="date"
              value={form.dob}
              onChange={(e) => setForm((p) => ({ ...p, dob: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Age Description</label>
            <input
              type="text"
              placeholder="e.g. 0 Y 0 M 5 D"
              value={form.age}
              onChange={(e) => setForm((p) => ({ ...p, age: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Child Gender / Blood</label>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={form.gender}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    gender: e.target.value as "Male" | "Female" | "Other",
                  }))
                }
                className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
              <select
                value={form.bloodGroup}
                onChange={(e) => setForm((p) => ({ ...p, bloodGroup: e.target.value }))}
                className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Birth Wt. (Kg)</label>
            <input
              type="text"
              placeholder="e.g. 2.45"
              value={form.birthWeight}
              onChange={(e) => setForm((p) => ({ ...p, birthWeight: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Admission Date</label>
            <input
              type="date"
              value={form.admissionDate}
              onChange={(e) => setForm((p) => ({ ...p, admissionDate: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Delivery Date / Hour</label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="date"
                value={form.deliveryDate}
                onChange={(e) => setForm((p) => ({ ...p, deliveryDate: e.target.value }))}
                className="px-2 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="text"
                placeholder="08:30 AM"
                value={form.deliveryHour}
                onChange={(e) => setForm((p) => ({ ...p, deliveryHour: e.target.value }))}
                className="px-2 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Admitting Doctor</label>
            <input
              type="text"
              value={form.admittingDoctor}
              onChange={(e) => setForm((p) => ({ ...p, admittingDoctor: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Consultant By</label>
            <input
              type="text"
              value={form.consultantName}
              onChange={(e) => setForm((p) => ({ ...p, consultantName: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
            />
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold shadow-md disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            <span>{saving ? "Admitting Patient..." : "Register & Admit Patient"}</span>
          </button>
        </div>
      </form>

      {/* Recent Admissions Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            Recent Admitted Patients ({admittedPatients.length})
          </h3>
          <button
            type="button"
            onClick={onRefresh}
            className="text-xs font-bold text-sky-700 hover:text-sky-900 flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
              <tr>
                <th className="py-2.5 px-4">Admission No</th>
                <th className="py-2.5 px-4">HN / Reg No</th>
                <th className="py-2.5 px-4">Patient</th>
                <th className="py-2.5 px-4">Bed</th>
                <th className="py-2.5 px-4">Admitted</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {admittedPatients.slice(0, 10).map((pat) => (
                <tr key={pat.ADMISSION_NO} className="hover:bg-sky-50/40">
                  <td className="py-2.5 px-4 font-mono font-bold text-sky-900">{pat.ADMISSION_NO}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-600">{pat.REG_NO || "—"}</td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{pat.PATIENT_NAME}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-700">{pat.BED_NO || "—"}</td>
                  <td className="py-2.5 px-4 text-slate-700">{pat.ADMISSION_DATE || "—"}</td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        pat.HAS_DISCHARGE
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {pat.HAS_DISCHARGE ? "Discharged" : "Admitted"}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenDischarge(pat.ADMISSION_NO)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-bold text-[11px]"
                    >
                      <span>Discharge</span>
                      <ArrowRight className="w-3 h-3" />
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

interface AdmittedRegistryViewProps {
  admittedPatients: AdmittedPatientListItem[];
  bedCount: number;
  onOpenDischarge: (admissionNo: string) => void;
  onOpenReport: (admissionNo: string) => void;
  onNewAdmission: () => void;
  onRefresh: () => void;
}

export function AdmittedRegistryView({
  admittedPatients,
  bedCount,
  onOpenDischarge,
  onOpenReport,
  onNewAdmission,
  onRefresh,
}: AdmittedRegistryViewProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "admitted" | "discharged">("all");

  const totalAdmitted = admittedPatients.length;
  const dischargedCount = admittedPatients.filter((p) => p.HAS_DISCHARGE).length;
  const activeInpatientCount = totalAdmitted - dischargedCount;

  const filtered = admittedPatients.filter((p) => {
    if (statusFilter === "admitted" && p.HAS_DISCHARGE) return false;
    if (statusFilter === "discharged" && !p.HAS_DISCHARGE) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return [
      p.ADMISSION_NO,
      p.REG_NO,
      p.PATIENT_NAME,
      p.MOTHER_NAME,
      p.FATHER_NAME,
      p.BED_NO,
      p.PRIMARY_DOCTOR,
      p.PAT_MOBILE,
    ]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-800 p-5 text-white shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/25">
            <Users className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest bg-white/20 px-2 py-0.5 rounded">
              TRANSACTIONAL MODULE
            </span>
            <h1 className="text-lg font-extrabold tracking-tight mt-0.5">
              Admitted Patient Registry &amp; Live Census
            </h1>
            <p className="text-xs text-sky-100">
              Browse all registered inpatients, open any record in NICU Discharge Summary, or view reports
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onNewAdmission}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold text-xs shadow-sm"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>New Admission</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Total Admissions</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">{totalAdmitted}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">IP_ADMISSION Records</div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-xs bg-gradient-to-br from-amber-50/50 to-white">
          <div className="flex items-center justify-between text-xs font-bold text-amber-800">
            <span>Currently Admitted</span>
            <Activity className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-amber-900 mt-1">{activeInpatientCount}</div>
          <div className="text-[11px] text-amber-700 mt-0.5">Ready for Discharge</div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-xs bg-gradient-to-br from-emerald-50/50 to-white">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
            <span>Discharged</span>
            <Sparkles className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-900 mt-1">{dischargedCount}</div>
          <div className="text-[11px] text-emerald-700 mt-0.5">Summary Completed</div>
        </div>

        <div className="bg-white rounded-2xl border border-indigo-200 p-4 shadow-xs bg-gradient-to-br from-indigo-50/50 to-white">
          <div className="flex items-center justify-between text-xs font-bold text-indigo-800">
            <span>Configured Beds</span>
            <BedDouble className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-indigo-900 mt-1">{bedCount}</div>
          <div className="text-[11px] text-indigo-700 mt-0.5">NICU / PICU Incubators</div>
        </div>
      </div>

      {/* Filter & Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by Admission No, HN, Patient, Mother/Father, Bed, Doctor..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500"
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

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
              <tr>
                <th className="py-2.5 px-4">Admission No</th>
                <th className="py-2.5 px-4">HN / Reg No</th>
                <th className="py-2.5 px-4">Patient &amp; Parents</th>
                <th className="py-2.5 px-4">Bed</th>
                <th className="py-2.5 px-4">Dates</th>
                <th className="py-2.5 px-4">Consultant</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((pat) => (
                <tr key={pat.ADMISSION_NO} className="hover:bg-sky-50/40 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-sky-900">{pat.ADMISSION_NO}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{pat.REG_NO || "—"}</td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{pat.PATIENT_NAME}</div>
                    <div className="text-[11px] text-slate-500">
                      {[pat.MOTHER_NAME && `M: ${pat.MOTHER_NAME}`, pat.FATHER_NAME && `F: ${pat.FATHER_NAME}`]
                        .filter(Boolean)
                        .join(" • ") || "—"}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-700">{pat.BED_NO || "—"}</td>
                  <td className="py-3 px-4 text-[11px] text-slate-700">
                    <div>Adm: {pat.ADMISSION_DATE || "—"}</div>
                    {pat.DISCHARGE_DATE && (
                      <div className="text-emerald-700 font-semibold">D/C: {pat.DISCHARGE_DATE}</div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-700">{pat.PRIMARY_DOCTOR || "—"}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        pat.HAS_DISCHARGE
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {pat.HAS_DISCHARGE ? "Discharged" : "Admitted"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenDischarge(pat.ADMISSION_NO)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px]"
                      >
                        <FileText className="w-3 h-3" />
                        <span>Form</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReport(pat.ADMISSION_NO)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-[11px]"
                      >
                        <Printer className="w-3 h-3" />
                        <span>Report</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No patients match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
