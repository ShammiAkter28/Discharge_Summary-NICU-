import { NextRequest, NextResponse } from "next/server";
import { verifyOtp, verifySignedOtpToken, markDeviceVerified } from "@/lib/auth-devices";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, otp, deviceId, trustDevice = true } = body;

    if (!username || !otp) {
      return NextResponse.json(
        { success: false, error: "Username and OTP code are required." },
        { status: 400 }
      );
    }

    const otpCookie = request.cookies.get("emr_otp_challenge")?.value;
    const verification =
      verifySignedOtpToken(otpCookie, username, otp) ?? verifyOtp(username, otp);
    if (!verification.valid) {
      return NextResponse.json(
        { success: false, error: verification.error || "Invalid OTP code." },
        { status: 400 }
      );
    }

    // Mark device as verified in backend memory
    if (deviceId) {
      markDeviceVerified(username, deviceId);
    }

    const trimmedUsername = username.trim().toLowerCase();
    const userInfo = {
      username: trimmedUsername,
      role: "Administrator",
      fullName: trimmedUsername === "admin" ? "System Administrator" : trimmedUsername,
    };

    // Create session token payload
    const sessionData = {
      user: userInfo,
      loggedInAt: new Date().toISOString(),
      verifiedDevice: true,
      deviceId: deviceId || "default-device",
    };

    const sessionToken = Buffer.from(JSON.stringify(sessionData)).toString("base64");

    const response = NextResponse.json({
      success: true,
      message: "Device successfully verified and authenticated.",
      user: userInfo,
    });

    const isLocalhost =
      request.headers.get("host")?.includes("localhost") ||
      request.nextUrl.hostname === "localhost";

    // Clear one-time OTP challenge cookie
    response.cookies.delete("emr_otp_challenge");

    // Set EMR Session Cookie
    response.cookies.set({
      name: "emr_session",
      value: sessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" && !isLocalhost,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    // If trustDevice is true and deviceId exists, set persistent device cookie
    if (trustDevice && deviceId) {
      response.cookies.set({
        name: `emr_device_trusted_${trimmedUsername}`,
        value: deviceId,
        httpOnly: false,
        secure: process.env.NODE_ENV === "production" && !isLocalhost,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30, // 30 days active device trust
      });
    }

    return response;
  } catch (error: any) {
    console.error("OTP verify API error:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred during OTP verification." },
      { status: 500 }
    );
  }
}
