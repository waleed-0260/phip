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

module.exports = { sendOtpEmail };
