const cron = require('node-cron');
const DoseLog = require('../models/DoseLog');
const User = require('../models/User');
const { sendSocketNotification } = require('../services/socketService');
const { sendReminderEmail } = require('../services/emailService');
const { sendReminderSMS, sendReminderWhatsApp } = require('../services/twilioService');

const startReminderCron = () => {
  // Run every minute to check for due doses
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      // Check doses scheduled in the last 2 minutes (to handle cron drift)
      const twoMinutesAgo = new Date(now.getTime() - 2 * 60 * 1000);

      const dueDoses = await DoseLog.find({
        status: 'pending',
        scheduledTime: { $gte: twoMinutesAgo, $lte: now }
      }).populate('medicineId').populate('userId');

      if (dueDoses.length > 0) {
        console.log(`[ReminderCron] ${dueDoses.length} due dose(s) at ${now.toLocaleTimeString()}`);
      }

      for (const dose of dueDoses) {
        const patient = dose.userId;
        const medicine = dose.medicineId;

        if (!patient || !medicine) continue;

        const reminderPayload = {
          message: `⏰ Time to take your ${medicine.name} (${medicine.dosage})!`,
          doseLog: {
            id: dose._id,
            medicineName: medicine.name,
            dosage: medicine.dosage,
            instructions: medicine.instructions || '',
            scheduledTime: dose.scheduledTime
          }
        };

        // 1. Real-time browser notification via Socket.io
        const socketSent = sendSocketNotification(patient._id, 'pill_reminder', reminderPayload);
        if (socketSent) {
          console.log(`[ReminderCron] Socket notification sent to user ${patient._id}`);
        }

        // 2. Email reminder (if user has email notifications enabled)
        if (patient.notificationPreferences?.email !== false) {
          try {
            await sendReminderEmail(
              patient.email,
              patient.name,
              medicine.name,
              medicine.dosage,
              dose.scheduledTime
            );
          } catch (emailErr) {
            console.error(`[ReminderCron] Email reminder failed for ${patient.email}:`, emailErr.message);
          }
        }

        // 3. SMS reminder via Twilio to patient (if SMS notifications enabled and phone set)
        if (patient.notificationPreferences?.sms && patient.phone) {
          try {
            await sendReminderSMS(
              patient.phone,
              patient.name,
              medicine.name,
              medicine.dosage,
              dose.scheduledTime
            );
          } catch (smsErr) {
            console.error(`[ReminderCron] SMS reminder failed for ${patient.phone}:`, smsErr.message);
          }
        }

        // 4. WhatsApp reminder to patient via Twilio free-form message
        if (patient.phone) {
          try {
            await sendReminderWhatsApp(
              patient.phone,
              patient.name,
              medicine.name,
              medicine.dosage,
              dose.scheduledTime
            );
          } catch (waErr) {
            console.error(`[ReminderCron] WhatsApp reminder failed for ${patient.phone}:`, waErr.message);
          }
        }

        // 5. Notify approved family members about the reminder
        try {
          const patientRecord = await User.findById(patient._id).populate('familyMembers.userId');
          for (const member of patientRecord.familyMembers) {
            // Only notify approved family members
            if (member.status !== 'approved') continue;
            const familyUser = member.userId;
            if (!familyUser) continue;

            const familyMessage = `MedMinder: ${patient.name} needs to take ${medicine.name} (${medicine.dosage}) now. Please remind them!`;

            // SMS to family member
            if (familyUser.phone) {
              try {
                await sendReminderSMS(
                  familyUser.phone,
                  familyUser.name,
                  medicine.name,
                  medicine.dosage,
                  dose.scheduledTime
                );
                console.log(`[ReminderCron] Family SMS sent to ${familyUser.phone}`);
              } catch (fSmsErr) {
                console.error(`[ReminderCron] Family SMS failed for ${familyUser.phone}:`, fSmsErr.message);
              }

              // WhatsApp to family member
              try {
                await sendReminderWhatsApp(
                  familyUser.phone,
                  familyUser.name,
                  medicine.name,
                  medicine.dosage,
                  dose.scheduledTime
                );
                console.log(`[ReminderCron] Family WhatsApp sent to ${familyUser.phone}`);
              } catch (fWaErr) {
                console.error(`[ReminderCron] Family WhatsApp failed for ${familyUser.phone}:`, fWaErr.message);
              }
            }

            // Socket notification to family member
            sendSocketNotification(familyUser._id, 'family_alert', {
              type: 'reminder',
              patientName: patient.name,
              medicineName: medicine.name,
              dosage: medicine.dosage,
              scheduledTime: dose.scheduledTime
            });
          }
        } catch (familyErr) {
          console.error(`[ReminderCron] Error notifying family members:`, familyErr.message);
        }
      }
    } catch (err) {
      console.error('[ReminderCron] Error in reminder cron:', err);
    }
  });

  console.log('[ReminderCron] Medication reminder cron started (runs every minute)');
};

module.exports = startReminderCron;
