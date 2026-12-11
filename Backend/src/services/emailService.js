import nodemailer from "nodemailer";

let cachedTransporter = null;

function getSmtpConfig() {
  const user = (process.env.EMAIL_USER || "").trim();
  const pass = (process.env.EMAIL_PASS || "").trim();
  const host = (process.env.EMAIL_HOST || "smtp.gmail.com").trim();
  const port = Number(process.env.EMAIL_PORT) || 587;
  const secure = port === 465;

  return { user, pass, host, port, secure };
}

function getTransporter() {
  const { user, pass, host, port, secure } = getSmtpConfig();

  if (!user || !pass) {
    throw new Error("EMAIL_USER and EMAIL_PASS environment variables must be configured");
  }

  if (cachedTransporter) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  return cachedTransporter;
}

function parseSender(fromRaw, fallbackEmail) {
  const raw = (fromRaw || "").trim();
  const match = raw.match(/^(?:"?([^"<]+)"?\s*)?<([^>]+)>$/);
  if (match) {
    return {
      name: (match[1] || "GenacFix Support").trim(),
      email: match[2].trim(),
    };
  }
  return {
    name: "GenacFix Support",
    email: raw || fallbackEmail,
  };
}

function getHttpEmailProvider() {
  const brevoKey = (process.env.BREVO_API_KEY || "").trim();
  if (brevoKey) return { provider: "brevo", apiKey: brevoKey };

  const resendKey = (process.env.RESEND_API_KEY || "").trim();
  if (resendKey) return { provider: "resend", apiKey: resendKey };

  return null;
}

export async function verifyEmailTransporter() {
  const httpProvider = getHttpEmailProvider();
  if (httpProvider) {
    console.log(`[Email] Using HTTPS API provider: ${httpProvider.provider} (port 443)`);
    return true;
  }

  const { user, pass, host, port, secure } = getSmtpConfig();
  console.log("[SMTP] Config check:", {
    hasEmailUser: Boolean(user),
    hasEmailPass: Boolean(pass),
    host,
    port,
    secure,
  });

  if (!user || !pass) {
    console.warn("[SMTP] Verification skipped: EMAIL_USER or EMAIL_PASS is not set");
    return false;
  }

  try {
    const transporter = getTransporter();
    await transporter.verify();
    console.log(`[SMTP] Connection verified (${host}:${port}, secure=${secure})`);
    return true;
  } catch (err) {
    console.error("[SMTP] Connection verification failed:", {
      code: err?.code,
      responseCode: err?.responseCode,
      command: err?.command,
      message: err?.message,
    });
    return false;
  }
}

async function sendViaBrevo({ apiKey, fromRaw, fallbackEmail, to, toName, subject, text, html }) {
  const sender = parseSender(fromRaw, fallbackEmail);
  if (!sender.email) {
    throw new Error("EMAIL_FROM or EMAIL_USER must be set for Brevo sender address");
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": apiKey,
    },
    body: JSON.stringify({
      sender,
      to: [{ email: to, name: toName }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(payload?.message || `Brevo API error (${response.status})`);
    err.code = `BREVO_${response.status}`;
    throw err;
  }

  console.log("[Email] Password reset email sent via Brevo:", { messageId: payload?.messageId });
  return payload;
}

async function sendViaResend({ apiKey, fromRaw, to, subject, text, html }) {
  const from = (fromRaw || "").trim() || "GenacFix Support <onboarding@resend.dev>";

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
      text,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(payload?.message || `Resend API error (${response.status})`);
    err.code = `RESEND_${response.status}`;
    throw err;
  }

  console.log("[Email] Password reset email sent via Resend:", { id: payload?.id });
  return payload;
}

export async function sendPasswordResetEmail({ to, name, resetUrl, expiresMinutes = 15 }) {
  const { user, host, port } = getSmtpConfig();
  const fromAddress = process.env.EMAIL_FROM || (user ? `GenacFix Support <${user}>` : "");
  const safeName = name || "Customer";
  const subject = "Reset your GenacFix password";

  const text = [
    `Hello ${safeName},`,
    "",
    "We received a request to reset the password for your GenacFix account.",
    `Click the link below to set a new password (valid for ${expiresMinutes} minutes):`,
    "",
    resetUrl,
    "",
    "If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.",
    "",
    "— GenacFix Support",
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a; background-color: #f8fafc;">
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px;">
        <div style="margin-bottom: 20px;">
          <span style="font-size: 20px; font-weight: 800; color: #0f172a;">GenacFix</span>
          <span style="display: block; font-size: 12px; color: #64748b;">AC &amp; Generator Repair &amp; After-Sales Portal</span>
        </div>
        <h2 style="font-size: 18px; font-weight: 700; margin: 0 0 12px 0; color: #0f172a;">Reset Your Password</h2>
        <p style="font-size: 14px; line-height: 1.6; color: #334155; margin: 0 0 16px 0;">
          Hello ${safeName}, we received a request to reset the password for your GenacFix account.
        </p>
        <p style="font-size: 14px; line-height: 1.6; color: #334155; margin: 0 0 24px 0;">
          Click the button below to choose a new password. This link will expire in <strong>${expiresMinutes} minutes</strong> and can only be used once.
        </p>
        <div style="margin-bottom: 24px;">
          <a href="${resetUrl}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 10px;">
            Reset Password
          </a>
        </div>
        <p style="font-size: 12px; line-height: 1.5; color: #64748b; margin: 0 0 16px 0; word-break: break-all;">
          If the button does not work, copy and paste this link into your browser:<br />
          <a href="${resetUrl}" style="color: #2563eb;">${resetUrl}</a>
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 12px; line-height: 1.5; color: #64748b; margin: 0;">
          If you did not request a password reset, you can safely ignore this email. Your password will not be changed.
        </p>
      </div>
    </div>
  `;

  const httpProvider = getHttpEmailProvider();
  if (httpProvider?.provider === "brevo") {
    return sendViaBrevo({
      apiKey: httpProvider.apiKey,
      fromRaw: fromAddress,
      fallbackEmail: user,
      to,
      toName: safeName,
      subject,
      text,
      html,
    });
  }

  if (httpProvider?.provider === "resend") {
    return sendViaResend({
      apiKey: httpProvider.apiKey,
      fromRaw: fromAddress,
      to,
      subject,
      text,
      html,
    });
  }

  const transporter = getTransporter();
  console.log(`[SMTP] Sending password reset email via ${host}:${port}`);
  try {
    const info = await transporter.sendMail({
      from: fromAddress,
      to,
      subject,
      text,
      html,
    });
    console.log("[SMTP] Password reset email sent:", {
      messageId: info?.messageId,
      acceptedCount: Array.isArray(info?.accepted) ? info.accepted.length : 0,
      rejectedCount: Array.isArray(info?.rejected) ? info.rejected.length : 0,
    });
    return info;
  } catch (err) {
    console.error("[SMTP] sendMail failed:", {
      code: err?.code,
      responseCode: err?.responseCode,
      command: err?.command,
      message: err?.message,
    });
    throw err;
  }
}
