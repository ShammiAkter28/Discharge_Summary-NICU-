import { NextRequest, NextResponse } from "next/server";
import { executeOracleQuery } from "@/lib/oracle";
import { executePostgresQuery, getPostgresConnectionString } from "@/lib/postgres";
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

    // 1. Try PostgreSQL (Neon or Local Postgres) if DATABASE_URL is configured
    if (getPostgresConnectionString()) {
      try {
        const pgResult = await executePostgresQuery<{
          user_id: number;
          user_name: string;
          password: string;
          full_name: string | null;
          role: string | null;
        }>(
          `SELECT user_id, user_name, password, full_name, role
           FROM users
           WHERE LOWER(user_name) = $1
           LIMIT 1`,
          [trimmedUsername]
        );

        if (pgResult.rows.length > 0 && pgResult.rows[0].password === trimmedPassword) {
          const dbUser = pgResult.rows[0];
          authenticated = true;
          userInfo = {
            username: dbUser.user_name,
            role: dbUser.role || "Administrator",
            fullName: dbUser.full_name || (dbUser.user_name === "admin" ? "System Administrator" : dbUser.user_name),
          };
        }
      } catch (pgErr) {
        console.warn("Postgres user lookup skipped or failed:", pgErr);
      }
    }

    // 2. Try Oracle USERS table if not yet authenticated and Oracle is configured
    if (!authenticated && (process.env.ORACLE_HOST || process.env.ORACLE_CONNECT_STRING)) {
      try {
        const sql = `
          SELECT USER_ID, USER_NAME, PASSWORD 
          FROM USERS 
          WHERE LOWER(USER_NAME) = :uname
        `;
        const binds = { uname: trimmedUsername };
        const result = await Promise.race([
          executeOracleQuery<{
            USER_ID: number;
            USER_NAME: string;
            PASSWORD: string;
          }>(sql, binds),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
        ]);

        if (result && result.rows && result.rows.length > 0) {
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
    }

    // 3. Direct Admin Fallback check (admin / admin) for offline & initial setup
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

    // 4. First-time active device check
    const trustedCookieName = `emr_device_trusted_${trimmedUsername}`;
    const trustedCookieVal = request.cookies.get(trustedCookieName)?.value;
    const isDeviceKnown =
      !forceOtp &&
      deviceId &&
      (trustedCookieVal === deviceId || isDeviceVerified(trimmedUsername, deviceId));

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

    // 5. Device is recognized -> Proceed directly with session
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

    response.cookies.set({
      name: "emr_session",
      value: sessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" && !isLocalhost,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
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
