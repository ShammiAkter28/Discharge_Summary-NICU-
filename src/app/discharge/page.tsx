"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  Printer,
  Save,
  Search,
  Plus,
  Trash2,
  FileText,
  Activity,
  Calendar,
  User,
  UserPlus,
  HeartPulse,
  Pill,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RotateCcw,
  Sparkles,
  Database,
  Eye,
  Edit3,
  LogOut,
  Baby,
  ShieldCheck,
  CheckSquare,
  Square,
  HelpCircle,
  ExternalLink,
  Info,
  X,
  Users,
  ChevronsRight,
  ChevronsLeft,
  List,
  Menu,
} from "lucide-react";
import {
  AdmittedPatientListItem,
  DischargeSummary,
  MedicationItem,
  NicuAdviceItem,
} from "@/types/discharge";
import {
  calculateAgeInDays,
  getBirthAgeCriteriaCategory,
  evaluatePatientAdvices,
  NicuAdviceDefinition,
} from "@/lib/nicu-advice-criteria";
import { MedicineMasterItem } from "@/lib/medicine-catalog";
import { MedicineLovModal, AdviceLovModal } from "@/components/DischargeLovModals";
import { EmrSidebar, NavSectionId, SidebarCounts } from "@/components/EmrSidebar";
import { SetupPanel } from "@/components/SetupViews";
import {
  AdmissionRegistrationView,
  AdmittedRegistryView,
} from "@/components/TransactionalViews";
import { AdmissionRegisterReportView } from "@/components/ReportsViews";

// Sample initial data representing a typical NICU case
const sampleInitialData: DischargeSummary = {
  admissionId: "NICU-2026-081",
  regNo: "REG-2026-0081",
  patientName: "Baby of Shammi Akhter",
  guardianName: "Shammi Akhter (Mother) / Md. Tarek (Father)",
  fatherName: "Md. Tarek",
  motherName: "Shammi Akhter",
  nationalId: "",
  address: "Dhaka, Bangladesh",
  motherGender: "Female",
  motherBloodGroup: "B+",
  dob: "2026-11-01",
  calculatedAgeDays: 16,
  birthAgeCriteriaCategory: "উত্তর নবজাতক পর্যায় (বয়স: ১৫ - ২৮ দিন)",
  age: "0 Y 0 M 16 D",
  ageComments: "16 days",
  gender: "Female",
  childGender: "Female",
  bloodGroup: "B+",
  childBloodGroup: "B+",
  bedNo: "BED-NICU-03",
  bedName: "NICU Incubator #03 (Level 3)",
  wardName: "NICU-L3",
  department: "Department of Neonatology & Inpatient Pediatrics",
  admittingDoctor: "Dr. Farhana Yasmin",
  consultantName: "Prof. Dr. A. K. M. Shamsuddin",
  registerDoctor: "Dr. Mahfuzur Rahman",
  admissionDate: "2026-11-01",
  dischargeDate: "2026-11-18",
  dischargeType: "Stable / Improved",
  dischargeNote: "Discharged home in stable condition on oral feeds.",
  deliveryDate: "2026-11-01",
  deliveryHour: "08:30 AM",
  birthWeight: "1.45",
  dischargeWeight: "1.82",
  ofcAdm: "29.5",
  ofcDc: "31.0",
  chiefComplaint:
    "Preterm newborn admitted with respiratory distress, tachypnea, and low birth weight.",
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
    "1. Kangaroo Mother Care (KMC) for at least 4-6 hours daily to maintain warmth.\n2. Umbilical cord care: Keep dry and clean; do not apply unprescribed ointment.\n3. Emergency Danger Signs: Refusal to suck, lethargy, fever (>38°C) or hypothermia (<36.5°C), chest retractions, or recurrent vomiting - rush immediately to Hospital Emergency.",
  followUpDate: "2026-11-25",
  emergencyContact: "+880 1711-000000 / NICU Helpline Ext: 402",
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
  advices: evaluatePatientAdvices(16, true).map((a) => ({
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
  })),
};

