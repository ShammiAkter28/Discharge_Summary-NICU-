export interface MedicationItem {
  id: string;
  name: string;
  dosage: string;
  frequency: string; // e.g. "TDS (Every 8 hours)", "OD (Once daily)"
  duration: string;  // e.g. "7 Days", "1 Month"
  instructions: string; // e.g. "After feed", "Before sleep"
  instructionsBn?: string; // Optional Bengali instructions
  strength?: string;
  uom?: string;
  quantity?: number;
}

export interface NicuAdviceItem {
  adviceId: string;
  adviceType: "G" | "D" | string;
  adviceEnglish: string;
  adviceBangla: string; // Unicode Bengali
  adviceBanglaRaw?: string; // Stored DB Bijoy
  minAgeDays?: number;
  maxAgeDays?: number;
  categoryLabelEn?: string;
  categoryLabelBn?: string;
  isRecommended?: boolean;
  selected?: boolean;
}

export interface DischargeSummary {
  id?: string;
  admissionId: string;
  regNo?: string; // HN (Hospital / Registration No)
  patientName: string;
  guardianName?: string;
  fatherName?: string;
  motherName?: string;
  nationalId?: string;
  address?: string;
  motherGender?: string;
  motherBloodGroup?: string;
  dob?: string;
  calculatedAgeDays?: number;
  birthAgeCriteriaCategory?: string;
  age: string;
  ageComments?: string; // Step2 "* Age Comments"
  gender: "Male" | "Female" | "Other";
  childGender?: string;
  bloodGroup: string;
  childBloodGroup?: string;
  bedNo: string;
  bedName?: string;
  wardName?: string;
  department: string;
  admittingDoctor?: string;
  consultantName: string; // Consultant By / Primary Consultant
  registerDoctor?: string; // Step2 Register / Medical Officer
  admissionDate: string;
  dischargeDate: string;
  dischargeType?: string;
  dischargeNote?: string;
  deliveryDate?: string;
  deliveryHour?: string;

  // Clinical
  chiefComplaint?: string;
  primaryDiagnosis: string; // Diagnosis
  secondaryDiagnosis?: string; // Case Summary
  birthWeight?: string;
  dischargeWeight?: string;
  ofcAdm?: number | string;
  ofcDc?: number | string;

  hospitalCourse: string; // Treatment In Hospital
  investigationSummary?: string; // Investigation Done
  conditionAtDischarge: "Stable / Improved" | "Cured" | "Referred / Transferred" | "Discharged on Request (DORB)";

  // Feeding & Care
  feedingAdvice?: string;
  instructions: string;
  followUpDate?: string;
  emergencyContact?: string;

  // Medications (synced with IP_NICUPICUDISMEDICINE)
  medications: MedicationItem[];

  // Advices (synced with IP_NICUADVICE & IP_NICUADVICE_ASSIGN)
  advices?: NicuAdviceItem[];

  // Metadata
  hasDischargeRecord?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdmittedPatientListItem {
  ADMISSION_NO: string;
  REG_NO: string;
  PATIENT_NAME: string;
  MOTHER_NAME?: string;
  FATHER_NAME?: string;
  PAT_AGE?: string;
  DOB?: string;
  GENDER?: string;
  BLOOD_GROUP?: string;
  BIRTH_WEIGHT?: string | number | null;
  DIAGNOSIS?: string;
  BED_NO?: string;
  BED_NAME?: string;
  WARD_NO?: string;
  ADMISSION_DATE?: string;
  DISCHARGE_DATE?: string | null;
  PRIMARY_DOCTOR?: string;
  PAT_MOBILE?: string;
  HAS_DISCHARGE?: boolean;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  source?: "oracle" | "postgres" | "offline" | "mock" | "fallback";
  providerLabel?: string;
  error?: string;
  rowCount?: number;
}
