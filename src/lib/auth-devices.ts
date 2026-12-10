// Helper module for Device verification and OTP management
import crypto from "crypto";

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

globalForAuth.otpStore = otpStore;
globalForAuth.verifiedDevices = verifiedDevices;

function getOtpSigningKey(): Buffer {
  const rawSecret =
    process.env.OTP_SECRET ||
    process.env.DATABASE_URL ||
    "nicu-discharge-emr-otp-signing-key";
  return crypto.createHash("sha256").update(rawSecret).digest();
}

/**
 * Create a stateless HMAC-signed OTP challenge token (for serverless hosts like Vercel/Netlify)
 */
export function createSignedOtpToken(username: string, code: string, expiresAt: number): string {
  const payload = Buffer.from(
    JSON.stringify({
      u: username.toLowerCase().trim(),
      c: code.trim(),
      e: expiresAt,
    })
  ).toString("base64url");

  const sig = crypto.createHmac("sha256", getOtpSigningKey()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

/**
 * Verify a stateless HMAC-signed OTP challenge token
 */
export function verifySignedOtpToken(
  token: string | undefined,
  username: string,
  inputCode: string
): { valid: boolean; error?: string } | null {
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false, error: "Invalid OTP session. Please request a new OTP." };
  }

  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getOtpSigningKey())
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, error: "Invalid OTP session. Please request a new OTP." };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      u: string;
      c: string;
      e: number;
    };

    if (parsed.u !== username.toLowerCase().trim()) {
      return { valid: false, error: "OTP does not match this user. Please request a new OTP." };
    }
    if (Date.now() > parsed.e) {
      return { valid: false, error: "The OTP code has expired. Please request a new one." };
    }
    if (parsed.c !== inputCode.trim()) {
      return { valid: false, error: "Invalid OTP code. Please verify the code and try again." };
    }
    return { valid: true };
  } catch {
    return { valid: false, error: "Invalid OTP session. Please request a new OTP." };
  }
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
export function generateOtp(
  username: string,
  method: "email" | "phone"
): { code: string; destination: string; maskedDestination: string; expiresAt: number } {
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

  return { code, destination, maskedDestination, expiresAt };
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
