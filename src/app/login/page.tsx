"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Lock,
  User,
  Activity,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  Database,
  Mail,
  Smartphone,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  Laptop,
  Sparkles,
  Sun,
  Trees,
  Wind,
  Image as ImageIcon,
} from "lucide-react";

type LoginStep = "credentials" | "select-method" | "enter-otp" | "success";

interface Contacts {
  maskedEmail: string;
  maskedPhone: string;
}

export default function LoginPage() {
  const router = useRouter();

  // Form states
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Nature background scenes: children running to mother on green grass & open sky
  const natureThemes = [
    {
      url: "/images/nature-children-1.jpg",
      title: "Children Running on Fresh Green Grass",
      subtitle: "Basking in fresh air and bright open skies 🌿☀️",
    },
    {
      url: "/images/nature-children-5.jpg",
      title: "Children Running to Mother in Open Nature",
      subtitle: "The joy of healthy childhood & safe homecoming 💚",
    },
    {
      url: "/images/nature-children-2.jpg",
      title: "Three Children Running Across Green Meadow",
      subtitle: "Fresh mountain air under a wide open sky 🌤️",
    },
    {
      url: "/images/nature-children-3.jpg",
      title: "Happy Kids Running Freely in Green Fields",
      subtitle: "Celebrating healthy growth & new beginnings 🌻",
    },
  ];
  const [themeIdx, setThemeIdx] = useState<number>(0);

  // Device & OTP states
  const [step, setStep] = useState<LoginStep>("credentials");
  const [deviceId, setDeviceId] = useState<string>("");
  const [contacts, setContacts] = useState<Contacts>({
    maskedEmail: "sh****85@gmail.com",
    maskedPhone: "+880 17****2885",
  });
  const [selectedMethod, setSelectedMethod] = useState<"email" | "phone">("email");
  const [otpCode, setOtpCode] = useState("");
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [trustDevice, setTrustDevice] = useState(true);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Initialize or fetch stable device ID
  useEffect(() => {
    let id = localStorage.getItem("emr_device_id");
    if (!id) {
      id = "dev_" + Math.random().toString(36).substring(2, 10) + "_" + Date.now().toString(36);
      localStorage.setItem("emr_device_id", id);
    }
    setDeviceId(id);
  }, []);

  // Handle Resend Cooldown Timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const getRedirectUrl = () => {
    const params = new URLSearchParams(window.location.search);
    return params.get("redirect") || "/discharge";
  };

  // 1. Submit Username & Password
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          deviceId,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || "Authentication failed. Please verify credentials.");
        return;
      }

      // Check if First-Time Device requires OTP
      if (data.requireOtp) {
        if (data.contacts) {
          setContacts(data.contacts);
        }
        setStep("select-method");
        setSuccessMsg(
          "First-time device login detected. Please choose Email or Phone to receive your OTP."
        );
      } else {
        // Known device -> Direct success
        setStep("success");
        setTimeout(() => {
          router.push(getRedirectUrl());
          router.refresh();
        }, 800);
      }
    } catch (err: any) {
      setError(`Network error: ${err.message || "Failed to reach server"}`);
    } finally {
      setLoading(false);
    }
  };

  // 2. Request OTP via Selected Method (Email or Phone)
  const handleSendOtp = async (methodToUse = selectedMethod) => {
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          method: methodToUse,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || "Failed to send OTP code.");
        return;
      }

      if (data.demoOtpCode) {
        setDemoOtp(data.demoOtpCode);
      }

      setStep("enter-otp");
      setResendCooldown(60);
      setSuccessMsg(`A 6-digit OTP has been sent via ${methodToUse === "email" ? "Email" : "SMS Phone"}.`);
    } catch (err: any) {
      setError(`Failed to send OTP: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 3. Verify OTP Code and Register Active Device
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.trim().length !== 6) {
      setError("Please enter the complete 6-digit OTP code.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          otp: otpCode.trim(),
          deviceId,
          trustDevice,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || "Invalid OTP code. Please check and try again.");
        return;
      }

      // Mark local storage as trusted device
      if (trustDevice) {
        localStorage.setItem(`emr_device_trusted_${username.toLowerCase()}`, "true");
      }

      setStep("success");
      setSuccessMsg("Active device verified successfully! Redirecting...");

      setTimeout(() => {
        router.push(getRedirectUrl());
        router.refresh();
      }, 900);
    } catch (err: any) {
      setError(`Verification error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const fillAdminCredentials = () => {
    setUsername("admin");
    setPassword("admin");
    setError(null);
  };

  const handleResetDevice = () => {
    const newId = "dev_" + Math.random().toString(36).substring(2, 10) + "_" + Date.now().toString(36);
    localStorage.setItem("emr_device_id", newId);
    setDeviceId(newId);
    localStorage.removeItem(`emr_device_trusted_${username.toLowerCase()}`);
    document.cookie = `emr_device_trusted_${username.toLowerCase()}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
    setStep("credentials");
    setOtpCode("");
    setDemoOtp(null);
    setSuccessMsg("Device reset to unverified (simulates new first-time device).");
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-center items-center p-4 relative overflow-hidden font-sans bg-cover bg-center bg-no-repeat transition-all duration-1000"
      style={{
        backgroundImage: `url('${natureThemes[themeIdx].url}')`,
      }}
    >
      {/* Fresh Air & Green Nature Semi-Transparent Radiant Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/80 via-slate-900/40 to-sky-950/50 backdrop-blur-[1px]" />

      {/* Floating Gentle Sunlight & Nature Glows */}
      <div className="absolute top-1/10 right-1/4 w-96 h-96 bg-amber-300/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/6 left-1/5 w-96 h-96 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none" />

      {/* Floating Fresh Nature Badges (Visible on larger screens) */}
      <div className="hidden lg:flex absolute top-8 left-8 items-center gap-3 px-4 py-2.5 rounded-2xl bg-black/25 backdrop-blur-md border border-white/20 text-white shadow-xl animate-in fade-in slide-in-from-top-4 duration-500">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-400 to-teal-300 flex items-center justify-center text-emerald-950 shadow-inner font-bold text-lg">
          🌱
        </div>
        <div>
          <div className="text-xs font-bold flex items-center gap-1.5">
            <span>NICU Discharge & Safe Homecoming</span>
            <span className="text-[10px] bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 px-2 py-0.5 rounded-full font-medium">
              Growing Healthy
            </span>
          </div>
          <div className="text-[11px] text-emerald-100/80">
            {natureThemes[themeIdx].subtitle}
          </div>
        </div>
      </div>

      <div className="hidden lg:flex absolute bottom-8 right-8 items-center gap-3 px-4 py-2.5 rounded-2xl bg-black/25 backdrop-blur-md border border-white/20 text-white shadow-xl animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-400 to-teal-400 flex items-center justify-center text-sky-950 shadow-inner font-bold text-lg">
          ☀️
        </div>
        <div>
          <div className="text-xs font-bold">Metropolitan Hospital & Research</div>
          <div className="text-[11px] text-sky-100/80">
            Neonatal & Pediatric Intensive Care (NICU/PICU)
          </div>
        </div>
      </div>

      {/* Login Card / Modal */}
      <div className="w-full max-w-md bg-white/95 backdrop-blur-2xl rounded-3xl shadow-[0_25px_60px_rgba(0,0,0,0.35)] border border-white/70 overflow-hidden relative z-10 transition-all duration-300">
        {/* Card Header with Fresh Green Grass & Open Sky Gradient */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 p-7 text-white text-center relative overflow-hidden">
          {/* Subtle nature accents */}
          <div className="absolute top-3 right-4 text-white/20 text-xl select-none">☀️</div>
          <div className="absolute bottom-2 left-4 text-white/20 text-lg select-none">🍃</div>

          <div className="w-13 h-13 w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl mx-auto flex items-center justify-center border border-white/30 mb-2.5 shadow-md">
            <Trees className="w-6 h-6 text-emerald-100" />
          </div>

          <h1 className="text-xl font-extrabold tracking-tight drop-shadow-sm">
            HMS DISCHARGE SUMMARY (NICU)
          </h1>
          <p className="text-xs text-emerald-50 mt-1 font-medium flex items-center justify-center gap-1">
            <span>Patient Discharge & Pediatric Care Portal</span>
          </p>

          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/25 text-[11px] text-emerald-100 border border-white/20 backdrop-blur-sm">
            <Database className="w-3 h-3 text-emerald-300" />
            <span>Oracle 12c Connected</span>
            <span className="text-white/40">•</span>
            <ShieldCheck className="w-3 h-3 text-teal-200" />
            <span>2FA Device Guard</span>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-7">
          {/* Notifications / Errors */}
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && !error && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* STEP 1: CREDENTIALS */}
          {step === "credentials" && (
            <div>
              <form onSubmit={handleLogin} className="space-y-4">
                {/* Username */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Enter username (e.g. admin)"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50/80 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full pl-10 pr-10 py-2.5 bg-slate-50/80 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Submit Button with "Sign In" Label */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 active:opacity-90 text-white font-semibold text-xs tracking-wide transition-all shadow-md shadow-emerald-700/25 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <span>{loading ? "Signing In..." : "Sign In"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {/* Quick 1-click Admin Fill */}
              <div className="mt-5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={fillAdminCredentials}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-emerald-50/60 hover:bg-emerald-50 border border-emerald-100 hover:border-emerald-200 transition-all text-left group"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-800 block group-hover:text-emerald-700">
                        Use First User (Admin)
                      </span>
                      <span className="text-[11px] text-slate-500">
                        User: <code className="font-mono text-emerald-800 font-bold">admin</code> • Pass:{" "}
                        <code className="font-mono text-emerald-800 font-bold">admin</code>
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-emerald-700 bg-white/90 border border-emerald-200/80 px-2 py-1 rounded-md shadow-sm">
                    Click to fill
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: SELECT OTP METHOD (EMAIL OR PHONE) */}
          {step === "select-method" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center gap-2.5 text-emerald-950 bg-emerald-50/80 border border-emerald-200/80 p-3 rounded-xl">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Laptop className="w-4 h-4" />
                </div>
                <div className="text-xs">
                  <strong className="block font-semibold">Active Device Verification Required</strong>
                  <span className="text-slate-600 text-[11px]">
                    First time signing in on this device. Choose where to receive your OTP:
                  </span>
                </div>
              </div>

              {/* Selection cards */}
              <div className="space-y-2.5 pt-1">
                {/* Option 1: Email */}
                <div
                  onClick={() => setSelectedMethod("email")}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${
                    selectedMethod === "email"
                      ? "border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20 shadow-sm"
                      : "border-slate-200 hover:border-slate-300 bg-slate-50/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        selectedMethod === "email" ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800">Send OTP via Email</div>
                      <div className="text-[11px] font-mono text-slate-600">{contacts.maskedEmail}</div>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="otpMethod"
                    checked={selectedMethod === "email"}
                    onChange={() => setSelectedMethod("email")}
                    className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                  />
                </div>

                {/* Option 2: Phone */}
                <div
                  onClick={() => setSelectedMethod("phone")}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${
                    selectedMethod === "phone"
                      ? "border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20 shadow-sm"
                      : "border-slate-200 hover:border-slate-300 bg-slate-50/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        selectedMethod === "phone" ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800">Send OTP via Phone (SMS)</div>
                      <div className="text-[11px] font-mono text-slate-600">{contacts.maskedPhone}</div>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="otpMethod"
                    checked={selectedMethod === "phone"}
                    onChange={() => setSelectedMethod("phone")}
                    className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleSendOtp(selectedMethod)}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 text-white font-semibold text-xs tracking-wide transition-all shadow-md shadow-emerald-700/20 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <span>{loading ? "Dispatching OTP..." : `Send OTP to ${selectedMethod === "email" ? "Email" : "Phone"}`}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStep("credentials");
                    setError(null);
                  }}
                  className="w-full py-2 text-center text-xs text-slate-500 hover:text-slate-800 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Login</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: ENTER OTP CODE */}
          {step === "enter-otp" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="text-center">
                <div className="w-11 h-11 bg-emerald-100 text-emerald-700 rounded-2xl mx-auto flex items-center justify-center mb-2 shadow-inner">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="text-sm font-bold text-slate-900">Enter Verification Code</h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  We sent a 6-digit code to{" "}
                  <strong className="text-slate-700 font-mono">
                    {selectedMethod === "email" ? contacts.maskedEmail : contacts.maskedPhone}
                  </strong>
                </p>
              </div>

              {/* Instant Test / Demo Helper Banner */}
              {demoOtp && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                    <div>
                      <span className="font-semibold text-amber-800">Your Verification Code:</span>{" "}
                      <code className="font-mono font-bold text-sm bg-amber-200/70 px-1.5 py-0.5 rounded text-amber-950">
                        {demoOtp}
                      </code>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOtpCode(demoOtp)}
                    className="text-[10px] font-semibold bg-amber-200/90 hover:bg-amber-300 text-amber-900 px-2 py-1 rounded-md transition-colors"
                  >
                    Auto-fill
                  </button>
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <label className="block text-center text-xs font-semibold text-slate-700 mb-1.5">
                    6-Digit One-Time Password
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    autoFocus
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="• • • • • •"
                    className="w-full text-center tracking-[0.5em] text-lg font-mono font-bold py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                  />
                </div>

                {/* Trust Device Checkbox */}
                <div className="flex items-start gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="trustDeviceCheck"
                    checked={trustDevice}
                    onChange={(e) => setTrustDevice(e.target.checked)}
                    className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 border-slate-300"
                  />
                  <label htmlFor="trustDeviceCheck" className="text-[11px] text-slate-600 cursor-pointer">
                    <strong className="text-slate-800">Trust this device for 30 days</strong>
                    <span className="block text-slate-500">
                      You will not be asked for an OTP on this browser again.
                    </span>
                  </label>
                </div>

                {/* Action Buttons */}
                <button
                  type="submit"
                  disabled={loading || otpCode.trim().length !== 6}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 text-white font-semibold text-xs tracking-wide transition-all shadow-md shadow-emerald-700/20 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{loading ? "Verifying OTP..." : "Verify OTP & Activate Device"}</span>
                </button>
              </form>

              {/* Resend / Switch Channel */}
              <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep("select-method")}
                  className="hover:text-slate-800 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Change Method</span>
                </button>

                <button
                  type="button"
                  disabled={resendCooldown > 0 || loading}
                  onClick={() => handleSendOtp(selectedMethod)}
                  className="text-emerald-700 hover:text-emerald-800 font-semibold disabled:text-slate-400 disabled:font-normal"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP Code"}
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: SUCCESS */}
          {step === "success" && (
            <div className="py-6 text-center space-y-3 animate-in zoom-in-95 duration-200">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full mx-auto flex items-center justify-center shadow-inner">
                <CheckCircle2 className="w-8 h-8 animate-bounce" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Device Verified & Logged In</h2>
              <p className="text-xs text-slate-500">
                Access granted to HMS Discharge Summary portal. Loading dashboard...
              </p>
            </div>
          )}

          {/* Active Device Simulation / Reset Tooltip & Nature Scene Switcher */}
          <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
            <button
              type="button"
              onClick={() => setThemeIdx((prev) => (prev + 1) % natureThemes.length)}
              className="hover:text-emerald-700 flex items-center gap-1 text-slate-500 transition-colors"
              title="Switch nature scenery of children running on green grass"
            >
              <Trees className="w-3 h-3 text-emerald-500" />
              <span>Change Nature Scene</span>
            </button>

            <button
              type="button"
              onClick={handleResetDevice}
              title="Reset device token to test first-time OTP verification again"
              className="hover:text-emerald-700 text-slate-400 underline decoration-dotted transition-colors"
            >
              Test as New Device
            </button>
          </div>
        </div>

        {/* Footer info with nature tagline */}
        <div className="px-7 py-3 bg-slate-50/90 border-t border-slate-100 text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
          <span>Metropolitan Hospital NICU</span>
          <span>•</span>
          <span className="text-emerald-700 font-medium flex items-center gap-1">
            "Nurturing healthy childhoods under open skies" 🌿☀️
          </span>
        </div>
      </div>
    </div>
  );
}
