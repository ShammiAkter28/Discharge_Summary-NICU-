// Helper module for Device verification and OTP management

export interface UserContact {
  email: string;
  phone: string;
  maskedEmail: string;
  maskedPhone: string;
}

// In-memory OTP storage: username -> OTP entry
interface OtpEntry {
  code: string;
  method: "email" | "phone";
  destination: string;
  expiresAt: number;
  attempts: number;
}

// Attach to globalThis to ensure persistent singleton across Next.js route bundles
const globalForAuth = globalThis as unknown as {
  otpStore?: Map<string, OtpEntry>;
  verifiedDevices?: Set<string>;
};

const otpStore: Map<string, OtpEntry> = globalForAuth.otpStore || new Map<string, OtpEntry>();
const verifiedDevices: Set<string> = globalForAuth.verifiedDevices || new Set<string>();

if (process.env.NODE_ENV !== "production") {
  globalForAuth.otpStore = otpStore;
  globalForAuth.verifiedDevices = verifiedDevices;
}

/**
 * Mask an email address (e.g. shammiakter2885@gmail.com -> sh****85@gmail.com)
 */
export function maskEmail(email: string): string {
  const parts = email.split("@");
  if (parts.length !== 2) return email;
  const [user, domain] = parts;
  if (user.length <= 4) {
    return `${user[0]}***@${domain}`;
  }
  return `${user.slice(0, 2)}****${user.slice(-2)}@${domain}`;
}

/**
 * Mask a phone number (e.g. +8801712342885 -> +880 17****2885)
 */
export function maskPhone(phone: string): string {
  const cleaned = phone.replace(/\s+/g, "");
  if (cleaned.length <= 6) return phone;
  return `${cleaned.slice(0, 6)}****${cleaned.slice(-4)}`;
}

/**
 * Retrieve user contact details for 2FA OTP verification
 */
export function getUserContacts(username: string): UserContact {
  const lower = username.toLowerCase().trim();

  // Primary user contacts configured for the hospital NICU system
  if (lower === "admin" || lower === "shammi") {
    const email = "shammiakter2885@gmail.com";
    const phone = "+8801712342885";
    return {
      email,
      phone,
      maskedEmail: maskEmail(email),
      maskedPhone: maskPhone(phone),
    };
  }

  // Fallback pattern for any other DB registered user
  const email = `${lower}@hospital-emr.org`;
  const phone = "+8801819001234";
  return {
    email,
    phone,
    maskedEmail: maskEmail(email),
    maskedPhone: maskPhone(phone),
  };
}

/**
 * Check if a device is already marked as verified active device for this user
 */
export function isDeviceVerified(username: string, deviceId: string | null | undefined): boolean {
  if (!deviceId) return false;
  return verifiedDevices.has(`${username.toLowerCase()}:${deviceId}`);
}

/**
 * Mark a device as verified active device
 */
export function markDeviceVerified(username: string, deviceId: string): void {
  if (!deviceId) return;
  verifiedDevices.add(`${username.toLowerCase()}:${deviceId}`);
}

/**
 * Generate a new 6-digit numeric OTP code and store it with 5-minute validity
 */
export function generateOtp(username: string, method: "email" | "phone"): { code: string; destination: string; maskedDestination: string } {
  const contacts = getUserContacts(username);
  const destination = method === "email" ? contacts.email : contacts.phone;
  const maskedDestination = method === "email" ? contacts.maskedEmail : contacts.maskedPhone;

  // Generate 6-digit numeric code
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes

  otpStore.set(username.toLowerCase(), {
    code,
    method,
    destination,
    expiresAt,
    attempts: 0,
  });

  return { code, destination, maskedDestination };
}

/**
 * Validate submitted OTP code
 */
export function verifyOtp(username: string, inputCode: string): { valid: boolean; error?: string } {
  const entry = otpStore.get(username.toLowerCase());

  if (!entry) {
    return { valid: false, error: "No OTP was requested or it has expired. Please request a new OTP." };
  }

  if (Date.now() > entry.expiresAt) {
    otpStore.delete(username.toLowerCase());
    return { valid: false, error: "The OTP code has expired. Please request a new one." };
  }

  entry.attempts += 1;
  if (entry.attempts > 5) {
    otpStore.delete(username.toLowerCase());
    return { valid: false, error: "Too many failed attempts. Please request a fresh OTP." };
  }

  if (entry.code !== inputCode.trim()) {
    return { valid: false, error: "Invalid OTP code. Please verify the code and try again." };
  }

  // OTP verified successfully - consume it
  otpStore.delete(username.toLowerCase());
  return { valid: true };
}
