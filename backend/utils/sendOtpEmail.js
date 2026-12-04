const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) {
    return transporter;
  }

  const host = process.env.SMTP_HOST;
  if (!host) {
    throw new Error('SMTP_HOST is not configured');
  }

  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    ...(user && pass ? { auth: { user, pass } } : {}),
  });

  return transporter;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendOtpEmail(email, code) {
  const from = process.env.MAIL_FROM || 'Pakistan Health Information Platform <no-reply@localhost>';
  const mail = getTransporter();

  await mail.sendMail({
    from,
    to: email,
    subject: 'Verify your hospital email',
    text: `Your verification code is ${code}. It expires in 10 minutes. If you did not request this code, ignore this email.`,
    html: `<p>Your verification code is <strong>${code}</strong>.</p><p>It expires in 10 minutes. If you did not request this code, ignore this email.</p>`,
  });
}

async function sendPasswordResetEmail(email, hospitalName, resetUrl) {
  const from = process.env.MAIL_FROM || 'Pakistan Health Information Platform <no-reply@localhost>';
  const mail = getTransporter();
  const safeHospitalName = escapeHtml(hospitalName);

  await mail.sendMail({
    from,
    to: email,
    subject: 'Reset your PHIP hospital account password',
    text: `Hello ${hospitalName},\n\nA password reset was requested for your PHIP hospital account.\n\nReset your password: ${resetUrl}\n\nThis link expires in 30 minutes. If you did not request this, you can safely ignore this email.\n\nPakistan Health Information Platform`,
    html: `<p>Hello <strong>${safeHospitalName}</strong>,</p>
<p>A password reset was requested for your PHIP hospital account.</p>
<p><a href="${resetUrl}" style="display:inline-block;padding:10px 18px;background:#146c43;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;">Reset your password</a></p>
<p>This link expires in 30 minutes. If you did not request this, you can safely ignore this email.</p>
<p>Pakistan Health Information Platform</p>`,
  });
}

module.exports = { sendOtpEmail, sendPasswordResetEmail };
