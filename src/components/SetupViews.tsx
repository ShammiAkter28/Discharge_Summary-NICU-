"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  BedDouble,
  Pill,
  BookOpen,
  ShieldCheck,
  Plus,
  Save,
  Trash2,
  Edit3,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

type SetupEntity = "beds" | "medicines" | "advices" | "users";

interface SetupPanelProps {
  entity: SetupEntity;
  onDataChanged: () => void;
}

export function SetupPanel({ entity, onDataChanged }: SetupPanelProps) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("");
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Forms for each setup entity
  const [bedForm, setBedForm] = useState({ bed_no: "", ward_no: "NICU", bed_name: "" });
  const [medForm, setMedForm] = useState({
    medicine_no: "",
    medicine_name: "",
    default_strength: "",
    default_uom: "tab",
    default_qty: 1,
    default_duration: "7 day's",
    default_inst_bn: "",
    default_inst_en: "",
  });
  const [advForm, setAdvForm] = useState({
    advice_id: "",
    advice_type: "G",
    advice_english: "",
    advice_bangla: "",
  });
  const [userForm, setUserForm] = useState({
    user_name: "",
    password: "",
    full_name: "",
    role: "Clinician",
    email: "",
    phone: "",
  });

  const loadRows = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/setup?entity=${entity}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setRows(json.data);
      } else {
        setNotice({ type: "error", text: json.error || "Failed to load setup records." });
      }
    } catch (e: any) {
      setNotice({ type: "error", text: e.message || "Network error." });
    } finally {
      setLoading(false);
    }
  }, [entity]);

  useEffect(() => {
    setFilter("");
    loadRows();
  }, [loadRows]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const payload =
        entity === "beds"
          ? { entity, ...bedForm }
          : entity === "medicines"
          ? { entity, ...medForm }
          : entity === "advices"
          ? { entity, ...advForm }
          : { entity, ...userForm };

      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        setNotice({ type: "success", text: json.message || "Saved successfully!" });
        if (entity === "beds") setBedForm({ bed_no: "", ward_no: "NICU", bed_name: "" });
        if (entity === "medicines") {
          setMedForm({
            medicine_no: "",
            medicine_name: "",
            default_strength: "",
            default_uom: "tab",
            default_qty: 1,
            default_duration: "7 day's",
            default_inst_bn: "",
            default_inst_en: "",
          });
        }
        if (entity === "advices") {
          setAdvForm({ advice_id: "", advice_type: "G", advice_english: "", advice_bangla: "" });
        }
        if (entity === "users") {
          setUserForm({
            user_name: "",
            password: "",
            full_name: "",
            role: "Clinician",
            email: "",
            phone: "",
          });
        }
        await loadRows();
        onDataChanged();
      } else {
        setNotice({ type: "error", text: json.error || "Failed to save record." });
      }
    } catch (e: any) {
      setNotice({ type: "error", text: e.message || "Error saving record." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(`Delete "${id}"?`)) return;
    try {
      const res = await fetch(
        `/api/setup?entity=${entity}&id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (json.success) {
        setNotice({ type: "success", text: json.message || "Deleted." });
        await loadRows();
        onDataChanged();
      } else {
        setNotice({ type: "error", text: json.error || "Delete failed." });
      }
    } catch (e: any) {
      setNotice({ type: "error", text: e.message || "Delete error." });
    }
  };

  const filteredRows = rows.filter((r) => {
    if (!filter.trim()) return true;
    const q = filter.trim().toLowerCase();
    return Object.values(r).some((v) => String(v || "").toLowerCase().includes(q));
  });

  const meta = {
    beds: {
      title: "Bed & Incubator Setup",
      subtitle: "Configure NICU / PICU incubators, cots, and inpatient ward beds (IP_BED)",
      gradient: "from-amber-600 via-orange-600 to-rose-600",
      icon: <BedDouble className="w-5 h-5 text-white" />,
    },
    medicines: {
      title: "Medicine Master Setup",
      subtitle: "Manage hospital discharge medicine catalog powering Step2 Medicine List (LOV)",
      gradient: "from-sky-600 via-cyan-600 to-indigo-600",
      icon: <Pill className="w-5 h-5 text-white" />,
    },
    advices: {
      title: "Advice Master Setup",
      subtitle: "Configure bilingual English & Bangla neonatal discharge advices (IP_NICUADVICE)",
      gradient: "from-indigo-600 via-violet-600 to-purple-700",
      icon: <BookOpen className="w-5 h-5 text-white" />,
    },
    users: {
      title: "User & Security Setup",
      subtitle: "Manage authorized physicians, registrars, and EMR administrator accounts (USERS)",
      gradient: "from-slate-800 via-slate-900 to-indigo-950",
      icon: <ShieldCheck className="w-5 h-5 text-white" />,
    },
  }[entity];

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div
        className={`rounded-2xl bg-gradient-to-r ${meta.gradient} p-5 text-white shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
      >
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/25">
            {meta.icon}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest bg-white/20 px-2 py-0.5 rounded">
                SETUP MODULE
              </span>
              <span className="text-[11px] font-mono bg-black/20 px-2 py-0.5 rounded">
                {rows.length} Records
              </span>
            </div>
            <h1 className="text-lg font-extrabold tracking-tight mt-0.5">{meta.title}</h1>
            <p className="text-xs text-white/85">{meta.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadRows}
          disabled={loading}
          className="self-start sm:self-center flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold transition-all"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Notice */}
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

      {/* Create / Update Form Card */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-sm">
            <Plus className="w-4 h-4 text-sky-600" />
            <span>Add / Update Record</span>
          </h2>
          <span className="text-[11px] text-slate-500">
            Click <strong>Edit</strong> on any row below to modify existing entries
          </span>
        </div>

        {entity === "beds" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Bed / Incubator No *</label>
              <input
                type="text"
                required
                placeholder="e.g. INC-2 or BED-NICU-05"
                value={bedForm.bed_no}
                onChange={(e) => setBedForm((p) => ({ ...p, bed_no: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Ward / Unit</label>
              <input
                type="text"
                placeholder="e.g. NICU-L3 / PICU"
                value={bedForm.ward_no}
                onChange={(e) => setBedForm((p) => ({ ...p, ward_no: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Bed Display Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. NICU Incubator #05 (Level 3)"
                value={bedForm.bed_name}
                onChange={(e) => setBedForm((p) => ({ ...p, bed_name: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>
        )}

        {entity === "medicines" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Medicine No <span className="text-emerald-700 font-normal">(Auto if empty)</span>
              </label>
              <input
                type="text"
                placeholder="Auto via prc_build_pk (I...)"
                value={medForm.medicine_no}
                onChange={(e) => setMedForm((p) => ({ ...p, medicine_no: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Medicine Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. SIZONIL 1 MG TAB"
                value={medForm.medicine_name}
                onChange={(e) => setMedForm((p) => ({ ...p, medicine_name: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Default Strength</label>
              <input
                type="text"
                placeholder="e.g. 20 mg"
                value={medForm.default_strength}
                onChange={(e) => setMedForm((p) => ({ ...p, default_strength: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">UOM / Qty</label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  placeholder="tab/ml"
                  value={medForm.default_uom}
                  onChange={(e) => setMedForm((p) => ({ ...p, default_uom: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300"
                />
                <input
                  type="number"
                  min={1}
                  value={medForm.default_qty}
                  onChange={(e) =>
                    setMedForm((p) => ({ ...p, default_qty: Number(e.target.value) || 1 }))
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono text-center"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Default Duration</label>
              <input
                type="text"
                placeholder="e.g. 7 day's"
                value={medForm.default_duration}
                onChange={(e) => setMedForm((p) => ({ ...p, default_duration: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Instructions (Bangla)</label>
              <input
                type="text"
                placeholder="খাওয়ার পর প্রতিদিন ১ বার"
                value={medForm.default_inst_bn}
                onChange={(e) => setMedForm((p) => ({ ...p, default_inst_bn: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Instructions (English)</label>
              <input
                type="text"
                placeholder="Once daily after feeding"
                value={medForm.default_inst_en}
                onChange={(e) => setMedForm((p) => ({ ...p, default_inst_en: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>
        )}

        {entity === "advices" && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Advice ID *</label>
              <input
                type="text"
                required
                placeholder="e.g. A17"
                value={advForm.advice_id}
                onChange={(e) => setAdvForm((p) => ({ ...p, advice_id: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Category Type</label>
              <select
                value={advForm.advice_type}
                onChange={(e) => setAdvForm((p) => ({ ...p, advice_type: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="G">G — General Care</option>
                <option value="D">D — Doctor / Discharge Advice</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Advice (English) *</label>
              <input
                type="text"
                required
                placeholder="Enter clinical advice in English..."
                value={advForm.advice_english}
                onChange={(e) => setAdvForm((p) => ({ ...p, advice_english: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block font-bold text-slate-700 mb-1">Advice (Bangla Unicode)</label>
              <input
                type="text"
                placeholder="বাংলা উপদেশ লিখুন..."
                value={advForm.advice_bangla}
                onChange={(e) => setAdvForm((p) => ({ ...p, advice_bangla: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>
        )}

        {entity === "users" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Username *</label>
              <input
                type="text"
                required
                placeholder="e.g. dr.shams"
                value={userForm.user_name}
                onChange={(e) => setUserForm((p) => ({ ...p, user_name: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Password *</label>
              <input
                type="password"
                required
                placeholder="Set password"
                value={userForm.password}
                onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                placeholder="e.g. Dr. Shamsuddin"
                value={userForm.full_name}
                onChange={(e) => setUserForm((p) => ({ ...p, full_name: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Role</label>
              <select
                value={userForm.role}
                onChange={(e) => setUserForm((p) => ({ ...p, role: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="Administrator">Administrator</option>
                <option value="Consultant">Consultant</option>
                <option value="Registrar">Registrar</option>
                <option value="Medical Officer">Medical Officer</option>
                <option value="Nurse">NICU Nurse</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                placeholder="doctor@hospital.org"
                value={userForm.email}
                onChange={(e) => setUserForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                placeholder="+88017..."
                value={userForm.phone}
                onChange={(e) => setUserForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-bold shadow-sm disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? "Saving..." : "Save to Database"}</span>
          </button>
        </div>
      </form>

      {/* Searchable Master Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-sm w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={`Search ${meta.title.toLowerCase()}...`}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <span className="text-xs text-slate-500 font-semibold">
            Showing {filteredRows.length} of {rows.length} entries
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
              {entity === "beds" && (
                <tr>
                  <th className="py-2.5 px-4">Bed No</th>
                  <th className="py-2.5 px-4">Ward / Unit</th>
                  <th className="py-2.5 px-4">Bed / Incubator Name</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              )}
              {entity === "medicines" && (
                <tr>
                  <th className="py-2.5 px-4">Medicine No</th>
                  <th className="py-2.5 px-4">Medicine Name</th>
                  <th className="py-2.5 px-4">Strength</th>
                  <th className="py-2.5 px-4">Duration</th>
                  <th className="py-2.5 px-4">Instructions (BN / EN)</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              )}
              {entity === "advices" && (
                <tr>
                  <th className="py-2.5 px-4 w-20">ID</th>
                  <th className="py-2.5 px-4 w-16">Type</th>
                  <th className="py-2.5 px-4">Advice (English)</th>
                  <th className="py-2.5 px-4">Advice (Bangla)</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              )}
              {entity === "users" && (
                <tr>
                  <th className="py-2.5 px-4">Username</th>
                  <th className="py-2.5 px-4">Full Name</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Contact</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row, idx) => {
                const rowId =
                  entity === "beds"
                    ? row.bed_no
                    : entity === "medicines"
                    ? row.medicine_no
                    : entity === "advices"
                    ? row.advice_id
                    : row.user_name;
                return (
                  <tr key={rowId || idx} className="hover:bg-sky-50/40 transition-colors">
                    {entity === "beds" && (
                      <>
                        <td className="py-2.5 px-4 font-mono font-bold text-sky-900">{row.bed_no}</td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">
                            {row.ward_no || "NICU"}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-800">{row.bed_name}</td>
                      </>
                    )}
                    {entity === "medicines" && (
                      <>
                        <td className="py-2.5 px-4 font-mono font-bold text-sky-900">{row.medicine_no}</td>
                        <td className="py-2.5 px-4 font-bold text-slate-900">{row.medicine_name}</td>
                        <td className="py-2.5 px-4 text-slate-700">{row.default_strength || "—"}</td>
                        <td className="py-2.5 px-4 text-slate-700">{row.default_duration || "—"}</td>
                        <td className="py-2.5 px-4 text-slate-600">
                          <div>{row.default_inst_bn || "—"}</div>
                          <div className="text-[11px] text-slate-400">{row.default_inst_en || ""}</div>
                        </td>
                      </>
                    )}
                    {entity === "advices" && (
                      <>
                        <td className="py-2.5 px-4 font-mono font-bold text-indigo-900">{row.advice_id}</td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 font-bold text-[10px]">
                            {row.advice_type || "G"}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{row.advice_english}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{row.advice_bangla}</td>
                      </>
                    )}
                    {entity === "users" && (
                      <>
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-900">{row.user_name}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-800">{row.full_name}</td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 font-bold text-[10px]">
                            {row.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">
                          <div>{row.email || "—"}</div>
                          <div className="font-mono text-[11px] text-slate-400">{row.phone || ""}</div>
                        </td>
                      </>
                    )}
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (entity === "beds") {
                              setBedForm({
                                bed_no: row.bed_no || "",
                                ward_no: row.ward_no || "NICU",
                                bed_name: row.bed_name || "",
                              });
                            } else if (entity === "medicines") {
                              setMedForm({
                                medicine_no: row.medicine_no || "",
                                medicine_name: row.medicine_name || "",
                                default_strength: row.default_strength || "",
                                default_uom: row.default_uom || "tab",
                                default_qty: Number(row.default_qty) || 1,
                                default_duration: row.default_duration || "",
                                default_inst_bn: row.default_inst_bn || "",
                                default_inst_en: row.default_inst_en || "",
                              });
                            } else if (entity === "advices") {
                              setAdvForm({
                                advice_id: row.advice_id || "",
                                advice_type: row.advice_type || "G",
                                advice_english: row.advice_english || "",
                                advice_bangla: row.advice_bangla || "",
                              });
                            } else if (entity === "users") {
                              setUserForm({
                                user_name: row.user_name || "",
                                password: "",
                                full_name: row.full_name || "",
                                role: row.role || "Clinician",
                                email: row.email || "",
                                phone: row.phone || "",
                              });
                            }
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="p-1.5 rounded-lg text-sky-700 hover:bg-sky-100"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(rowId)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
