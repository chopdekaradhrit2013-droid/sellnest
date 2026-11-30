/**
 * SellNest Phone & SMS OTP Verification Service
 * Powered by Twilio Verify v2 with automated local dev fallback (never leaks OTPs or backdoors)
 */

import crypto from "crypto";
import { formatWhatsAppNumber } from "./utils";

export interface SendOtpResult {
  success: boolean;
  service: "twilio" | "simulated";
  status: string;
  message: string;
  sid?: string;
}

export interface VerifyOtpResult {
  success: boolean;
  status: "approved" | "pending" | "failed";
  message: string;
}

const MAX_SEND_PER_WINDOW = 5;
const SEND_WINDOW_MS = 10 * 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;

const simulatedOtpStore = new Map<
  string,
  { code: string; expiresAt: number; attempts: number }
>();
const sendRateLimitStore = new Map<string, { count: number; windowStart: number }>();

export function normalizePhoneNumber(phone: string): string {
  const clean = formatWhatsAppNumber(phone);
  if (!clean) return "";
  return clean.startsWith("+") ? clean : `+${clean}`;
}

export async function sendPhoneOtp(rawPhone: string): Promise<SendOtpResult> {
  const phone = normalizePhoneNumber(rawPhone);
  if (!phone || phone.length < 10) {
    return {
      success: false,
      service: "simulated",
      status: "invalid_phone",
      message: "Please enter a valid mobile number with country code.",
    };
  }

  // Rate-limit OTP dispatches per phone number
  const now = Date.now();
  const rate = sendRateLimitStore.get(phone);
  if (rate && now - rate.windowStart < SEND_WINDOW_MS) {
    if (rate.count >= MAX_SEND_PER_WINDOW) {
      return {
        success: false,
        service: "simulated",
        status: "rate_limited",
        message: "Too many OTP requests. Please wait a few minutes before trying again.",
      };
    }
    rate.count += 1;
  } else {
    sendRateLimitStore.set(phone, { count: 1, windowStart: now });
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID?.trim();

  // 1. Live Twilio Verify API Dispatch
  if (accountSid && authToken && serviceSid) {
    try {
      const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
      const body = new URLSearchParams();
      body.append("To", phone);
      body.append("Channel", "sms");

      const res = await fetch(
        `https://verify.twilio.com/v2/Services/${serviceSid}/Verifications`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${basicAuth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: body.toString(),
        }
      );

      const data = await res.json();

      if (res.ok && data.status) {
        return {
          success: true,
          service: "twilio",
          status: data.status,
          message: `6-digit verification code sent via SMS to ${phone}.`,
          sid: data.sid,
        };
      }

      console.warn("Twilio Verify API notice:", data);
      if (process.env.NODE_ENV !== "production" && (data.code === 21608 || data.code === 21211 || data.code === 60200 || !res.ok)) {
        return createSimulatedOtp(phone, data.message || "Twilio trial restriction");
      }

      return {
        success: false,
        service: "twilio",
        status: "failed",
        message: data.message || "Failed to send verification code via SMS.",
      };
    } catch (err: any) {
      console.error("Twilio send OTP network error:", err);
      if (process.env.NODE_ENV !== "production") {
        return createSimulatedOtp(phone, err.message);
      }
      return {
        success: false,
        service: "twilio",
        status: "failed",
        message: "Failed to dispatch verification SMS. Please try again.",
      };
    }
  }

  if (process.env.NODE_ENV === "production") {
    return {
      success: false,
      service: "twilio",
      status: "unconfigured",
      message: "SMS verification provider is not configured.",
    };
  }

  // 2. Simulated OTP Fallback (Dev mode only, never exposes code in HTTP response)
  return createSimulatedOtp(phone);
}

export async function verifyPhoneOtp(rawPhone: string, code: string): Promise<VerifyOtpResult> {
  const phone = normalizePhoneNumber(rawPhone);
  const cleanCode = (typeof code === "string" ? code : "").trim();

  if (!phone || !cleanCode || cleanCode.length < 4 || cleanCode.length > 8) {
    return {
      success: false,
      status: "failed",
      message: "Please enter a valid verification code.",
    };
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID?.trim();

  // 1. Live Twilio Verify Check
  if (accountSid && authToken && serviceSid) {
    try {
      const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
      const body = new URLSearchParams();
      body.append("To", phone);
      body.append("Code", cleanCode);

      const res = await fetch(
        `https://verify.twilio.com/v2/Services/${serviceSid}/VerificationCheck`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${basicAuth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: body.toString(),
        }
      );

      const data = await res.json();

      if (res.ok && data.status === "approved") {
        return {
          success: true,
          status: "approved",
          message: "Phone number verified successfully!",
        };
      }

      // Check simulated OTP fallback only in non-production when not expired and within attempt limit
      if (process.env.NODE_ENV !== "production") {
        const simResult = checkSimulatedOtp(phone, cleanCode);
        if (simResult) return simResult;
      }

      return {
        success: false,
        status: "failed",
        message: data.message || "Invalid or expired verification code.",
      };
    } catch (err: any) {
      console.error("Twilio verification check error:", err);
      if (process.env.NODE_ENV !== "production") {
        const simResult = checkSimulatedOtp(phone, cleanCode);
        if (simResult) return simResult;
      }
      return {
        success: false,
        status: "failed",
        message: "Verification service error. Please try again.",
      };
    }
  }

  if (process.env.NODE_ENV === "production") {
    return {
      success: false,
      status: "failed",
      message: "SMS verification provider is not configured.",
    };
  }

  // 2. Simulated Check (Dev mode only, strictly validates stored non-expired OTP)
  const simResult = checkSimulatedOtp(phone, cleanCode);
  if (simResult) return simResult;

  return {
    success: false,
    status: "failed",
    message: "Invalid or expired verification code. Please request a new code.",
  };
}

function checkSimulatedOtp(phone: string, cleanCode: string): VerifyOtpResult | null {
  const stored = simulatedOtpStore.get(phone);
  if (!stored) return null;

  if (Date.now() >= stored.expiresAt) {
    simulatedOtpStore.delete(phone);
    return {
      success: false,
      status: "failed",
      message: "Verification code expired. Please request a new code.",
    };
  }

  if (stored.attempts >= MAX_VERIFY_ATTEMPTS) {
    simulatedOtpStore.delete(phone);
    return {
      success: false,
      status: "failed",
      message: "Too many failed attempts. Please request a new verification code.",
    };
  }

  if (stored.code === cleanCode) {
    simulatedOtpStore.delete(phone);
    return {
      success: true,
      status: "approved",
      message: "Phone number verified successfully!",
    };
  }

  stored.attempts += 1;
  return null;
}

function createSimulatedOtp(phone: string, reason?: string): SendOtpResult {
  const code = crypto.randomInt(100000, 1000000).toString();
  simulatedOtpStore.set(phone, {
    code,
    expiresAt: Date.now() + 10 * 60 * 1000,
    attempts: 0,
  });

  console.info(`[SellNest OTP Simulation] Phone: ${phone} | OTP: ${code} (Reason: ${reason || "Simulated"})`);

  return {
    success: true,
    service: "simulated",
    status: "pending",
    message: `Verification code sent to ${phone}. Check server console in development mode.`,
  };
}