export default function DischargeDashboard() {
  const [formData, setFormData] = useState<DischargeSummary>(sampleInitialData);
  const [activeNav, setActiveNav] = useState<NavSectionId>("tx-discharge");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCounts, setSidebarCounts] = useState<SidebarCounts>({
    beds: 6,
    medicines: 24,
    advices: 16,
    users: 1,
    admissions: 4,
    discharges: 3,
  });
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");
  const [activeStep, setActiveStep] = useState<"step1" | "step2">("step1");
  const [medicineLovRowIndex, setMedicineLovRowIndex] = useState<number | null>(null);
  const [adviceLovOpen, setAdviceLovOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchAdmId, setSearchAdmId] = useState("");
  const [admittedPatients, setAdmittedPatients] = useState<AdmittedPatientListItem[]>([]);
  const [searchResults, setSearchResults] = useState<AdmittedPatientListItem[]>([]);
  const [searchingList, setSearchingList] = useState(false);
  const [showTopDropdown, setShowTopDropdown] = useState(false);
  const [showAdmFieldDropdown, setShowAdmFieldDropdown] = useState(false);
  const [lastLoadedAdmNo, setLastLoadedAdmNo] = useState<string>(sampleInitialData.admissionId);
  const [showAdmitModal, setShowAdmitModal] = useState(false);
  const [admitting, setAdmitting] = useState(false);
  const [newAdmissionForm, setNewAdmissionForm] = useState({
    admissionId: "",
    regNo: "",
    patientName: "",
    motherName: "",
    fatherName: "",
    dob: "",
    age: "",
    gender: "Male" as "Male" | "Female" | "Other",
    bloodGroup: "O+",
    birthWeight: "",
    bedNo: "BED-NICU-01",
    bedName: "NICU Incubator #01",
    wardName: "NICU",
    admissionDate: new Date().toISOString().slice(0, 10),
    consultantName: "Prof. Dr. A. K. M. Shamsuddin",
    emergencyContact: "",
  });

  const topSearchRef = useRef<HTMLDivElement | null>(null);
  const admFieldRef = useRef<HTMLDivElement | null>(null);
  const [dbStatus, setDbStatus] = useState<"checking" | "online" | "offline">("checking");
  const [dbProviderLabel, setDbProviderLabel] = useState<string>("Database");
  const [dbMode, setDbMode] = useState<"oracle" | "postgres" | "offline">("offline");
  const [currentUser, setCurrentUser] = useState<{ username: string; role: string } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  // Advice filtering state in Edit view
  const [adviceFilter, setAdviceFilter] = useState<"recommended" | "all" | "general" | "doctor">("recommended");

  // Calculate current patient birth age criteria dynamically
  const ageInDays = useMemo(() => {
    return calculateAgeInDays(formData.dob, formData.dischargeDate, formData.age);
  }, [formData.dob, formData.dischargeDate, formData.age]);

  const criteriaCategory = useMemo(() => {
    return getBirthAgeCriteriaCategory(ageInDays);
  }, [ageInDays]);

  // Fetch summary counts for sidebar badges
  const fetchSidebarCounts = useCallback(async () => {
    try {
      const res = await fetch("/api/setup?entity=summary");
      const json = await res.json();
      if (json.success && json.data) {
        setSidebarCounts(json.data);
      }
    } catch {
      // ignore
    }
  }, []);

  // Fetch all admitted patients list (or search matches)
  const fetchAdmittedPatients = useCallback(async (query = "") => {
    setSearchingList(true);
    try {
      const url = query.trim()
        ? `/api/discharge?q=${encodeURIComponent(query.trim())}`
        : "/api/discharge";
      const res = await fetch(url);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        if (!query.trim()) {
          setAdmittedPatients(json.data);
        }
        setSearchResults(json.data);
      }
    } catch {
      // ignore list fetch errors
    } finally {
      setSearchingList(false);
    }
  }, []);

  // Check DB health, user session & load all admitted patients on mount
  useEffect(() => {
    async function checkHealthAndAuth() {
      try {
        const [healthRes, authRes] = await Promise.all([
          fetch("/api/discharge?action=health"),
          fetch("/api/auth/me"),
        ]);
        const healthJson = await healthRes.json();
        if (healthJson.connected) {
          setDbStatus("online");
          setDbProviderLabel(healthJson.providerLabel || "Database");
          setDbMode(healthJson.mode || "offline");
        } else {
          setDbStatus("offline");
          setDbProviderLabel(healthJson.providerLabel || "Disconnected");
        }

        const authJson = await authRes.json();
        if (authJson.authenticated && authJson.user) {
          setCurrentUser(authJson.user);
        }
      } catch {
        setDbStatus("offline");
      }
    }
    checkHealthAndAuth();
    fetchAdmittedPatients("");
    fetchSidebarCounts();
  }, [fetchAdmittedPatients, fetchSidebarCounts]);

  // Live debounced search across all admitted patients when typing in top search box
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAdmittedPatients(searchAdmId);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchAdmId, fetchAdmittedPatients]);

  // Close autocomplete dropdowns on outside click
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (topSearchRef.current && !topSearchRef.current.contains(e.target as Node)) {
        setShowTopDropdown(false);
      }
      if (admFieldRef.current && !admFieldRef.current.contains(e.target as Node)) {
        setShowAdmFieldDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Filtered admitted patients for inline Admission No combobox
  const inlineAdmSuggestions = useMemo(() => {
    const q = (formData.admissionId || "").trim().toLowerCase();
    if (!q) return admittedPatients.slice(0, 12);
    return admittedPatients
      .filter((p) =>
        [
          p.ADMISSION_NO,
          p.REG_NO,
          p.PATIENT_NAME,
          p.MOTHER_NAME,
          p.FATHER_NAME,
          p.BED_NO,
          p.PAT_MOBILE,
        ]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      )
      .slice(0, 12);
  }, [admittedPatients, formData.admissionId]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.href = "/login";
    } catch {
      window.location.href = "/login";
    }
  };

  // Handle Field Updates
  const handleInputChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Re-evaluate advices based on updated birth age
  const handleRecalculateAdvicesForAge = () => {
    const isPreterm = Boolean(
      (formData.primaryDiagnosis && formData.primaryDiagnosis.toLowerCase().includes("preterm")) ||
      (formData.age && formData.age.toLowerCase().includes("preterm")) ||
      (formData.birthWeight && parseFloat(formData.birthWeight) < 2.0)
    );

    const evaluated = evaluatePatientAdvices(ageInDays, isPreterm);
    setFormData((prev) => ({
      ...prev,
      calculatedAgeDays: ageInDays,
      birthAgeCriteriaCategory: criteriaCategory.labelBn,
      advices: evaluated.map((a) => ({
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
      })),
    }));

    setStatusMessage({
      type: "info",
      text: `Auto-selected Bangla advices matching birth age criteria: ${criteriaCategory.labelBn} (${ageInDays} days old).`,
    });
  };

  // Medication handlers
  const handleMedChange = (
    index: number,
    field: keyof MedicationItem,
    value: string | number
  ) => {
    setFormData((prev) => {
      const updatedMeds = [...prev.medications];
      updatedMeds[index] = {
        ...updatedMeds[index],
        [field]: value,
      };
      return { ...prev, medications: updatedMeds };
    });
  };

  const addMedication = () => {
    setFormData((prev) => ({
      ...prev,
      medications: [
        ...prev.medications,
        {
          id: "",
          name: "",
          dosage: "",
          frequency: "",
          duration: "",
          instructions: "",
          instructionsBn: "",
          strength: "",
          uom: "tab",
          quantity: 1,
        },
      ],
    }));
  };

  const handleSelectMedicineFromLov = (med: MedicineMasterItem) => {
    setFormData((prev) => {
      const newMedItem: MedicationItem = {
        id: med.medicineNo,
        name: med.medicineName,
        strength: med.strength || "",
        dosage: med.strength || "",
        uom: med.uom || "tab",
        quantity: med.quantity || 1,
        duration: med.duration || "7 day's",
        frequency: med.instructionsEn || "",
        instructions: med.instructionsEn || "",
        instructionsBn: med.instructionsBn || "",
      };

      const updated = [...prev.medications];
      if (
        medicineLovRowIndex !== null &&
        medicineLovRowIndex >= 0 &&
        medicineLovRowIndex < updated.length
      ) {
        updated[medicineLovRowIndex] = newMedItem;
      } else {
        updated.push(newMedItem);
      }
      return { ...prev, medications: updated };
    });
    setMedicineLovRowIndex(null);
  };

  const handleSelectAdviceFromLov = (adv: NicuAdviceDefinition) => {
    setFormData((prev) => {
      const current = prev.advices || [];
      const exists = current.some((a) => a.adviceId === adv.adviceId);
      if (exists) {
        return {
          ...prev,
          advices: current.map((a) =>
            a.adviceId === adv.adviceId ? { ...a, selected: true } : a
          ),
        };
      }
      return {
        ...prev,
        advices: [
          ...current,
          {
            adviceId: adv.adviceId,
            adviceType: adv.adviceType,
            adviceEnglish: adv.adviceEnglish,
            adviceBangla: adv.adviceBanglaUnicode,
            adviceBanglaRaw: adv.adviceBanglaBijoy,
            minAgeDays: adv.minAgeDays,
            maxAgeDays: adv.maxAgeDays,
            categoryLabelEn: adv.categoryLabelEn,
            categoryLabelBn: adv.categoryLabelBn,
            isRecommended: true,
            selected: true,
          },
        ],
      };
    });
    setAdviceLovOpen(false);
  };

  const handleAdviceTextChange = (adviceId: string, newBanglaText: string) => {
    setFormData((prev) => ({
      ...prev,
      advices: (prev.advices || []).map((a) =>
        a.adviceId === adviceId ? { ...a, adviceBangla: newBanglaText } : a
      ),
    }));
  };

  const removeMedication = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      medications: prev.medications.filter((_, idx) => idx !== index),
    }));
  };

  // Advice handlers
  const toggleAdviceSelection = (adviceId: string) => {
    setFormData((prev) => {
      const currentAdvices = prev.advices || [];
      const updated = currentAdvices.map((adv) => {
        if (adv.adviceId === adviceId) {
          return { ...adv, selected: !adv.selected };
        }
        return adv;
      });
      return { ...prev, advices: updated };
    });
  };

  const selectAllAdvices = (onlyRecommended = false) => {
    setFormData((prev) => {
      const currentAdvices = prev.advices || [];
      const updated = currentAdvices.map((adv) => ({
        ...adv,
        selected: onlyRecommended ? !!adv.isRecommended : true,
      }));
      return { ...prev, advices: updated };
    });
  };

  const deselectAllAdvices = () => {
    setFormData((prev) => {
      const currentAdvices = prev.advices || [];
      const updated = currentAdvices.map((adv) => ({
        ...adv,
        selected: false,
      }));
      return { ...prev, advices: updated };
    });
  };

  // Search & Fetch Record (Auto-fill essential Registration + Admission + Discharge data)
  const handleSearchFromOracle = async (admissionIdToSearch?: string, silentNotFound = false) => {
    const admId = (admissionIdToSearch ?? searchAdmId).trim();
    if (!admId) {
      if (!silentNotFound) {
        setStatusMessage({
          type: "error",
          text: "Please enter an Admission No or Registration No to search.",
        });
      }
      return;
    }

    setLoading(true);
    setShowTopDropdown(false);
    setShowAdmFieldDropdown(false);
    if (!silentNotFound) setStatusMessage(null);

    try {
      const res = await fetch(
        `/api/discharge?admissionId=${encodeURIComponent(admId)}`
      );
      const json = await res.json();

      if (json.success && json.data) {
        setFormData(json.data);
        setSearchAdmId(json.data.admissionId || admId);
        setLastLoadedAdmNo(json.data.admissionId || admId);
        const isExistingDischarge = json.data.hasDischargeRecord !== false;
        setStatusMessage({
          type: isExistingDischarge ? "success" : "info",
          text: isExistingDischarge
            ? `Auto-filled patient #${json.data.admissionId} (${json.data.patientName}) — loaded Registration, Admission, Bed & existing Discharge Summary from ${json.providerLabel || dbProviderLabel}.`
            : `Auto-filled admitted patient #${json.data.admissionId} (${json.data.patientName}) from OP_REGISTRATION, IP_ADMISSION & IP_BED — ready for new Discharge Summary entry!`,
        });
      } else if (!silentNotFound) {
        setStatusMessage({
          type: "error",
          text: json.message || "No admitted patient record found in database.",
        });
      }
    } catch (err: any) {
      if (!silentNotFound) {
        setStatusMessage({
          type: "error",
          text: `Error fetching from database: ${err.message}`,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  // Register & Admit a new patient into OP_REGISTRATION + IP_ADMISSION + IP_BED
  const handleRegisterAndAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdmissionForm.patientName.trim()) {
      setStatusMessage({
        type: "error",
        text: "Patient Full Name is required to register & admit a patient.",
      });
      return;
    }

    setAdmitting(true);
    try {
      const payload = {
        action: "admit",
        admissionId: newAdmissionForm.admissionId.trim(),
        regNo: newAdmissionForm.regNo.trim(),
        patientName: newAdmissionForm.patientName.trim(),
        motherName: newAdmissionForm.motherName.trim(),
        fatherName: newAdmissionForm.fatherName.trim(),
        dob: newAdmissionForm.dob,
        age: newAdmissionForm.age.trim(),
        gender: newAdmissionForm.gender,
        bloodGroup: newAdmissionForm.bloodGroup.trim(),
        birthWeight: newAdmissionForm.birthWeight.trim(),
        bedNo: newAdmissionForm.bedNo.trim(),
        bedName: newAdmissionForm.bedName.trim(),
        wardName: newAdmissionForm.wardName.trim(),
        department: "Department of Neonatology & Inpatient Pediatrics",
        consultantName: newAdmissionForm.consultantName.trim(),
        admissionDate: newAdmissionForm.admissionDate,
        dischargeDate: new Date().toISOString().slice(0, 10),
        emergencyContact: newAdmissionForm.emergencyContact.trim(),
        primaryDiagnosis: "",
        hospitalCourse: "",
        conditionAtDischarge: "Stable / Improved",
        instructions: "",
        medications: [],
      };

      const res = await fetch("/api/discharge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (json.success) {
        const createdAdmNo = json.admissionId || newAdmissionForm.admissionId.trim();
        setShowAdmitModal(false);
        await fetchAdmittedPatients("");
        await handleSearchFromOracle(createdAdmNo);
        setStatusMessage({
          type: "success",
          text: `${json.message} Auto-filled all registration & admission details into the discharge form.`,
        });
        setNewAdmissionForm((prev) => ({
          ...prev,
          admissionId: "",
          regNo: "",
          patientName: "",
          motherName: "",
          fatherName: "",
          dob: "",
          age: "",
          birthWeight: "",
          emergencyContact: "",
        }));
      } else {
        setStatusMessage({
          type: "error",
          text: json.error || "Failed to register & admit patient.",
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: `Error registering admission: ${err.message}`,
      });
    } finally {
      setAdmitting(false);
    }
  };

  // Save to Database across defined tables
  const handleSaveToOracle = async () => {
    setLoading(true);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/discharge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const json = await res.json();

      if (json.success) {
        setFormData((prev) => ({ ...prev, hasDischargeRecord: true }));
        setLastLoadedAdmNo(formData.admissionId);
        fetchAdmittedPatients("");
        fetchSidebarCounts();
        setStatusMessage({
          type: "success",
          text:
            json.message ||
            `Discharge records for #${formData.admissionId} successfully committed to ${dbProviderLabel}!`,
        });
      } else {
        setStatusMessage({
          type: "error",
          text: json.error || "Failed to commit records to database.",
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: `Network / Server error: ${err.message}`,
      });
    } finally {
      setLoading(false);
    }
  };

  // Filtered Advices for Display in Edit Mode
  const displayedAdvices = useMemo(() => {
    const list = formData.advices || [];
    if (adviceFilter === "recommended") {
      return list.filter((a) => a.isRecommended);
    }
    if (adviceFilter === "general") {
      return list.filter((a) => a.adviceType === "G");
    }
    if (adviceFilter === "doctor") {
      return list.filter((a) => a.adviceType === "D");
    }
    return list;
  }, [formData.advices, adviceFilter]);

  // Selected Advices for Print Preview / Summary Report
  const selectedAdvicesForReport = useMemo(() => {
    return (formData.advices || []).filter((a) => a.selected);
  }, [formData.advices]);

  const handlePrint = () => {
    window.print();
  };

  // Sync sidebar nav selection with Discharge Edit vs Report view
  const handleSelectNav = (id: NavSectionId) => {
    setActiveNav(id);
    if (id === "tx-discharge") {
      setViewMode("edit");
    } else if (id === "rpt-discharge") {
      setViewMode("preview");
    }
  };

  const navMeta: Record<NavSectionId, { group: string; groupColor: string; title: string }> = {
    "setup-beds": { group: "SETUP", groupColor: "bg-amber-100 text-amber-800 border-amber-200", title: "Bed & Incubator Setup" },
    "setup-medicines": { group: "SETUP", groupColor: "bg-amber-100 text-amber-800 border-amber-200", title: "Medicine Master Setup" },
    "setup-advices": { group: "SETUP", groupColor: "bg-amber-100 text-amber-800 border-amber-200", title: "Advice Master Setup" },
    "setup-users": { group: "SETUP", groupColor: "bg-amber-100 text-amber-800 border-amber-200", title: "User & Security Setup" },
    "tx-admission": { group: "TRANSACTIONAL", groupColor: "bg-sky-100 text-sky-800 border-sky-200", title: "Patient Registration & Admission" },
    "tx-discharge": { group: "TRANSACTIONAL", groupColor: "bg-sky-100 text-sky-800 border-sky-200", title: "NICU Discharge Summary" },
    "tx-registry": { group: "TRANSACTIONAL", groupColor: "bg-sky-100 text-sky-800 border-sky-200", title: "Admitted Patient Registry" },
    "rpt-discharge": { group: "REPORTS", groupColor: "bg-emerald-100 text-emerald-800 border-emerald-200", title: "NICU Discharge Summary Report" },
    "rpt-register": { group: "REPORTS", groupColor: "bg-emerald-100 text-emerald-800 border-emerald-200", title: "Admission & Discharge Register" },
  };
  const activeMeta = navMeta[activeNav];
  const isDischargeFlow = activeNav === "tx-discharge" || activeNav === "rpt-discharge";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-sky-50/40 text-slate-900 flex font-sans antialiased">
      {/* Left Side Panel (Setup / Transactional / Reports) */}
      <EmrSidebar
        activeNav={activeNav}
        onSelectNav={handleSelectNav}
        counts={sidebarCounts}
        dbStatus={dbStatus}
        dbProviderLabel={dbProviderLabel}
        currentUser={currentUser}
        onLogout={handleLogout}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sleek Workspace Top Header (Hidden in Print) */}
        <header className="no-print bg-white/90 backdrop-blur-md border-b border-slate-200/90 sticky top-0 z-40 shadow-2xs">
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
                aria-label="Open Navigation Menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border shrink-0 ${activeMeta.groupColor}`}
                >
                  {activeMeta.group}
                </span>
                <span className="text-slate-300 font-light">/</span>
                <h1 className="font-extrabold text-sm sm:text-base text-slate-900 truncate">
                  {activeMeta.title}
                </h1>
              </div>
            </div>

            {/* Context-Aware Action Buttons */}
            <div className="flex items-center gap-2 shrink-0">
              {isDischargeFlow && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectNav(
                        activeNav === "rpt-discharge" ? "tx-discharge" : "rpt-discharge"
                      )
                    }
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      activeNav === "rpt-discharge"
                        ? "bg-sky-600 text-white shadow-sm"
                        : "bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-200"
                    }`}
                  >
                    {activeNav === "rpt-discharge" ? (
                      <>
                        <Edit3 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Edit Form</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Report Preview</span>
                      </>
                    )}
                  </button>

                  {activeNav === "rpt-discharge" && (
                    <button
                      type="button"
                      onClick={handlePrint}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition-all"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print / PDF</span>
                    </button>
                  )}

                  {activeNav === "tx-discharge" && (
                    <button
                      type="button"
                      onClick={handleSaveToOracle}
                      disabled={loading}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white shadow-sm disabled:opacity-50 transition-all"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{loading ? "Saving..." : "Save Record"}</span>
                    </button>
                  )}
                </>
              )}

              {activeNav === "rpt-register" && (
                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Register</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex-1 w-full">
        {/* Status Alert Notification */}
        {statusMessage && (
          <div
            className={`no-print mb-5 p-4 rounded-xl text-sm flex items-start justify-between border shadow-sm transition-all ${
              statusMessage.type === "success"
                ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                : statusMessage.type === "error"
                ? "bg-rose-50 text-rose-900 border-rose-200"
                : "bg-sky-50 text-sky-900 border-sky-200"
            }`}
          >
            <div className="flex items-start gap-3">
              {statusMessage.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : statusMessage.type === "error" ? (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
              )}
              <span className="font-medium leading-relaxed">{statusMessage.text}</span>
            </div>
            <button
              onClick={() => setStatusMessage(null)}
              className="text-slate-400 hover:text-slate-600 text-lg leading-none font-bold ml-4"
            >
              ×
            </button>
          </div>
        )}

        {/* ===== SETUP VIEWS ===== */}
        {activeNav === "setup-beds" && (
          <SetupPanel entity="beds" onDataChanged={fetchSidebarCounts} />
        )}
        {activeNav === "setup-medicines" && (
          <SetupPanel entity="medicines" onDataChanged={fetchSidebarCounts} />
        )}
        {activeNav === "setup-advices" && (
          <SetupPanel entity="advices" onDataChanged={fetchSidebarCounts} />
        )}
        {activeNav === "setup-users" && (
          <SetupPanel entity="users" onDataChanged={fetchSidebarCounts} />
        )}

        {/* ===== TRANSACTIONAL: PATIENT REGISTRATION & ADMISSION ===== */}
        {activeNav === "tx-admission" && (
          <AdmissionRegistrationView
            admittedPatients={admittedPatients}
            onPatientAdmitted={(admNo) => {
              fetchAdmittedPatients("");
              fetchSidebarCounts();
              setSearchAdmId(admNo);
            }}
            onOpenDischarge={async (admNo) => {
              await handleSearchFromOracle(admNo);
              handleSelectNav("tx-discharge");
            }}
            onRefresh={() => {
              fetchAdmittedPatients("");
              fetchSidebarCounts();
            }}
          />
        )}

        {/* ===== TRANSACTIONAL: ADMITTED PATIENT REGISTRY ===== */}
        {activeNav === "tx-registry" && (
          <AdmittedRegistryView
            admittedPatients={admittedPatients}
            bedCount={sidebarCounts.beds}
            onOpenDischarge={async (admNo) => {
              await handleSearchFromOracle(admNo);
              handleSelectNav("tx-discharge");
            }}
            onOpenReport={async (admNo) => {
              await handleSearchFromOracle(admNo);
              handleSelectNav("rpt-discharge");
            }}
            onNewAdmission={() => handleSelectNav("tx-admission")}
            onRefresh={() => {
              fetchAdmittedPatients("");
              fetchSidebarCounts();
            }}
          />
        )}

        {/* ===== REPORTS: ADMISSION & DISCHARGE REGISTER ===== */}
        {activeNav === "rpt-register" && (
          <AdmissionRegisterReportView
            admittedPatients={admittedPatients}
            onOpenDischargeReport={async (admNo) => {
              await handleSearchFromOracle(admNo);
              handleSelectNav("rpt-discharge");
            }}
          />
        )}

        {/* ===== TRANSACTIONAL (NICU DISCHARGE SUMMARY) & REPORT (NICU DISCHARGE REPORT) ===== */}
        {isDischargeFlow && (
          <>
        {/* Search ALL Admitted Patients & Defined Tables Bar (Hidden in Print) */}
        <section className="no-print bg-white rounded-2xl border border-slate-200 shadow-sm p-4 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            {/* Live Search Input for ALL Admitted Patients */}
            <div ref={topSearchRef} className="relative flex items-center gap-2 max-w-xl w-full">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search ALL admitted patients (Admission No, Reg No, Name, Mother/Father, Bed, Phone)..."
                  value={searchAdmId}
                  onFocus={() => setShowTopDropdown(true)}
                  onChange={(e) => {
                    setSearchAdmId(e.target.value);
                    setShowTopDropdown(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSearchFromOracle();
                    } else if (e.key === "Escape") {
                      setShowTopDropdown(false);
                    }
                  }}
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                />
                {searchAdmId && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchAdmId("");
                      setShowTopDropdown(true);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                {/* Live Admitted Patients Dropdown */}
                {showTopDropdown && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl border border-slate-200 shadow-xl z-50 max-h-80 overflow-y-auto">
                    <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] font-semibold text-slate-600 sticky top-0">
                      <span className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-sky-600" />
                        All Admitted Patients ({searchResults.length})
                      </span>
                      {searchingList && <span className="text-sky-600">Searching...</span>}
                    </div>
                    {searchResults.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        No admitted patients match &ldquo;{searchAdmId}&rdquo;. Click{" "}
                        <button
                          type="button"
                          onClick={() => {
                            setShowTopDropdown(false);
                            setNewAdmissionForm((prev) => ({
                              ...prev,
                              admissionId: searchAdmId.trim(),
                            }));
                            setShowAdmitModal(true);
                          }}
                          className="text-sky-600 font-semibold hover:underline"
                        >
                          + Admit New Patient
                        </button>{" "}
                        to register &amp; admit.
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-100">
                        {searchResults.map((pat) => {
                          const hasDc = Boolean(pat.HAS_DISCHARGE);
                          return (
                            <li key={pat.ADMISSION_NO}>
                              <button
                                type="button"
                                onClick={() => handleSearchFromOracle(pat.ADMISSION_NO)}
                                className="w-full text-left px-3 py-2.5 hover:bg-sky-50 transition-colors flex items-start justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono font-bold text-xs text-sky-900">
                                      {pat.ADMISSION_NO}
                                    </span>
                                    {pat.REG_NO && (
                                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                        {pat.REG_NO}
                                      </span>
                                    )}
                                    <span className="font-semibold text-xs text-slate-900 truncate">
                                      {pat.PATIENT_NAME}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                                    {pat.MOTHER_NAME && <span>Mother: {pat.MOTHER_NAME}</span>}
                                    {pat.BED_NO && <span>Bed: {pat.BED_NO}</span>}
                                    {pat.ADMISSION_DATE && <span>Adm: {pat.ADMISSION_DATE}</span>}
                                    {pat.PAT_MOBILE && <span>Tel: {pat.PAT_MOBILE}</span>}
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    hasDc
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : "bg-amber-50 text-amber-700 border-amber-200"
                                  }`}
                                >
                                  {hasDc ? "Discharged" : "Admitted"}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleSearchFromOracle()}
                disabled={loading}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-sm transition-all shrink-0"
              >
                {loading ? "Loading..." : "Auto-Fill"}
              </button>

              <button
                type="button"
                onClick={() => setShowAdmitModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-sm transition-all shrink-0"
                title="Register & Admit a new patient into OP_REGISTRATION and IP_ADMISSION"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Admit Patient</span>
              </button>
            </div>

            {/* Dynamic Quick Selectors for All Admitted Patients from Database */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 font-semibold flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-sky-600" />
                Admitted ({admittedPatients.length}):
              </span>
              {admittedPatients.slice(0, 5).map((pat) => {
                const isActive =
                  formData.admissionId.trim().toUpperCase() ===
                  pat.ADMISSION_NO.trim().toUpperCase();
                const hasDc = Boolean(pat.HAS_DISCHARGE);
                return (
                  <button
                    key={pat.ADMISSION_NO}
                    type="button"
                    onClick={() => handleSearchFromOracle(pat.ADMISSION_NO)}
                    className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold transition-all flex items-center gap-1.5 ${
                      isActive
                        ? "bg-sky-600 text-white border-sky-700 shadow-sm"
                        : hasDc
                        ? "bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100"
                        : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"
                    }`}
                    title={`${pat.PATIENT_NAME}${pat.BED_NO ? ` • ${pat.BED_NO}` : ""}${
                      hasDc ? " (Existing Discharge)" : " (Admitted — Click to Auto-Fill)"
                    }`}
                  >
                    <span>{pat.ADMISSION_NO}</span>
                    <span
                      className={`text-[9px] px-1 py-0.2 rounded ${
                        isActive
                          ? "bg-white/20 text-white"
                          : hasDc
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-200/80 text-amber-900"
                      }`}
                    >
                      {hasDc ? "DC" : "ADM"}
                    </span>
                  </button>
                );
              })}
              {admittedPatients.length > 5 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchAdmId("");
                    setShowTopDropdown(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 text-[11px] font-semibold"
                >
                  +{admittedPatients.length - 5} more...
                </button>
              )}
            </div>
          </div>

          {/* Defined Tables Badge Strip */}
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <span className="font-semibold text-slate-700">Active Tables:</span>
            {[
              "OP_REGISTRATION",
              "IP_ADMISSION",
              "IP_BED",
              "IP_NICUPICUDISCHARGE",
              "IP_NICUPICUDISMEDICINE",
              "IP_NICUADVICE",
              "IP_NICUADVICE_ASSIGN",
            ].map((t) => (
              <span
                key={t}
                className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono border border-slate-200"
              >
                {t}
              </span>
            ))}
          </div>
        </section>

        {/* View Mode Switching: EDIT FORM (Step1 / Step2) vs PRINT PREVIEW (Report) */}
        {viewMode === "edit" ? (
          /* ============================================================== */
          /*       ( NICU ) - DISCHARGE SUMMARY (STEP 1 & STEP 2 TABS)      */
          /* ============================================================== */
          <div className="space-y-4">
            {/* Oracle-Style Step1 / Step2 Tab Strip */}
            <div className="flex items-end justify-between border-b-2 border-slate-300">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveStep("step1")}
                  className={`px-5 py-2 rounded-t-xl text-xs font-bold border-x border-t transition-all ${
                    activeStep === "step1"
                      ? "bg-white text-blue-950 border-slate-300 -mb-[2px] pb-2.5 shadow-sm"
                      : "bg-teal-700/90 text-white border-teal-800 hover:bg-teal-600"
                  }`}
                >
                  Step1 — Patient, Delivery &amp; Clinical Summary
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStep("step2")}
                  className={`px-5 py-2 rounded-t-xl text-xs font-bold border-x border-t transition-all ${
                    activeStep === "step2"
                      ? "bg-white text-blue-950 border-slate-300 -mb-[2px] pb-2.5 shadow-sm"
                      : "bg-teal-700/90 text-white border-teal-800 hover:bg-teal-600"
                  }`}
                >
                  Step2 — Medication on Discharge &amp; Advice ({formData.medications.length} Rx •{" "}
                  {selectedAdvicesForReport.length} Advice)
                </button>
              </div>

              <div className="hidden md:flex items-center gap-2 pb-1.5 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-900 border border-indigo-200 font-semibold flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-600" />
                  বয়স পর্যায়: {criteriaCategory.labelBn}
                </span>
              </div>
            </div>

            {activeStep === "step1" ? (
              /* ===================== STEP 1 ===================== */
              <div className="bg-white rounded-b-2xl rounded-tr-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-900 px-6 py-3.5 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <h2 className="text-base md:text-lg font-extrabold tracking-wide text-center sm:text-left">
                    ( NICU ) - Discharge Summary
                  </h2>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${
                      formData.hasDischargeRecord === false
                        ? "bg-amber-400/20 text-amber-200 border-amber-300/40"
                        : "bg-emerald-400/20 text-emerald-200 border-emerald-300/40"
                    }`}
                  >
                    {formData.hasDischargeRecord === false
                      ? "Admitted Patient Loaded (Auto-Filled from Registration & Admission)"
                      : "Existing Discharge Record Loaded"}
                  </span>
                </div>

                <div className="p-5 space-y-5 text-xs">
                  {/* Block A: Registration & Admission Auto-Fill Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pb-4 border-b border-slate-200">
                    {/* Admission No (Interactive Auto-Fill LOV Combobox) */}
                    <div ref={admFieldRef} className="relative">
                      <label className="block font-bold text-slate-800 mb-1">
                        Admission No <span className="text-rose-600">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          name="admissionId"
                          value={formData.admissionId}
                          onFocus={() => setShowAdmFieldDropdown(true)}
                          onChange={(e) => {
                            handleInputChange(e);
                            setShowAdmFieldDropdown(true);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSearchFromOracle(formData.admissionId);
                            } else if (e.key === "Escape") {
                              setShowAdmFieldDropdown(false);
                            }
                          }}
                          onBlur={() => {
                            const typed = formData.admissionId.trim();
                            if (
                              typed &&
                              typed.toUpperCase() !== lastLoadedAdmNo.trim().toUpperCase()
                            ) {
                              const exactMatch = admittedPatients.find(
                                (p) =>
                                  p.ADMISSION_NO.trim().toUpperCase() === typed.toUpperCase() ||
                                  (p.REG_NO && p.REG_NO.trim().toUpperCase() === typed.toUpperCase())
                              );
                              if (exactMatch) {
                                handleSearchFromOracle(exactMatch.ADMISSION_NO, true);
                              }
                            }
                          }}
                          placeholder="e.g. A260301175532"
                          className="w-full pl-3 pr-9 py-2 rounded-lg border-2 border-cyan-400 bg-cyan-50/70 focus:ring-2 focus:ring-sky-500 font-mono font-bold text-slate-950"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => handleSearchFromOracle(formData.admissionId)}
                          disabled={loading}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-sky-800 hover:bg-cyan-200/70"
                          title="Search & Auto-Fill from Admission/Registration"
                        >
                          <Search className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {showAdmFieldDropdown && inlineAdmSuggestions.length > 0 && (
                        <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-xl border border-slate-200 shadow-xl z-40 max-h-64 overflow-y-auto">
                          <div className="px-2.5 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Select Admitted Patient to Auto-Fill
                          </div>
                          <ul className="divide-y divide-slate-100">
                            {inlineAdmSuggestions.map((pat) => (
                              <li key={pat.ADMISSION_NO}>
                                <button
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleSearchFromOracle(pat.ADMISSION_NO);
                                  }}
                                  className="w-full text-left px-2.5 py-2 hover:bg-sky-50 transition-colors"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono font-bold text-[11px] text-sky-900">
                                      {pat.ADMISSION_NO}
                                    </span>
                                    <span
                                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                        pat.HAS_DISCHARGE
                                          ? "bg-emerald-50 text-emerald-700"
                                          : "bg-amber-50 text-amber-700"
                                      }`}
                                    >
                                      {pat.HAS_DISCHARGE ? "Discharged" : "Admitted"}
                                    </span>
                                  </div>
                                  <div className="text-[11px] font-semibold text-slate-800 truncate">
                                    {pat.PATIENT_NAME}
                                  </div>
                                  <div className="text-[10px] text-slate-500 truncate">
                                    HN: {pat.REG_NO || "—"} • Bed: {pat.BED_NO || "—"} •{" "}
                                    {pat.ADMISSION_DATE || ""}
                                  </div>
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Admission Date
                      </label>
                      <input
                        type="date"
                        name="admissionDate"
                        value={formData.admissionDate || ""}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">Bed</label>
                      <input
                        type="text"
                        name="bedNo"
                        value={formData.bedNo || ""}
                        onChange={handleInputChange}
                        placeholder="e.g. INC-1"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 font-mono font-semibold text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        HN (Hospital / Reg No)
                      </label>
                      <input
                        type="text"
                        name="regNo"
                        value={formData.regNo || ""}
                        onChange={handleInputChange}
                        placeholder="e.g. R2603011701149"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 font-mono font-semibold text-slate-900"
                      />
                    </div>

                    {/* Row 2: Patient | Age | Mother Gender */}
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-800 mb-1">
                        Patient <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        name="patientName"
                        value={formData.patientName}
                        onChange={handleInputChange}
                        placeholder="e.g. Baby of Runa Akter"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 font-semibold text-slate-950"
                        required
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">Age</label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          name="age"
                          value={formData.age}
                          onChange={handleInputChange}
                          placeholder="e.g. 0 Y 8 M 17 D"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 font-mono text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={handleRecalculateAdvicesForAge}
                          className="px-2 py-1.5 bg-sky-100 text-sky-800 hover:bg-sky-200 rounded-lg text-[10px] font-bold shrink-0"
                          title="Auto-select Bangla advices matching patient age"
                        >
                          Sync
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Mother Gender
                      </label>
                      <select
                        name="motherGender"
                        value={formData.motherGender || "Female"}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 bg-white text-slate-900"
                      >
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    {/* Row 3: National ID | Mother Blood Group | DOB */}
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-800 mb-1">
                        National ID
                      </label>
                      <input
                        type="text"
                        name="nationalId"
                        value={formData.nationalId || ""}
                        onChange={handleInputChange}
                        placeholder="Mother / Guardian National ID"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 font-mono text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Mother Blood Group
                      </label>
                      <select
                        name="motherBloodGroup"
                        value={formData.motherBloodGroup || ""}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 bg-white text-slate-900"
                      >
                        <option value="">— Select —</option>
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

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Date of Birth (DOB)
                      </label>
                      <input
                        type="date"
                        name="dob"
                        value={formData.dob || ""}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900"
                      />
                    </div>

                    {/* Row 4: Address | Discharge Type */}
                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block font-bold text-slate-800 mb-1">Address</label>
                      <input
                        type="text"
                        name="address"
                        value={formData.address || ""}
                        onChange={handleInputChange}
                        placeholder="Not Available"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Discharge Type
                      </label>
                      <select
                        name="dischargeType"
                        value={formData.dischargeType || formData.conditionAtDischarge || "Stable / Improved"}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormData((prev) => ({
                            ...prev,
                            dischargeType: val,
                            conditionAtDischarge: (
                              ["Stable / Improved", "Cured", "Referred / Transferred", "Discharged on Request (DORB)"].includes(val)
                                ? val
                                : prev.conditionAtDischarge
                            ) as DischargeSummary["conditionAtDischarge"],
                          }));
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 bg-white text-slate-900 font-medium"
                      >
                        <option value="Stable / Improved">Normal / Improved</option>
                        <option value="Cured">Cured</option>
                        <option value="Referred / Transferred">Referred / Transferred</option>
                        <option value="Discharged on Request (DORB)">Discharged on Request (DORB)</option>
                        <option value="Discharge Against Medical Advice (DAMA)">DAMA</option>
                        <option value="Absconded">Absconded</option>
                        <option value="Expired">Expired</option>
                      </select>
                    </div>

                    {/* Row 5: Discharge Date | Discharge Note */}
                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Discharge Date
                      </label>
                      <input
                        type="date"
                        name="dischargeDate"
                        value={formData.dischargeDate || ""}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 font-bold text-slate-950"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block font-bold text-slate-800 mb-1">
                        Discharge Note
                      </label>
                      <input
                        type="text"
                        name="dischargeNote"
                        value={formData.dischargeNote || ""}
                        onChange={handleInputChange}
                        placeholder="Discharge remarks / special note..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900"
                      />
                    </div>
                  </div>

                  {/* Block B: Delivery Date / Hour & Doctors */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pb-4 border-b border-slate-200">
                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Delivery Date
                      </label>
                      <input
                        type="date"
                        name="deliveryDate"
                        value={formData.deliveryDate || ""}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 font-semibold text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Delivery Hour
                      </label>
                      <input
                        type="text"
                        name="deliveryHour"
                        value={formData.deliveryHour || ""}
                        onChange={handleInputChange}
                        placeholder="e.g. 08:30 AM"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Mother&apos;s Name / Father&apos;s Name
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          name="motherName"
                          value={formData.motherName || ""}
                          onChange={handleInputChange}
                          placeholder="Mother"
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900"
                        />
                        <input
                          type="text"
                          name="fatherName"
                          value={formData.fatherName || ""}
                          onChange={handleInputChange}
                          placeholder="Father"
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Guardian Mobile
                      </label>
                      <input
                        type="text"
                        name="emergencyContact"
                        value={formData.emergencyContact || ""}
                        onChange={handleInputChange}
                        placeholder="+88017..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 font-mono text-slate-900"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-800 mb-1">
                        Admitting Doctor
                      </label>
                      <input
                        type="text"
                        name="admittingDoctor"
                        value={formData.admittingDoctor || ""}
                        onChange={handleInputChange}
                        placeholder="Admitting physician name"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900 font-medium"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-800 mb-1">
                        Consultant By
                      </label>
                      <input
                        type="text"
                        name="consultantName"
                        value={formData.consultantName || ""}
                        onChange={handleInputChange}
                        placeholder="Attending Consultant name"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900 font-semibold"
                      />
                    </div>
                  </div>

                  {/* Block C: OFC, Birth/Discharge Weight & Child Gender / Blood Group */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-slate-200 bg-slate-50/80 p-4 rounded-xl border">
                    <div className="space-y-3">
                      <div>
                        <label className="block font-bold text-slate-800 mb-1">
                          OFC on Admission :
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            name="ofcAdm"
                            value={formData.ofcAdm ?? ""}
                            onChange={handleInputChange}
                            placeholder="e.g. 32.5"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-sky-500 font-mono text-slate-900"
                          />
                          <span className="font-bold text-slate-600 shrink-0">cm</span>
                        </div>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-800 mb-1">
                          OFC on D/C :
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            name="ofcDc"
                            value={formData.ofcDc ?? ""}
                            onChange={handleInputChange}
                            placeholder="e.g. 33.2"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-sky-500 font-mono text-slate-900"
                          />
                          <span className="font-bold text-slate-600 shrink-0">cm</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block font-bold text-slate-800 mb-1">
                          Birth Wt. :
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            name="birthWeight"
                            value={formData.birthWeight || ""}
                            onChange={handleInputChange}
                            placeholder="e.g. 2.40"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-sky-500 font-mono text-slate-900"
                          />
                          <span className="font-bold text-slate-600 shrink-0">Kg</span>
                        </div>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-800 mb-1">
                          Discharge Wt. :
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            name="dischargeWeight"
                            value={formData.dischargeWeight || ""}
                            onChange={handleInputChange}
                            placeholder="e.g. 2.55"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-sky-500 font-mono font-bold text-emerald-700"
                          />
                          <span className="font-bold text-slate-600 shrink-0">Kg</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block font-bold text-slate-800 mb-1">
                          Child Gender
                        </label>
                        <select
                          name="childGender"
                          value={formData.childGender || formData.gender || ""}
                          onChange={(e) => {
                            const val = e.target.value as "Male" | "Female" | "Other";
                            setFormData((prev) => ({
                              ...prev,
                              childGender: val,
                              gender: val || prev.gender,
                            }));
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-sky-500 text-slate-900 font-medium"
                        >
                          <option value="">— Select —</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other / Ambiguous</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-800 mb-1">
                          Child Blood Group
                        </label>
                        <select
                          name="childBloodGroup"
                          value={formData.childBloodGroup || formData.bloodGroup || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormData((prev) => ({
                              ...prev,
                              childBloodGroup: val,
                              bloodGroup: val,
                            }));
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-sky-500 text-slate-900 font-medium"
                        >
                          <option value="">— Select —</option>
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
                  </div>

                  {/* Block D: Clinical Textareas matching Screenshot 1 */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Chief Complaint
                      </label>
                      <textarea
                        rows={3}
                        name="chiefComplaint"
                        value={formData.chiefComplaint || ""}
                        onChange={handleInputChange}
                        placeholder="Enter chief complaints at admission..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Case Summary
                      </label>
                      <textarea
                        rows={3}
                        name="secondaryDiagnosis"
                        value={formData.secondaryDiagnosis || ""}
                        onChange={handleInputChange}
                        placeholder="Enter clinical case summary..."
                        className="w-full px-3 py-2 rounded-lg border border-cyan-300 bg-cyan-50/40 focus:ring-2 focus:ring-sky-500 text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Investigation Done
                      </label>
                      <textarea
                        rows={3}
                        name="investigationSummary"
                        value={formData.investigationSummary || ""}
                        onChange={handleInputChange}
                        placeholder="Lab reports, blood culture, imaging findings..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 font-mono text-[11px] text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Diagnosis <span className="text-rose-600">*</span>
                      </label>
                      <textarea
                        rows={3}
                        name="primaryDiagnosis"
                        value={formData.primaryDiagnosis}
                        onChange={handleInputChange}
                        placeholder="Enter primary & secondary clinical diagnosis..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 font-medium text-slate-950"
                        required
                      />
                    </div>
                  </div>

                  {/* Treatment In Hospital + >> Button to Step 2 */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                    <div className="flex-1">
                      <label className="block font-bold text-slate-800 mb-1">
                        Treatment In Hospital
                      </label>
                      <textarea
                        rows={3}
                        name="hospitalCourse"
                        value={formData.hospitalCourse}
                        onChange={handleInputChange}
                        placeholder="Inpatient management, oxygen/CPAP, phototherapy, IV fluids, antibiotics, feeding progression..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveStep("step2")}
                      className="px-5 py-3 rounded-xl bg-emerald-100 hover:bg-emerald-200 border-2 border-emerald-400 text-rose-700 font-black text-sm flex items-center justify-center gap-1.5 shadow-sm transition-all shrink-0"
                      title="Proceed to Step2 (Medication on Discharge & Advice)"
                    >
                      <span>Step2</span>
                      <ChevronsRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* ===================== STEP 2 ===================== */
              <div className="bg-white rounded-b-2xl rounded-tr-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-5 space-y-5 text-xs">
                  {/* Top Bar: Medication on Discharge + * Age Comments */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                      <h2 className="text-sm font-extrabold text-slate-900 shrink-0 flex items-center gap-2">
                        <Pill className="w-4 h-4 text-sky-600" />
                        <span>Medication on Discharge :</span>
                      </h2>

                      <div className="flex items-center gap-2 flex-1 max-w-md">
                        <label className="font-extrabold text-slate-900 shrink-0">
                          <span className="text-rose-600 text-sm mr-0.5">*</span> Age Comments :
                        </label>
                        <input
                          type="text"
                          name="ageComments"
                          value={formData.ageComments || ""}
                          onChange={handleInputChange}
                          placeholder="e.g. 24 months / 16 days"
                          className="w-full px-3 py-1.5 rounded-lg border-2 border-cyan-400 bg-cyan-50/70 focus:ring-2 focus:ring-sky-500 font-semibold text-slate-950"
                          required
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMedicineLovRowIndex(-1)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold shadow-xs transition-all"
                      >
                        <List className="w-3.5 h-3.5" />
                        <span>Medicine List (LOV)</span>
                      </button>
                      <button
                        type="button"
                        onClick={addMedication}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-bold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Row</span>
                      </button>
                    </div>
                  </div>

                  {/* Medication Grid Table matching Screenshots 2 & 3 */}
                  <div className="overflow-x-auto border border-slate-300 rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold">
                        <tr>
                          <th className="py-2 px-2.5 border-r border-slate-200 w-10 text-center">
                            SL
                          </th>
                          <th className="py-2 px-2.5 border-r border-slate-200 w-36">
                            Medicine No
                          </th>
                          <th className="py-2 px-2.5 border-r border-slate-200 min-w-[200px]">
                            Medicine Name
                          </th>
                          <th className="py-2 px-2.5 border-r border-slate-200 w-24">
                            Strength
                          </th>
                          <th className="py-2 px-2.5 border-r border-slate-200 w-16 text-center">
                            Qty.
                          </th>
                          <th className="py-2 px-2.5 border-r border-slate-200 w-24">
                            Duration
                          </th>
                          <th className="py-2 px-2.5 border-r border-slate-200 min-w-[180px]">
                            Instructions In Bangla
                          </th>
                          <th className="py-2 px-2.5 border-r border-slate-200 min-w-[180px]">
                            Instructions In English
                          </th>
                          <th className="py-2 px-2 w-10 text-center">Del</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {formData.medications.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="py-6 text-center text-slate-500">
                              No medications added yet. Click{" "}
                              <button
                                type="button"
                                onClick={() => setMedicineLovRowIndex(-1)}
                                className="text-sky-700 font-bold hover:underline"
                              >
                                Medicine List (LOV)
                              </button>{" "}
                              to pick medicines from the catalog.
                            </td>
                          </tr>
                        ) : (
                          formData.medications.map((med, index) => (
                            <tr key={`${med.id}-${index}`} className="hover:bg-sky-50/40">
                              <td className="py-1.5 px-2 text-center font-mono font-bold bg-cyan-50/60 border-r border-slate-200 text-slate-800">
                                {index + 1}
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-200">
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={med.id || ""}
                                    onChange={(e) => handleMedChange(index, "id", e.target.value)}
                                    onDoubleClick={() => setMedicineLovRowIndex(index)}
                                    placeholder="I15050..."
                                    className="w-full px-2 py-1.5 rounded border border-cyan-300 bg-cyan-50/50 font-mono text-[11px] font-semibold text-slate-900"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setMedicineLovRowIndex(index)}
                                    className="p-1.5 rounded bg-sky-100 hover:bg-sky-200 text-sky-800 shrink-0"
                                    title="Open Medicine List (LOV)"
                                  >
                                    <Search className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-200">
                                <input
                                  type="text"
                                  value={med.name}
                                  onChange={(e) => handleMedChange(index, "name", e.target.value)}
                                  onDoubleClick={() => setMedicineLovRowIndex(index)}
                                  placeholder="Double-click or click search for Medicine List"
                                  className="w-full px-2 py-1.5 rounded border border-slate-200 bg-white font-semibold text-slate-900"
                                />
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-200">
                                <input
                                  type="text"
                                  value={med.strength ?? med.dosage ?? ""}
                                  onChange={(e) => {
                                    handleMedChange(index, "strength", e.target.value);
                                    handleMedChange(index, "dosage", e.target.value);
                                  }}
                                  placeholder="20 mg"
                                  className="w-full px-2 py-1.5 rounded border border-cyan-300 bg-cyan-50/50 text-center font-medium text-slate-900"
                                />
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-200">
                                <input
                                  type="number"
                                  min={1}
                                  value={med.quantity ?? 1}
                                  onChange={(e) =>
                                    handleMedChange(index, "quantity", Number(e.target.value) || 1)
                                  }
                                  className="w-full px-1.5 py-1.5 rounded border border-cyan-300 bg-cyan-50/50 text-center font-mono font-bold text-slate-900"
                                />
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-200">
                                <input
                                  type="text"
                                  value={med.duration || ""}
                                  onChange={(e) => handleMedChange(index, "duration", e.target.value)}
                                  placeholder="7 day's"
                                  className="w-full px-2 py-1.5 rounded border border-cyan-300 bg-cyan-50/50 text-center font-medium text-slate-900"
                                />
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-200">
                                <textarea
                                  rows={2}
                                  value={med.instructionsBn || ""}
                                  onChange={(e) =>
                                    handleMedChange(index, "instructionsBn", e.target.value)
                                  }
                                  placeholder="বাংলা নির্দেশনা..."
                                  className="w-full px-2 py-1 rounded border border-cyan-300 bg-cyan-50/40 text-slate-900 leading-snug"
                                />
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-200">
                                <textarea
                                  rows={2}
                                  value={med.instructions || med.frequency || ""}
                                  onChange={(e) => {
                                    handleMedChange(index, "instructions", e.target.value);
                                    handleMedChange(index, "frequency", e.target.value);
                                  }}
                                  placeholder="English instructions..."
                                  className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-slate-900 leading-snug"
                                />
                              </td>
                              <td className="py-1.5 px-1 text-center">
                                <button
                                  type="button"
                                  onClick={() => removeMedication(index)}
                                  className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded"
                                  title="Remove row"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Advice Section with Advice List LOV Popup (matching Screenshots 2 & 3) */}
                  <div className="border-2 border-indigo-200 rounded-xl overflow-hidden">
                    <div className="bg-slate-100 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-900 text-sm">Advice</span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900">
                          {selectedAdvicesForReport.length} Selected ({criteriaCategory.labelBn})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAdviceLovOpen(true)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs"
                        >
                          <List className="w-3.5 h-3.5" />
                          <span>Advice List (LOV)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => selectAllAdvices(true)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                        >
                          Auto-Select by Age
                        </button>
                        <button
                          type="button"
                          onClick={deselectAllAdvices}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="p-3 space-y-2 bg-white">
                      {selectedAdvicesForReport.length === 0 ? (
                        <div className="text-center py-5 text-slate-500">
                          No advice rows selected. Click{" "}
                          <button
                            type="button"
                            onClick={() => setAdviceLovOpen(true)}
                            className="text-emerald-700 font-bold hover:underline"
                          >
                            Advice List (LOV)
                          </button>{" "}
                          or{" "}
                          <button
                            type="button"
                            onClick={() => selectAllAdvices(true)}
                            className="text-indigo-700 font-bold hover:underline"
                          >
                            Auto-Select by Age
                          </button>
                          .
                        </div>
                      ) : (
                        selectedAdvicesForReport.map((adv, idx) => (
                          <div
                            key={adv.adviceId}
                            className="flex items-start gap-2 bg-cyan-50/70 border border-cyan-300 rounded-lg p-2"
                          >
                            <span className="font-mono font-bold text-[11px] text-cyan-950 bg-cyan-200/70 px-2 py-1 rounded shrink-0">
                              {idx + 1}. {adv.adviceId}
                            </span>
                            <div className="flex-1 space-y-1">
                              <input
                                type="text"
                                value={adv.adviceBangla}
                                onChange={(e) =>
                                  handleAdviceTextChange(adv.adviceId, e.target.value)
                                }
                                className="w-full px-2.5 py-1 rounded border border-cyan-200 bg-white text-slate-950 font-semibold text-xs"
                              />
                              <p className="text-[11px] text-slate-600 px-1">
                                {adv.adviceEnglish}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setAdviceLovOpen(true)}
                              className="p-1.5 rounded bg-white border border-slate-200 text-slate-600 hover:bg-sky-50 hover:text-sky-700 shrink-0"
                              title="Pick another advice from Advice List (LOV)"
                            >
                              <Search className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleAdviceSelection(adv.adviceId)}
                              className="p-1.5 rounded text-rose-500 hover:bg-rose-50 hover:text-rose-700 shrink-0"
                              title="Remove advice"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Additional Follow-up & Feeding Notes (Collapsible/Compact) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Feeding &amp; Nutritional Advice
                      </label>
                      <textarea
                        rows={2}
                        name="feedingAdvice"
                        value={formData.feedingAdvice || ""}
                        onChange={handleInputChange}
                        placeholder="EBF / EBM feeding instructions..."
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Emergency Danger Signs / Referral Note
                      </label>
                      <textarea
                        rows={2}
                        name="instructions"
                        value={formData.instructions}
                        onChange={handleInputChange}
                        placeholder="Emergency warning signs & follow-up instructions..."
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-800 mb-1">
                        Next Follow-up Appointment
                      </label>
                      <input
                        type="date"
                        name="followUpDate"
                        value={formData.followUpDate || ""}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 font-semibold text-slate-900"
                      />
                    </div>
                  </div>

                  {/* Bottom Signatories (Register / Consultant) + << Save Report Exit Bar */}
                  <div className="border-t-2 border-slate-200 pt-4 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
                      <div className="flex items-center gap-3">
                        <label className="font-bold text-slate-800 w-24 shrink-0 text-right">
                          Register
                        </label>
                        <input
                          type="text"
                          name="registerDoctor"
                          value={formData.registerDoctor || ""}
                          onChange={handleInputChange}
                          placeholder="Medical Officer / Registrar Name"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900 font-medium"
                        />
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="font-bold text-slate-800 w-24 shrink-0 text-right">
                          Consultant
                        </label>
                        <input
                          type="text"
                          name="consultantName"
                          value={formData.consultantName || ""}
                          onChange={handleInputChange}
                          placeholder="Consultant Neonatologist Name"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-sky-500 text-slate-900 font-semibold"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setActiveStep("step1")}
                        className="px-4 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 border-2 border-emerald-400 text-rose-700 font-black flex items-center gap-1.5"
                        title="Back to Step1"
                      >
                        <ChevronsLeft className="w-4 h-4" />
                        <span>Step1</span>
                      </button>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleSaveToOracle}
                          disabled={loading}
                          className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                        >
                          <Save className="w-4 h-4" />
                          <span>{loading ? "Saving..." : "Save"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSelectNav("rpt-discharge")}
                          className="px-5 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 border-2 border-emerald-400 text-slate-950 font-extrabold flex items-center gap-1.5"
                        >
                          <Printer className="w-4 h-4 text-emerald-800" />
                          <span>Report</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            window.location.href = "/";
                          }}
                          className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold shadow-sm"
                        >
                          Exit
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ============================================================== */
          /*         PATIENT SUMMARY REPORT (OFFICIAL PRINT PREVIEW)        */
          /* ============================================================== */
          <div className="space-y-4">
            <div className="no-print flex items-center justify-between bg-blue-50 border-2 border-blue-200 p-4 rounded-xl text-xs text-blue-950 shadow-sm">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-700 shrink-0" />
                <span>
                  <strong>Discharge Summary (NICU):</strong> Displays verified demographics, medications from{" "}
                  <code className="bg-blue-100 text-blue-900 px-1 py-0.5 rounded font-mono">IP_NICUPICUDISMEDICINE</code>, and age-categorized Bangla advices from{" "}
                  <code className="bg-blue-100 text-blue-900 px-1 py-0.5 rounded font-mono">IP_NICUADVICE</code>. Formatted with high-contrast medical bold styling for A4 paper printing.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectNav("tx-discharge")}
                  className="px-3.5 py-1.5 bg-white border border-blue-300 rounded-lg text-blue-900 font-bold hover:bg-blue-100 transition-colors"
                >
                  Back to Edit Form
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-1.5 bg-blue-800 hover:bg-blue-700 text-white rounded-lg font-bold shadow-sm flex items-center gap-1.5 transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Document</span>
                </button>
              </div>
            </div>

            {/* Official Medical Discharge Document */}
            <div className="print-container bg-white rounded-2xl border-2 border-blue-900/30 border-t-8 border-t-blue-800 shadow-2xl p-8 md:p-12 text-slate-900 max-w-5xl mx-auto">
              {/* Hospital Header */}
              <div className="border-b-2 border-blue-900 pb-5 mb-6">
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-12 h-12 rounded-xl bg-blue-900 text-white flex items-center justify-center font-black text-2xl shadow-md border border-blue-950 shrink-0">
                      ✚
                    </div>
                    <div>
                      <h1 className="text-2xl md:text-3xl font-black tracking-tight text-blue-950">
                        METROPOLITAN HOSPITAL &amp; RESEARCH CENTER
                      </h1>
                      <p className="text-xs font-black text-blue-800 uppercase tracking-widest mt-0.5">
                        DEPARTMENT OF NEONATOLOGY &amp; INPATIENT PEDIATRICS
                      </p>
                      <p className="text-[11px] text-slate-600 font-medium mt-0.5">
                        Hospital Road, Dhaka • Emergency NICU Helpline: <span className="font-bold text-blue-900">+880 1711-000000</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right border-l-2 border-blue-300 pl-4 bg-blue-50/70 p-2.5 rounded-lg border border-blue-200">
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-900 block">
                      Discharge Summary (NICU)
                    </span>
                    <span className="font-mono text-base font-black text-blue-950 block">
                      {formData.admissionId}
                    </span>
                    <span className="text-[11px] font-bold text-slate-700 block mt-0.5">
                      Date: <span className="font-mono text-slate-900">{formData.dischargeDate}</span>
                    </span>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t-2 border-blue-200 flex justify-center">
                  <span className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white px-8 py-2 rounded-lg text-sm md:text-base font-black uppercase tracking-widest shadow-md border-2 border-blue-950">
                    Discharge Summary (NICU)
                  </span>
                </div>
              </div>

              {/* Patient Identification Grid */}
              <div className="border-2 border-blue-300/80 rounded-xl p-4 mb-6 bg-gradient-to-br from-blue-50/60 via-slate-50 to-teal-50/30 text-xs shadow-xs">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-y-3 gap-x-4">
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Patient Name:</span>
                    <span className="font-extrabold text-blue-950 text-sm">{formData.patientName}</span>
                  </div>
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Admission / Reg No:</span>
                    <span className="font-mono font-bold text-blue-950 bg-white/90 px-2 py-0.5 rounded border border-blue-200 inline-block">
                      {formData.admissionId} {formData.regNo ? `(${formData.regNo})` : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Birth Age &amp; Category:</span>
                    <span className="font-bold text-slate-900">
                      {formData.age} • <span className="font-extrabold text-indigo-900 bg-indigo-100 px-1.5 py-0.5 rounded border border-indigo-200">({criteriaCategory.labelBn})</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Gender &amp; Blood Group:</span>
                    <span className="font-bold text-slate-900">
                      {formData.gender} • <span className="font-black text-rose-800 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">{formData.bloodGroup}</span>
                    </span>
                  </div>

                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Parents / Guardian:</span>
                    <span className="font-bold text-slate-900">
                      {formData.guardianName || `${formData.motherName || ""} / ${formData.fatherName || ""}`}
                    </span>
                  </div>
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Bed / Ward Location:</span>
                    <span className="font-bold text-slate-900">
                      {formData.bedName || formData.bedNo} ({formData.wardName || "NICU"})
                    </span>
                  </div>
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Admission Date:</span>
                    <span className="font-bold text-slate-900">{formData.admissionDate}</span>
                  </div>
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Discharge Date:</span>
                    <span className="font-black text-blue-950 bg-white/90 px-2 py-0.5 rounded border border-blue-200 inline-block">{formData.dischargeDate}</span>
                  </div>

                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">OFC (Adm / D/C):</span>
                    <span className="font-bold text-slate-900">
                      {formData.ofcAdm ? `${formData.ofcAdm} cm` : "N/A"} /{" "}
                      {formData.ofcDc ? `${formData.ofcDc} cm` : "N/A"}
                    </span>
                  </div>
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Birth / Discharge Wt.:</span>
                    <span className="font-bold text-slate-900">
                      {formData.birthWeight ? `${formData.birthWeight} Kg` : "N/A"} →{" "}
                      <span className="font-black text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-300">
                        {formData.dischargeWeight ? `${formData.dischargeWeight} Kg` : "N/A"}
                      </span>
                    </span>
                  </div>
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Delivery Date &amp; Hour:</span>
                    <span className="font-bold text-slate-900">
                      {formData.deliveryDate || "N/A"} {formData.deliveryHour ? `(${formData.deliveryHour})` : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Age Comments / Address:</span>
                    <span className="font-bold text-slate-900">
                      {formData.ageComments || formData.age} • {formData.address || "Not Available"}
                    </span>
                  </div>
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Admitting Doctor:</span>
                    <span className="font-bold text-slate-900">{formData.admittingDoctor || "—"}</span>
                  </div>
                  <div>
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Discharge Type &amp; Note:</span>
                    <span className="font-bold text-slate-900">
                      {formData.dischargeType || formData.conditionAtDischarge}
                      {formData.dischargeNote ? ` — ${formData.dischargeNote}` : ""}
                    </span>
                  </div>
                  <div className="md:col-span-2">
                    <span className="text-blue-900 font-black uppercase tracking-wider text-[10px] block">Consultant By:</span>
                    <span className="font-extrabold text-blue-950">{formData.consultantName}</span>
                  </div>
                </div>
              </div>

              {/* Clinical Diagnoses & Management */}
              <div className="space-y-4 text-xs mb-6">
                <div>
                  <h3 className="font-black uppercase tracking-wide text-blue-950 border-b-2 border-blue-800 pb-1.5 mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-700"></span>
                      <span>Clinical Diagnosis</span>
                    </span>
                    <span className="text-[11px] font-black text-white bg-emerald-700 px-3 py-0.5 rounded-full shadow-xs border border-emerald-800">
                      Condition: {formData.conditionAtDischarge}
                    </span>
                  </h3>
                  <div className="bg-blue-50/50 border-l-4 border-l-blue-800 border-y border-r border-blue-100 p-3 rounded-r-lg">
                    <p className="font-black text-blue-950 text-sm leading-snug">
                      {formData.primaryDiagnosis}
                    </p>
                    {formData.secondaryDiagnosis && (
                      <p className="text-slate-700 mt-2 font-medium">
                        <strong className="text-blue-900 font-bold">Secondary Diagnoses:</strong> {formData.secondaryDiagnosis}
                      </p>
                    )}
                  </div>
                </div>

                {/* Hospital Course */}
                <div>
                  <h3 className="font-black uppercase tracking-wide text-blue-950 border-b-2 border-blue-800 pb-1.5 mb-2 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-700"></span>
                    <span>Hospital Course &amp; Management</span>
                  </h3>
                  <div className="bg-slate-50 border border-slate-300 p-3.5 rounded-lg">
                    <p className="text-slate-900 font-medium leading-relaxed whitespace-pre-line text-[11.5px]">
                      {formData.hospitalCourse}
                    </p>
                  </div>
                </div>

                {/* Investigations */}
                {formData.investigationSummary && (
                  <div>
                    <h3 className="font-black uppercase tracking-wide text-blue-950 border-b-2 border-blue-800 pb-1.5 mb-2 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-teal-700"></span>
                      <span>Key Investigations &amp; Diagnostic Findings</span>
                    </h3>
                    <p className="text-slate-900 leading-relaxed font-mono font-medium text-[11px] bg-teal-50/40 p-3 rounded-lg border-2 border-teal-200">
                      {formData.investigationSummary}
                    </p>
                  </div>
                )}
              </div>

              {/* Medications on Discharge (IP_NICUPICUDISMEDICINE) */}
              <div className="mb-6 print-break-inside-avoid">
                <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white px-4 py-2 rounded-t-xl flex items-center justify-between border-t-2 border-x-2 border-blue-950">
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg font-serif italic font-black text-amber-300">Rx</span>
                    <span className="font-black uppercase tracking-wider text-xs md:text-sm">Discharge Medications</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-blue-800/80 text-blue-100 px-2 py-0.5 rounded border border-blue-700">
                    Synced from IP_NICUPICUDISMEDICINE
                  </span>
                </div>

                {formData.medications.length > 0 ? (
                  <table className="w-full text-left text-xs border-2 border-t-0 border-blue-900 rounded-b-xl overflow-hidden shadow-xs">
                    <thead className="bg-blue-100/80 border-b-2 border-blue-300">
                      <tr>
                        <th className="py-2 px-2.5 font-black text-blue-950 border-r border-blue-200 w-8">SL</th>
                        <th className="py-2 px-2.5 font-black text-blue-950 border-r border-blue-200">Medicine No</th>
                        <th className="py-2 px-2.5 font-black text-blue-950 border-r border-blue-200">Medicine Name</th>
                        <th className="py-2 px-2.5 font-black text-blue-950 border-r border-blue-200">Strength</th>
                        <th className="py-2 px-2.5 font-black text-blue-950 border-r border-blue-200 text-center">Qty.</th>
                        <th className="py-2 px-2.5 font-black text-blue-950 border-r border-blue-200">Duration</th>
                        <th className="py-2 px-2.5 font-black text-blue-950 border-r border-blue-200">Instructions (Bangla)</th>
                        <th className="py-2 px-2.5 font-black text-blue-950">Instructions (English)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-blue-100 bg-white">
                      {formData.medications.map((med, idx) => (
                        <tr key={`${med.id}-${idx}`} className={idx % 2 === 0 ? "bg-white" : "bg-blue-50/30"}>
                          <td className="py-2 px-2.5 font-mono font-bold text-blue-800 border-r border-blue-100">{idx + 1}</td>
                          <td className="py-2 px-2.5 font-mono text-[11px] font-bold text-slate-700 border-r border-blue-100">{med.id || "—"}</td>
                          <td className="py-2 px-2.5 font-extrabold text-blue-950 border-r border-blue-100">{med.name}</td>
                          <td className="py-2 px-2.5 font-bold text-slate-900 border-r border-blue-100">{med.strength || med.dosage || "—"}</td>
                          <td className="py-2 px-2.5 font-mono font-bold text-center text-slate-900 border-r border-blue-100">{med.quantity ?? 1}</td>
                          <td className="py-2 px-2.5 font-bold text-slate-800 border-r border-blue-100">{med.duration || "—"}</td>
                          <td className="py-2 px-2.5 text-slate-900 font-semibold text-[11px] border-r border-blue-100">
                            {med.instructionsBn || "—"}
                          </td>
                          <td className="py-2 px-2.5 text-slate-800 font-medium text-[11px]">
                            {med.instructions || med.frequency || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-4 border-2 border-t-0 border-blue-900 rounded-b-xl bg-slate-50 text-xs text-slate-500 italic">
                    No discharge medications prescribed.
                  </div>
                )}
              </div>

              {/* ⭐ BANGLA ADVICE SECTION (IP_NICUADVICE based on patient birth age criteria) */}
              <div className="mb-6 print-break-inside-avoid border-2 border-indigo-900 rounded-xl overflow-hidden bg-gradient-to-br from-indigo-50/40 via-white to-purple-50/30 shadow-xs">
                <div className="bg-gradient-to-r from-indigo-950 via-indigo-900 to-purple-950 text-white px-4 py-2.5 flex items-center justify-between border-b-2 border-indigo-900">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-amber-400"></span>
                    <h3 className="font-black text-xs md:text-sm uppercase tracking-wide">
                      বাংলা স্বাস্থ্য ও চিকিৎসা পরামর্শ (Care Advices Based on Birth Age Criteria)
                    </h3>
                  </div>
                  <span className="text-[11px] font-black bg-white text-indigo-950 px-3 py-0.5 rounded shadow-sm border border-indigo-200">
                    {criteriaCategory.labelBn}
                  </span>
                </div>

                <div className="p-4">
                  {selectedAdvicesForReport.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">
                      No advices selected. Please return to edit form to select age-appropriate advices.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {selectedAdvicesForReport.map((adv, index) => (
                        <div
                          key={adv.adviceId}
                          className="flex items-start gap-3 bg-white p-3 rounded-lg border-2 border-indigo-200/90 shadow-2xs hover:border-indigo-400 transition-colors"
                        >
                          <span className="font-mono text-[11px] font-black px-2 py-0.5 rounded bg-indigo-900 text-white shrink-0 shadow-2xs">
                            {adv.adviceId}
                          </span>

                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-extrabold text-indigo-900 bg-indigo-100 px-2 py-0.5 rounded border border-indigo-300">
                                {adv.categoryLabelBn || adv.categoryLabelEn}
                              </span>
                              {adv.isRecommended && (
                                <span className="text-[9px] font-black text-emerald-900 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-300">
                                  ✓ বয়স উপযোগী পরামর্শ
                                </span>
                              )}
                            </div>

                            {/* Bangla Unicode Advice Text */}
                            <p className="text-sm font-black text-slate-950 mt-1 leading-snug">
                              {adv.adviceBangla}
                            </p>

                            {/* English Advice Translation Subtext */}
                            <p className="text-[11px] text-slate-700 mt-0.5 leading-relaxed italic font-medium">
                              {adv.adviceEnglish}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Feeding Advice & Discharge Instructions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs mb-8 print-break-inside-avoid">
                <div className="border-2 border-teal-600 rounded-xl overflow-hidden bg-teal-50/30 shadow-xs">
                  <div className="bg-teal-800 text-white px-3.5 py-1.5 font-black uppercase tracking-wide flex items-center gap-2 border-b-2 border-teal-900">
                    <span className="w-2 h-2 rounded-full bg-teal-300"></span>
                    <h4>Feeding &amp; Neonatal Nutrition</h4>
                  </div>
                  <div className="p-3.5">
                    <p className="text-teal-950 font-medium whitespace-pre-line leading-relaxed text-[11.5px]">
                      {formData.feedingAdvice || "Follow regular pediatric feeding schedule."}
                    </p>
                  </div>
                </div>

                <div className="border-2 border-rose-600 rounded-xl overflow-hidden bg-rose-50/50 shadow-xs">
                  <div className="bg-rose-700 text-white px-3.5 py-1.5 font-black uppercase tracking-wide flex items-center gap-2 border-b-2 border-rose-800">
                    <AlertTriangle className="w-3.5 h-3.5 text-white animate-pulse" />
                    <h4>Emergency Danger Signs &amp; Precautions</h4>
                  </div>
                  <div className="p-3.5">
                    <p className="text-rose-950 font-bold whitespace-pre-line leading-relaxed text-[11.5px]">
                      {formData.instructions}
                    </p>
                  </div>
                </div>
              </div>

              {/* Follow-up & Signatures */}
              <div className="border-t-2 border-blue-900 pt-5 print-break-inside-avoid text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-10">
                  <div className="bg-blue-50/90 border-2 border-blue-300 p-3.5 rounded-xl">
                    <span className="text-blue-900 uppercase font-black text-[10px] tracking-wider block">
                      Next Follow-Up Appointment:
                    </span>
                    <span className="font-black text-blue-950 text-sm block mt-0.5">
                      {formData.followUpDate || "7 Days from discharge"} at Neonatology OPD
                    </span>
                  </div>
                  <div className="bg-rose-50/90 border-2 border-rose-300 p-3.5 rounded-xl sm:text-right">
                    <span className="text-rose-900 uppercase font-black text-[10px] tracking-wider block">
                      Emergency NICU Helpline:
                    </span>
                    <span className="font-mono font-black text-rose-950 text-sm block mt-0.5">
                      {formData.emergencyContact || "+880 1711-000000"}
                    </span>
                  </div>
                </div>

                {/* Doctor Signatures Lines */}
                <div className="grid grid-cols-3 gap-8 pt-8 text-center text-xs">
                  <div>
                    <div className="border-t-2 border-slate-700 w-40 mx-auto mb-1.5"></div>
                    <span className="font-bold text-slate-900 block">
                      {formData.admittingDoctor || "Admitting Doctor"}
                    </span>
                    <span className="text-[10px] text-slate-600 font-medium">Admitting Doctor</span>
                  </div>

                  <div>
                    <div className="border-t-2 border-slate-700 w-40 mx-auto mb-1.5"></div>
                    <span className="font-bold text-slate-900 block">
                      {formData.registerDoctor || "Senior Registrar"}
                    </span>
                    <span className="text-[10px] text-slate-600 font-medium">Register / Medical Officer</span>
                  </div>

                  <div>
                    <div className="border-t-2 border-blue-900 w-44 mx-auto mb-1.5"></div>
                    <span className="font-black text-blue-950 block">{formData.consultantName}</span>
                    <span className="text-[10px] text-blue-800 font-bold">Consultant By &amp; Seal</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
          </>
        )}
        </main>
      </div>

      {/* Register & Admit New Patient Modal */}
      {showAdmitModal && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UserPlus className="w-5 h-5" />
                <div>
                  <h3 className="text-sm font-bold">Register &amp; Admit New Inpatient</h3>
                  <p className="text-[11px] text-emerald-100">
                    Saves into OP_REGISTRATION, IP_ADMISSION &amp; IP_BED — immediately searchable for auto-fill
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdmitModal(false)}
                className="p-1 rounded-lg hover:bg-white/20 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRegisterAndAdmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="flex items-center justify-between font-semibold text-slate-700 mb-1">
                    <span>Admission No (IP_ADMISSION)</span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                      Auto (prc_build_pk)
                    </span>
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-generated if empty (A...)"
                    value={newAdmissionForm.admissionId}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, admissionId: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="flex items-center justify-between font-semibold text-slate-700 mb-1">
                    <span>Registration No (OP_REGISTRATION)</span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                      Auto (prc_build_pk)
                    </span>
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-generated if empty (R...)"
                    value={newAdmissionForm.regNo}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, regNo: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Patient Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Baby of Ayesha"
                    value={newAdmissionForm.patientName}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, patientName: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Mother&apos;s Name (MNAME)
                  </label>
                  <input
                    type="text"
                    placeholder="Mother's Name"
                    value={newAdmissionForm.motherName}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, motherName: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Father&apos;s Name (FNAME)
                  </label>
                  <input
                    type="text"
                    placeholder="Father's Name"
                    value={newAdmissionForm.fatherName}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, fatherName: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Date of Birth (DOB)
                  </label>
                  <input
                    type="date"
                    value={newAdmissionForm.dob}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, dob: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Age / Gestation
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 4 Days / 25 Years"
                    value={newAdmissionForm.age}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, age: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Gender</label>
                  <select
                    value={newAdmissionForm.gender}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({
                        ...p,
                        gender: e.target.value as "Male" | "Female" | "Other",
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 bg-white"
                  >
                    <option value="Male">Male (M)</option>
                    <option value="Female">Female (F)</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Blood Group</label>
                  <input
                    type="text"
                    placeholder="e.g. O+"
                    value={newAdmissionForm.bloodGroup}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, bloodGroup: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Birth / Admission Weight (kg)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 2.6 kg"
                    value={newAdmissionForm.birthWeight}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, birthWeight: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Bed / Cabin No (IP_BED)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. BED-NICU-04"
                    value={newAdmissionForm.bedNo}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, bedNo: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Admission Date
                  </label>
                  <input
                    type="date"
                    value={newAdmissionForm.admissionDate}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, admissionDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Ward / Unit
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. NICU / PICU / Medicine"
                    value={newAdmissionForm.wardName}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, wardName: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Attending Consultant
                  </label>
                  <input
                    type="text"
                    placeholder="Doctor Name"
                    value={newAdmissionForm.consultantName}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, consultantName: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Guardian Mobile / Phone
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. +8801711-000000"
                    value={newAdmissionForm.emergencyContact}
                    onChange={(e) =>
                      setNewAdmissionForm((p) => ({ ...p, emergencyContact: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAdmitModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={admitting}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-sm disabled:opacity-50"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{admitting ? "Registering..." : "Register, Admit & Auto-Fill"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* LOV Modals: Medicine List & Advice List */}
      <MedicineLovModal
        open={medicineLovRowIndex !== null}
        onClose={() => setMedicineLovRowIndex(null)}
        onSelect={handleSelectMedicineFromLov}
      />

      <AdviceLovModal
        open={adviceLovOpen}
        onClose={() => setAdviceLovOpen(false)}
        onSelect={handleSelectAdviceFromLov}
      />
    </div>
  );
}
