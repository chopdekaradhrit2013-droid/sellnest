import "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { PAYMENT_CONFIG } from "@/lib/paymentConfig";
import { sendTransactionalEmail } from "@/lib/emailService";
import { createNotification } from "@/lib/notificationService";
import { escapeHtml } from "@/lib/utils";

export async function POST(request: NextRequest) {
  try {
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const subject = typeof body?.subject === "string" ? body.subject.trim() : "general";
    const message = typeof body?.message === "string" ? body.message.trim() : "";

    if (!name || name.length < 2) {
      return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (!message || message.length < 5) {
      return NextResponse.json({ error: "Please enter a message (at least 5 characters)." }, { status: 400 });
    }

    await createNotification({
      recipient_id: "admin",
      recipient_type: "admin",
      type: "platform.alert",
      title: `Support Inquiry: ${subject}`,
      message: `${name} (${email}): ${message.slice(0, 180)}`,
      link: "/admin/emails",
      entity_type: "system",
      metadata: { name, email, subject },
    });

    await sendTransactionalEmail({
      to: PAYMENT_CONFIG.supportEmail,
      recipientType: "admin",
      templateType: "contact_inquiry",
      eventType: "support.contact_submitted",
      subject: `[SellNest Support] ${subject} from ${name}`,
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e7e5e4;border-radius:12px;">
          <h2 style="margin:0 0 12px;">New Contact Inquiry</h2>
          <p><strong>Name:</strong> ${escapeHtml(name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(email)}</p>
          <p><strong>Topic:</strong> ${escapeHtml(subject)}</p>
          <hr style="border:none;border-top:1px solid #e7e5e4;margin:16px 0;" />
          <p style="white-space:pre-wrap;">${escapeHtml(message)}</p>
        </div>
      `,
      metadata: { name, email, subject },
    });

    return NextResponse.json({
      success: true,
      message: "Your inquiry has been delivered to our support team.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to send contact message." },
      { status: 500 }
    );
  }
}

