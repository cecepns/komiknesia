/* global require, module, process */
const nodemailer = require('nodemailer');

/**
 * Configure Nodemailer transporter using environment variables.
 * Fallback to direct SMTP / console logger if credentials not yet configured.
 */
function createTransporter() {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT, 10) || 465;
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : true;
  const user = process.env.SMTP_USER || 'Id.komiknesia@gmail.com';
  const pass = (process.env.SMTP_PASS || 'dvsx bqln fxge gjej').replace(/\s+/g, '');

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass,
    },
    tls: {
      rejectUnauthorized: false,
    },
  });
}

const transporter = createTransporter();

/**
 * Generate email HTML template for OTP / Reset Link
 */
function getEmailHtml({ name, otpCode, resetLink, purposeTitle, description, warningText }) {
  const safeName = name ? String(name).replace(/</g, '&lt;').replace(/>/g, '&gt;') : 'Pengguna KingKomik';
  return `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${purposeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#FBF8F1;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FBF8F1;padding:40px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:520px;background-color:#FFFFFF;border-radius:18px;overflow:hidden;border:3px solid #111827;box-shadow:6px 6px 0px #111827;">
          
          <!-- Header -->
          <tr>
            <td style="background-color:#CAFF33;border-bottom:3px solid #111827;padding:26px 32px;text-align:center;">
              <h1 style="margin:0;font-size:26px;font-weight:900;color:#111827;letter-spacing:1px;">
                KINGKOMIK
              </h1>
              <p style="margin:6px 0 0 0;font-size:13px;color:#1F2937;font-weight:700;">
                Platform Baca Komik &amp; Manga Indonesia
              </p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:32px 28px;">
              <h2 style="margin:0 0 12px 0;font-size:18px;font-weight:800;color:#111827;">
                Halo, ${safeName}!
              </h2>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#374151;font-weight:500;">
                ${description}
              </p>

              ${
                resetLink
                  ? `
              <!-- Direct Reset Link Button -->
              <div style="text-align:center;margin:28px 0 20px 0;">
                <a href="${resetLink}" target="_blank" style="display:inline-block;background-color:#6D4AFF;color:#FFFFFF;text-decoration:none;padding:14px 32px;border-radius:12px;border:2px solid #111827;font-weight:800;font-size:15px;letter-spacing:0.3px;box-shadow:4px 4px 0px #111827;">
                  Reset Password Sekarang &rarr;
                </a>
              </div>
              <p style="margin:0 0 16px 0;font-size:13px;color:#4B5563;text-align:center;">
                Atau masukkan kode verifikasi 6 digit di bawah ini pada halaman reset password:
              </p>
              `
                  : ''
              }

              <!-- OTP Box -->
              <div style="background-color:#FBF8F1;border:2px dashed #111827;border-radius:14px;padding:20px;text-align:center;margin:${resetLink ? '12px' : '24px'} 0 24px 0;">
                <span style="display:block;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1.5px;color:#4B5563;margin-bottom:8px;">
                  Kode Verifikasi OTP Anda
                </span>
                <span style="display:inline-block;font-size:36px;font-weight:900;letter-spacing:10px;color:#6D4AFF;font-family:Consolas,Monaco,'Courier New',monospace;padding-left:10px;">
                  ${otpCode}
                </span>
                <span style="display:block;font-size:12px;color:#4B5563;margin-top:8px;">
                  Berlaku selama <strong>10 menit</strong>
                </span>
              </div>

              <!-- Warning -->
              <div style="background-color:#FFD43B;border:2px solid #111827;padding:12px 16px;border-radius:10px;margin-bottom:24px;">
                <p style="margin:0;font-size:12px;color:#111827;line-height:1.5;font-weight:600;">
                  <strong>Penting:</strong> ${warningText || 'Jangan berikan link atau kode ini kepada siapapun. Pihak KingKomik tidak pernah meminta kode OTP Anda.'}
                </p>
              </div>

              ${
                resetLink
                  ? `
              <p style="margin:0 0 8px 0;font-size:11px;color:#6B7280;word-break:break-all;line-height:1.4;">
                Jika tombol di atas tidak berfungsi, salin dan buka URL berikut di browser Anda:<br>
                <a href="${resetLink}" style="color:#6D4AFF;text-decoration:underline;">${resetLink}</a>
              </p>
              `
                  : ''
              }

              <p style="margin:16px 0 0 0;font-size:13px;color:#4B5563;line-height:1.5;">
                Jika Anda tidak merasa melakukan permintaan ini, silakan abaikan email ini. Akun Anda tetap aman.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#FBF8F1;padding:18px 28px;text-align:center;border-top:2px solid #111827;">
              <p style="margin:0;font-size:12px;color:#4B5563;font-weight:700;">
                &copy; ${new Date().getFullYear()} KingKomik. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;
}

/**
 * Send OTP for Registration
 */
async function sendRegisterOtpEmail({ to, name, otpCode }) {
  const from = process.env.SMTP_FROM || `"KingKomik" <${process.env.SMTP_USER || 'noreply@kingkomik.cloud'}>`;
  const subject = `Kode Verifikasi Pendaftaran KingKomik: ${otpCode}`;
  const html = getEmailHtml({
    name,
    otpCode,
    purposeTitle: 'Verifikasi Akun Baru KingKomik',
    description: 'Terima kasih telah mendaftar di KingKomik! Gunakan kode verifikasi di bawah ini untuk menyelesaikan pendaftaran akun Anda.',
    warningText: 'Kode ini hanya digunakan untuk mengonfirmasi email pendaftaran akun Anda.',
  });

  return await transporter.sendMail({
    from,
    to,
    subject,
    text: `Kode verifikasi pendaftaran KingKomik Anda adalah: ${otpCode}. Kode berlaku selama 10 menit.`,
    html,
  });
}

/**
 * Send OTP and Direct Reset Link for Password Reset
 */
async function sendResetPasswordOtpEmail({ to, name, otpCode, resetLink }) {
  const from = process.env.SMTP_FROM || `"KingKomik" <${process.env.SMTP_USER || 'noreply@kingkomik.cloud'}>`;
  const subject = `Link & Kode Reset Password KingKomik: ${otpCode}`;
  const html = getEmailHtml({
    name,
    otpCode,
    resetLink,
    purposeTitle: 'Permintaan Reset Password KingKomik',
    description: 'Kami menerima permintaan untuk mereset kata sandi akun KingKomik Anda. Klik tombol di bawah ini atau masukkan kode verifikasi untuk mengatur kata sandi baru.',
    warningText: 'Jika Anda tidak meminta reset kata sandi, segera amankan akun Anda.',
  });

  return await transporter.sendMail({
    from,
    to,
    subject,
    text: `Permintaan reset password KingKomik.\n\nLink reset: ${resetLink || 'Silakan buka halaman akun'}\nKode OTP: ${otpCode}\n\nBerlaku selama 10 menit.`,
    html,
  });
}

module.exports = {
  transporter,
  sendRegisterOtpEmail,
  sendResetPasswordOtpEmail,
};
