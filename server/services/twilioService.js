/**
 * Twilio SMS & WhatsApp Service
 * Used for sending OTP codes, medication reminders, and family invite notifications.
 *
 * Setup:
 * 1. Create a free Twilio account at https://www.twilio.com
 * 2. Get your Account SID, Auth Token, and a Twilio phone number
 * 3. Add them to your server/.env file:
 *    TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
 *    TWILIO_AUTH_TOKEN=your_auth_token
 *    TWILIO_PHONE_NUMBER=+1xxxxxxxxxx
 *    TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
 */

let twilioClient = null;

const getTwilioClient = () => {
  if (twilioClient) return twilioClient;

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  if (!accountSid || !authToken) {
    console.warn('[TwilioService] WARNING: TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN not set. SMS/WhatsApp will be skipped.');
    return null;
  }

  if (!accountSid.startsWith('AC')) {
    console.warn('[TwilioService] WARNING: TWILIO_ACCOUNT_SID appears invalid (should start with AC).');
    return null;
  }

  const twilio = require('twilio');
  twilioClient = twilio(accountSid, authToken);
  return twilioClient;
};

/**
 * Send an SMS message via Twilio
 * @param {string} toPhone - Recipient phone in E.164 format e.g. +919876543210
 * @param {string} message - Message text to send
 * @returns {boolean} - true if sent, false if skipped/failed
 */
const sendSMS = async (toPhone, message) => {
  if (!toPhone) {
    console.log('[TwilioService] No phone number provided. Skipping SMS.');
    return false;
  }

  // Normalize phone: ensure starts with +
  const normalizedPhone = toPhone.startsWith('+') ? toPhone : `+91${toPhone}`;

  const client = getTwilioClient();
  if (!client) {
    console.log(`[TwilioService] Twilio not configured. Skipping SMS to ${normalizedPhone}`);
    return false;
  }

  const fromPhone = process.env.TWILIO_PHONE_NUMBER;
  if (!fromPhone) {
    console.warn('[TwilioService] TWILIO_PHONE_NUMBER not set. Skipping SMS.');
    return false;
  }

  try {
    const result = await client.messages.create({
      body: message,
      from: fromPhone,
      to: normalizedPhone
    });
    console.log(`[TwilioService] SMS sent to ${normalizedPhone} | SID: ${result.sid}`);
    return true;
  } catch (err) {
    console.error(`[TwilioService] Failed to send SMS to ${normalizedPhone}:`, err.message);
    return false;
  }
};

/**
 * Send a medicine reminder WhatsApp message via Twilio (free-form body).
 * Sends actual medicine name, dosage, and scheduled time to the recipient.
 * @param {string} toPhone - Recipient phone in E.164 format e.g. +919876543210
 * @param {string} recipientName - Name of the message recipient
 * @param {string} medicineName - Name of the medicine
 * @param {string} dosage - Dosage of the medicine
 * @param {Date} scheduledTime - Scheduled time for the dose
 * @returns {boolean}
 */
const sendReminderWhatsApp = async (toPhone, recipientName, medicineName, dosage, scheduledTime) => {
  if (!toPhone) {
    console.log('[TwilioService] No phone number provided. Skipping WhatsApp.');
    return false;
  }

  const digits = toPhone.replace(/\D/g, '');

  const normalizedPhone =
    digits.startsWith('91')
      ? `+${digits}`
      : `+91${digits}`;

  const whatsappTo = `whatsapp:${normalizedPhone}`;
  const whatsappFrom = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';

  const client = getTwilioClient();
  if (!client) {
    console.log(`[TwilioService] Twilio not configured. Skipping WhatsApp to ${normalizedPhone}`);
    return false;
  }

  const dt = scheduledTime ? new Date(scheduledTime) : new Date();
  const dateStr = `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
  const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const body =
    `💊 *MedMinder Reminder*\n\n` +
    `Hello ${recipientName},\n\n` +
    `⏰ It's time to take your medication:\n` +
    `• *Medicine:* ${medicineName}\n` +
    `• *Dosage:* ${dosage}\n` +
    `• *Scheduled At:* ${timeStr} on ${dateStr}\n\n` +
    `Please take your dose and stay healthy! 🌟`;

  try {
    const result = await client.messages.create({
      from: whatsappFrom,
      body,
      to: whatsappTo
    });
    console.log(`[TwilioService] WhatsApp reminder sent to ${normalizedPhone} | SID: ${result.sid}`);
    return true;
  } catch (err) {
    console.error(`[TwilioService] Failed to send WhatsApp to ${normalizedPhone}:`, err.message);
    return false;
  }
};

