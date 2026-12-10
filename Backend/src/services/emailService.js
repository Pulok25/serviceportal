import nodemailer from "nodemailer";

let cachedTransporter = null;

function getTransporter() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass) {
    throw new Error("EMAIL_USER and EMAIL_PASS environment variables must be configured");
  }

  if (cachedTransporter) {
    return cachedTransporter;
  }

  if (process.env.EMAIL_HOST) {
    cachedTransporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: Number(process.env.EMAIL_PORT) || 587,
      secure: Number(process.env.EMAIL_PORT) === 465,
      auth: { user, pass },
    });
  } else {
    cachedTransporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user, pass },
    });
  }

  return cachedTransporter;
}

export async function sendPasswordResetEmail({ to, name, resetUrl, expiresMinutes = 15 }) {
  const transporter = getTransporter();
  const fromAddress = process.env.EMAIL_FROM || `GenacFix Support <${process.env.EMAIL_USER}>`;
  const safeName = name || "Customer";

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

  await transporter.sendMail({
    from: fromAddress,
    to,
    subject: "Reset your GenacFix password",
    text,
    html,
  });
}
