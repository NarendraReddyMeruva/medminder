const nodemailer = require('nodemailer');

/**
 * Creates a Gmail transporter using the app password from env.
 * NOTE: This requires a Gmail App Password, NOT your normal Google password.
 * Generate one at: https://myaccount.google.com/apppasswords
 */
const getTransporter = () => {
  const user = process.env.GMAIL_USER || 'narendrareddy0312@gmail.com';
  const pass = process.env.PASS ? process.env.PASS.replace(/\s+/g, '') : '';

  if (!pass) {
    console.warn('[EmailService] WARNING: PASS env variable is not set. Emails will fail.');
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass }
  });
};

/**
 * Send OTP email to user
 */
const sendOtpEmail = async (toEmail, name, otp) => {
  const from = process.env.GMAIL_USER || 'narendrareddy0312@gmail.com';
  const transporter = getTransporter();

  const mailOptions = {
    from,
    to: toEmail,
    subject: 'Your OTP Code - Medicine Reminder & Tracker',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px;
           border: 1px solid #e0e0e0; border-radius: 10px; background-color: #fcfcfc;">
        <h2 style="color: #4F46E5; text-align: center;">💊 Medicine Reminder & Tracker</h2>
        <hr style="border: 0; border-top: 1px solid #eaeaea; margin-bottom: 20px;"/>
        <p>Hello <strong>${name}</strong>,</p>
        <p>Use the following One-Time Password to complete your login. This code is valid for <strong>10 minutes</strong>.</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1E1B4B;
                background: #EEF2F6; padding: 12px 30px; border-radius: 8px;
                border: 1px dashed #CBD5E1; display: inline-block;">
            ${otp}
          </span>
        </div>
        <p style="font-size: 13px; color: #64748B; text-align: center;">
          If you did not request this, please ignore this email.
        </p>
        <br/>
        <p>Thank you,<br/><strong>The MedMinder Team</strong></p>
      </div>
    `
  };

  await transporter.sendMail(mailOptions);
  console.log(`[EmailService] OTP email sent successfully to ${toEmail}`);
};

/**
 * Send Reset Password OTP email to user
 */
const sendResetOtpEmail = async (toEmail, name, otp) => {
  const from = process.env.GMAIL_USER || 'narendrareddy0312@gmail.com';
  const transporter = getTransporter();

  const mailOptions = {
    from,
    to: toEmail,
    subject: 'Reset Password OTP - Medicine Reminder & Tracker',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px;
           border: 1px solid #e0e0e0; border-radius: 10px; background-color: #fcfcfc;">
        <h2 style="color: #4F46E5; text-align: center;">🔑 Password Reset Request</h2>
        <hr style="border: 0; border-top: 1px solid #eaeaea; margin-bottom: 20px;"/>
        <p>Hello <strong>${name}</strong>,</p>
        <p>You requested to reset your password. Use the following One-Time Password to proceed. This code is valid for <strong>10 minutes</strong>.</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #DC2626;
                background: #FEE2E2; padding: 12px 30px; border-radius: 8px;
                border: 1px dashed #F87171; display: inline-block;">
            ${otp}
          </span>
        </div>
        <p style="font-size: 13px; color: #64748B; text-align: center;">
          If you did not request a password reset, please ignore this email.
        </p>
        <br/>
        <p>Thank you,<br/><strong>The MedMinder Team</strong></p>
      </div>
    `
  };

  await transporter.sendMail(mailOptions);
  console.log(`[EmailService] Reset password OTP email sent successfully to ${toEmail}`);
};

/**
 * Send pill reminder email to patient
 */
const sendReminderEmail = async (toEmail, name, medicineName, dosage, scheduledTime) => {
  const from = process.env.GMAIL_USER || 'narendrareddy0312@gmail.com';
  const transporter = getTransporter();

  const timeStr = new Date(scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const mailOptions = {
    from,
    to: toEmail,
    subject: `💊 Medication Reminder: Time to take ${medicineName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px;
           border: 1px solid #4F46E5; border-radius: 10px; background-color: #F8F7FF;">
        <h2 style="color: #4F46E5; text-align: center;">💊 Medication Reminder</h2>
        <hr style="border: 0; border-top: 1px solid #C7D2FE; margin-bottom: 20px;"/>
        <p>Hello <strong>${name}</strong>,</p>
        <p>This is a reminder to take your scheduled medication:</p>
        <div style="background: white; border: 1px solid #C7D2FE; border-radius: 8px; padding: 15px; margin: 20px 0;">
          <p style="margin: 5px 0;"><strong>Medicine:</strong> ${medicineName}</p>
          <p style="margin: 5px 0;"><strong>Dosage:</strong> ${dosage}</p>
          <p style="margin: 5px 0;"><strong>Scheduled Time:</strong> ${timeStr}</p>
        </div>
        <p>Please take your medicine and log it in the MedMinder app.</p>
        <br/>
        <p>Stay healthy,<br/><strong>The MedMinder System</strong></p>
      </div>
    `
  };

  await transporter.sendMail(mailOptions);
  console.log(`[EmailService] Reminder email sent to ${toEmail}`);
};

/**
 * Send missed dose alert to caregiver
 */
const sendMissedDoseEmail = async (toEmail, caregiverName, patientName, medicineName, dosage, scheduledTime) => {
  const from = process.env.GMAIL_USER || 'narendrareddy0312@gmail.com';
  const transporter = getTransporter();

  const mailOptions = {
    from,
    to: toEmail,
    subject: `⚠️ ALERT: ${patientName} missed a dose of ${medicineName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px;
           border: 1px solid #EF4444; border-radius: 10px; background-color: #FEF2F2;">
        <h2 style="color: #DC2626; text-align: center;">⚠️ Missed Medication Alert</h2>
        <hr style="border: 0; border-top: 1px solid #FCA5A5; margin-bottom: 20px;"/>
        <p>Hello <strong>${caregiverName}</strong>,</p>
        <p><strong>${patientName}</strong> has missed a scheduled dose of medication.</p>
        <div style="background: white; border: 1px solid #F87171; border-radius: 8px; padding: 15px; margin: 20px 0;">
          <p style="margin: 5px 0;"><strong>Medicine:</strong> ${medicineName}</p>
          <p style="margin: 5px 0;"><strong>Dosage:</strong> ${dosage}</p>
          <p style="margin: 5px 0;"><strong>Scheduled Time:</strong> ${new Date(scheduledTime).toLocaleString()}</p>
        </div>
        <p>Please follow up with ${patientName} to ensure they take their medication as soon as possible.</p>
        <br/>
        <p>Best regards,<br/><strong>The MedMinder System</strong></p>
      </div>
    `
  };

  await transporter.sendMail(mailOptions);
};

module.exports = { sendOtpEmail, sendResetOtpEmail, sendReminderEmail, sendMissedDoseEmail };
