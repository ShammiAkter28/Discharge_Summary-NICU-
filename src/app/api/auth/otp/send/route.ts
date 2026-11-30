import { NextRequest, NextResponse } from "next/server";
import { generateOtp, getUserContacts } from "@/lib/auth-devices";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, method } = body;

    if (!username) {
      return NextResponse.json(
        { success: false, error: "Username is required to send OTP." },
        { status: 400 }
      );
    }

    if (method !== "email" && method !== "phone") {
      return NextResponse.json(
        { success: false, error: "Method must be either 'email' or 'phone'." },
        { status: 400 }
      );
    }

    const { code, maskedDestination, destination } = generateOtp(username, method);

    console.log(`[AUTH OTP] Generated OTP for user "${username}" via ${method} to ${destination}: [${code}]`);

    return NextResponse.json({
      success: true,
      message: `OTP sent successfully to ${maskedDestination}`,
      method,
      maskedDestination,
      // Provide demo/preview OTP so user can test immediately in the hospital demo environment
      demoOtpCode: code,
    });
  } catch (error: any) {
    console.error("OTP send error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to generate or dispatch OTP." },
      { status: 500 }
    );
  }
}