/**
 * Send a missed-dose WhatsApp alert to a family member / caregiver.
 * @param {string} toPhone - Caregiver's phone
 * @param {string} caregiverName - Caregiver's name
 * @param {string} patientName - Patient's name
 * @param {string} medicineName - Medicine that was missed
 * @param {string} dosage - Dosage of the medicine
 * @param {Date} scheduledTime - Originally scheduled time
 * @returns {boolean}
 */
const sendMissedDoseWhatsApp = async (toPhone, caregiverName, patientName, medicineName, dosage, scheduledTime) => {
  if (!toPhone) {
    console.log('[TwilioService] No phone number provided. Skipping WhatsApp.');
    return false;
  }

  const normalizedPhone = toPhone.startsWith('+') ? toPhone : `+91${toPhone}`;
  const whatsappTo = `whatsapp:${normalizedPhone}`;
  const whatsappFrom = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';

  const client = getTwilioClient();
  if (!client) {
    console.log(`[TwilioService] Twilio not configured. Skipping WhatsApp to ${normalizedPhone}`);
    return false;
  }

  const dt = scheduledTime ? new Date(scheduledTime) : new Date();
  const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;

  const body =
    `🚨 *MedMinder Alert — Missed Dose*\n\n` +
    `Hello ${caregiverName},\n\n` +
    `⚠️ ${patientName} has *missed* their scheduled dose:\n` +
    `• *Medicine:* ${medicineName}\n` +
    `• *Dosage:* ${dosage}\n` +
    `• *Was Scheduled At:* ${timeStr} on ${dateStr}\n\n` +
    `Please check in with them and ensure they take it as soon as possible. 🙏`;

  try {
    const result = await client.messages.create({
      from: whatsappFrom,
      body,
      to: whatsappTo
    });
    console.log(`[TwilioService] Missed-dose WhatsApp alert sent to ${normalizedPhone} | SID: ${result.sid}`);
    return true;
  } catch (err) {
    console.error(`[TwilioService] Failed to send missed-dose WhatsApp to ${normalizedPhone}:`, err.message);
    return false;
  }
};

/**
 * Send OTP via SMS
 */
const sendOtpSMS = async (toPhone, name, otp) => {
  const message = `MedMinder: Hello ${name}, your login OTP is ${otp}. Valid for 10 minutes. Do not share this code.`;
  return sendSMS(toPhone, message);
};

/**
 * Send pill reminder via SMS
 */
const sendReminderSMS = async (toPhone, name, medicineName, dosage, scheduledTime) => {
  const timeStr = new Date(scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const message = `MedMinder Reminder: Hi ${name}, time to take your ${medicineName} (${dosage}) scheduled at ${timeStr}. Stay healthy!`;
  return sendSMS(toPhone, message);
};

/**
 * Send missed dose alert to caregiver via SMS
 */
const sendMissedDoseSMS = async (toPhone, caregiverName, patientName, medicineName, dosage) => {
  const message = `MedMinder ALERT: Hi ${caregiverName}, ${patientName} missed their dose of ${medicineName} (${dosage}). Please follow up.`;
  return sendSMS(toPhone, message);
};

module.exports = { sendSMS, sendOtpSMS, sendReminderSMS, sendMissedDoseSMS, sendReminderWhatsApp, sendMissedDoseWhatsApp };
