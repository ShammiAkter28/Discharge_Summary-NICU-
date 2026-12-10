"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Search, X, Pill, BookOpen, Check } from "lucide-react";
import { MedicineMasterItem, MEDICINE_MASTER_CATALOG } from "@/lib/medicine-catalog";
import { NICU_ADVICE_CATALOG, NicuAdviceDefinition } from "@/lib/nicu-advice-criteria";

interface MedicineLovModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (medicine: MedicineMasterItem) => void;
}

export function MedicineLovModal({ open, onClose, onSelect }: MedicineLovModalProps) {
  const [findText, setFindText] = useState("%");
  const [items, setItems] = useState<MedicineMasterItem[]>(MEDICINE_MASTER_CATALOG);
  const [loading, setLoading] = useState(false);
  const [selectedNo, setSelectedNo] = useState<string>("");

  const fetchMedicines = async (q: string) => {
    setLoading(true);
    try {
      const clean = q.replace(/%/g, "").trim();
      const res = await fetch(
        `/api/discharge?action=medicines${clean ? `&q=${encodeURIComponent(clean)}` : ""}`
      );
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        setItems(json.data);
        setSelectedNo(json.data[0].medicineNo);
      } else {
        const fallback = clean
          ? MEDICINE_MASTER_CATALOG.filter(
              (m) =>
                m.medicineName.toLowerCase().includes(clean.toLowerCase()) ||
                m.medicineNo.toLowerCase().includes(clean.toLowerCase())
            )
          : MEDICINE_MASTER_CATALOG;
        setItems(fallback);
        setSelectedNo(fallback[0]?.medicineNo || "");
      }
    } catch {
      setItems(MEDICINE_MASTER_CATALOG);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setFindText("%");
      fetchMedicines("");
    }
  }, [open]);

  const filtered = useMemo(() => {
    const clean = findText.replace(/%/g, "").trim().toLowerCase();
    if (!clean) return items;
    return items.filter(
      (m) =>
        m.medicineName.toLowerCase().includes(clean) ||
        m.medicineNo.toLowerCase().includes(clean)
    );
  }, [items, findText]);

  if (!open) return null;

  const chosen = filtered.find((m) => m.medicineNo === selectedNo) || filtered[0];

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[82vh]">
        {/* Header */}
        <div className="bg-slate-800 px-4 py-3 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pill className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-bold tracking-wide">Medicine List</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/15 transition-colors"
            aria-label="Close Medicine List"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Find Bar */}
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2 text-xs">
          <label className="font-bold text-slate-700 shrink-0">Find</label>
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={findText}
              onChange={(e) => setFindText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  fetchMedicines(findText);
                } else if (e.key === "Escape") {
                  onClose();
                }
              }}
              placeholder="Type % or medicine name / code..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono text-xs bg-white"
            />
          </div>
          <button
            type="button"
            onClick={() => fetchMedicines(findText)}
            className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold"
          >
            {loading ? "..." : "Find"}
          </button>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-slate-100 sticky top-0 border-b border-slate-300 text-slate-700">
              <tr>
                <th className="text-left px-3 py-2 font-bold border-r border-slate-200">
                  Medicine_Name
                </th>
                <th className="text-left px-3 py-2 font-bold w-36">Medicine_No</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={2} className="px-4 py-8 text-center text-slate-500">
                    No medicines found matching &ldquo;{findText}&rdquo;.
                  </td>
                </tr>
              ) : (
                filtered.map((med) => {
                  const isSelected = chosen?.medicineNo === med.medicineNo;
                  return (
                    <tr
                      key={med.medicineNo}
                      onClick={() => setSelectedNo(med.medicineNo)}
                      onDoubleClick={() => {
                        onSelect(med);
                        onClose();
                      }}
                      className={`cursor-pointer select-none transition-colors ${
                        isSelected
                          ? "bg-blue-700 text-white font-semibold"
                          : "hover:bg-sky-50 text-slate-800"
                      }`}
                    >
                      <td className="px-3 py-1.5 border-r border-slate-200/40">
                        {med.medicineName}
                      </td>
                      <td className="px-3 py-1.5 font-mono">{med.medicineNo}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            Double-click a medicine or select and click <strong>OK</strong> ({filtered.length} items)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (chosen) {
                  onSelect(chosen);
                  onClose();
                }
              }}
              disabled={!chosen}
              className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold disabled:opacity-50 flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              OK
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AdviceLovModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (advice: NicuAdviceDefinition) => void;
}

export function AdviceLovModal({ open, onClose, onSelect }: AdviceLovModalProps) {
  const [findText, setFindText] = useState("%");
  const [selectedId, setSelectedId] = useState<string>(NICU_ADVICE_CATALOG[0]?.adviceId || "");

  useEffect(() => {
    if (open) {
      setFindText("%");
      setSelectedId(NICU_ADVICE_CATALOG[0]?.adviceId || "");
    }
  }, [open]);

  const filtered = useMemo(() => {
    const clean = findText.replace(/%/g, "").trim().toLowerCase();
    if (!clean) return NICU_ADVICE_CATALOG;
    return NICU_ADVICE_CATALOG.filter(
      (a) =>
        a.adviceEnglish.toLowerCase().includes(clean) ||
        a.adviceBanglaUnicode.toLowerCase().includes(clean) ||
        a.adviceId.toLowerCase().includes(clean) ||
        a.categoryLabelEn.toLowerCase().includes(clean)
    );
  }, [findText]);

  if (!open) return null;

  const chosen = filtered.find((a) => a.adviceId === selectedId) || filtered[0];

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[82vh]">
        {/* Header */}
        <div className="bg-slate-800 px-4 py-3 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold tracking-wide">Advice List</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/15 transition-colors"
            aria-label="Close Advice List"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Find Bar */}
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2 text-xs">
          <label className="font-bold text-slate-700 shrink-0">Find</label>
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={findText}
              onChange={(e) => setFindText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") onClose();
              }}
              placeholder="Type % or search English / Bangla advice..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono text-xs bg-white"
            />
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-slate-100 sticky top-0 border-b border-slate-300 text-slate-700">
              <tr>
                <th className="text-left px-3 py-2 font-bold border-r border-slate-200 w-1/2">
                  Advice_English
                </th>
                <th className="text-left px-3 py-2 font-bold w-1/2">Advice_Bangla</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={2} className="px-4 py-8 text-center text-slate-500">
                    No advice entries matching &ldquo;{findText}&rdquo;.
                  </td>
                </tr>
              ) : (
                filtered.map((adv) => {
                  const isSelected = chosen?.adviceId === adv.adviceId;
                  return (
                    <tr
                      key={adv.adviceId}
                      onClick={() => setSelectedId(adv.adviceId)}
                      onDoubleClick={() => {
                        onSelect(adv);
                        onClose();
                      }}
                      className={`cursor-pointer select-none transition-colors ${
                        isSelected
                          ? "bg-blue-700 text-white font-medium"
                          : "hover:bg-emerald-50 text-slate-800"
                      }`}
                    >
                      <td className="px-3 py-2 border-r border-slate-200/40 align-top">
                        <span className="font-mono text-[10px] opacity-70 mr-1.5">
                          [{adv.adviceId}]
                        </span>
                        {adv.adviceEnglish}
                      </td>
                      <td className="px-3 py-2 align-top leading-relaxed">
                        {adv.adviceBanglaUnicode}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            Double-click an advice or select and click <strong>OK</strong> ({filtered.length} items)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (chosen) {
                  onSelect(chosen);
                  onClose();
                }
              }}
              disabled={!chosen}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50 flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              OK
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
