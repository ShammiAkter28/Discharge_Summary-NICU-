import { NextRequest, NextResponse } from "next/server";
import { executeOracleQuery } from "@/lib/oracle";
import { isDeviceVerified, getUserContacts } from "@/lib/auth-devices";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, password, deviceId, forceOtp = false } = body;

    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: "Username and password are required." },
        { status: 400 }
      );
    }

    const trimmedUsername = username.trim().toLowerCase();
    const trimmedPassword = password.trim();

    let authenticated = false;
    let userInfo = {
      username: trimmedUsername,
      role: "Administrator",
      fullName: "System Administrator",
    };

    // 1. First try querying Oracle USERS table with parameterized bind variables
    try {
      const sql = `
        SELECT USER_ID, USER_NAME, PASSWORD 
        FROM USERS 
        WHERE LOWER(USER_NAME) = :uname
      `;
      const binds = { uname: trimmedUsername };
      const result = await executeOracleQuery<{
        USER_ID: number;
        USER_NAME: string;
        PASSWORD: string;
      }>(sql, binds);

      if (result.rows && result.rows.length > 0) {
        const dbUser = result.rows[0];
        if (dbUser.PASSWORD === trimmedPassword) {
          authenticated = true;
          userInfo = {
            username: dbUser.USER_NAME,
            role: "Administrator",
            fullName: dbUser.USER_NAME === "admin" ? "System Administrator" : dbUser.USER_NAME,
          };
        }
      }
    } catch (dbErr) {
      console.warn("Oracle DB user lookup skipped or failed, checking fallback credentials:", dbErr);
    }

    // 2. Direct Admin Fallback check (admin / admin)
    if (!authenticated && trimmedUsername === "admin" && trimmedPassword === "admin") {
      authenticated = true;
      userInfo = {
        username: "admin",
        role: "Administrator",
        fullName: "System Administrator",
      };
    }

    if (!authenticated) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid username or password. Default credentials are admin / admin.",
        },
        { status: 401 }
      );
    }

    // 3. First-time active device check
    // Check if device is trusted via cookie OR memory store
    const trustedCookieName = `emr_device_trusted_${trimmedUsername}`;
    const trustedCookieVal = request.cookies.get(trustedCookieName)?.value;
    const isDeviceKnown =
      !forceOtp &&
      deviceId &&
      (trustedCookieVal === deviceId || isDeviceVerified(trimmedUsername, deviceId));

    // If device is NOT yet verified -> Require OTP verification
    if (!isDeviceKnown) {
      const contacts = getUserContacts(trimmedUsername);
      return NextResponse.json({
        success: true,
        requireOtp: true,
        username: trimmedUsername,
        message: "New or unverified device detected. Active device OTP verification required.",
        contacts: {
          maskedEmail: contacts.maskedEmail,
          maskedPhone: contacts.maskedPhone,
        },
      });
    }

    // 4. Device is recognized -> Proceed directly with session
    const sessionData = {
      user: userInfo,
      loggedInAt: new Date().toISOString(),
      verifiedDevice: true,
      deviceId: deviceId || "known-device",
    };

    const sessionToken = Buffer.from(JSON.stringify(sessionData)).toString("base64");

    const response = NextResponse.json({
      success: true,
      requireOtp: false,
      message: "Login successful (Active trusted device recognized)",
      user: userInfo,
    });

    const isLocalhost =
      request.headers.get("host")?.includes("localhost") ||
      request.nextUrl.hostname === "localhost";

    // Set HTTP-only cookie
    response.cookies.set({
      name: "emr_session",
      value: sessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" && !isLocalhost,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error: any) {
    console.error("Login API error:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred during authentication." },
      { status: 500 }
    );
  }
}
