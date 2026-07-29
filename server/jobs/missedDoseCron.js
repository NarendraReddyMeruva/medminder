const cron = require('node-cron');
const DoseLog = require('../models/DoseLog');
const User = require('../models/User');
const FamilyNotification = require('../models/FamilyNotification');
const { sendSocketNotification } = require('../services/socketService');
const { sendMissedDoseEmail } = require('../services/emailService');
const { sendMissedDoseSMS, sendMissedDoseWhatsApp } = require('../services/twilioService');

const startMissedDoseCron = () => {
  // Run every 15 minutes to catch doses 30+ minutes overdue
  cron.schedule('*/15 * * * *', async () => {
    try {
      const now = new Date();
      const thirtyMinutesAgo = new Date(now.getTime() - 30 * 60 * 1000);

      // Find doses that are still "pending" but were scheduled 30+ minutes ago
      const lateDoses = await DoseLog.find({
        status: 'pending',
        scheduledTime: { $lt: thirtyMinutesAgo }
      }).populate('medicineId').populate('userId');

      if (lateDoses.length > 0) {
        console.log(`[MissedDoseCron] Processing ${lateDoses.length} overdue dose(s)`);
      }

      for (const dose of lateDoses) {
        // Mark dose as missed in MongoDB
        dose.status = 'missed';
        await dose.save();

        const patient = dose.userId;
        const medicine = dose.medicineId;

        if (!patient || !medicine) continue;

        console.log(`[MissedDoseCron] Marked missed: ${medicine.name} for ${patient.email}`);

        // Get patient with populated family members
        const patientRecord = await User.findById(patient._id).populate('familyMembers.userId');

        // Notify all APPROVED linked family members / caregivers only
        for (const member of patientRecord.familyMembers) {
          // Skip unapproved (pending) family members
          if (member.status !== 'approved') {
            console.log(`[MissedDoseCron] Skipping unapproved member ${member.userId}`);
            continue;
          }

          const caregiver = member.userId;
          if (!caregiver) continue;

          // Create family notification record
          const famNotification = new FamilyNotification({
            fromUserId: patient._id,
            toFamilyMemberId: caregiver._id,
            medicineId: medicine._id,
            doseLogId: dose._id,
            type: 'missed_dose',
            channel: 'push',
            status: 'pending'
          });

          // 1. Real-time socket notification to caregiver
          const socketSent = sendSocketNotification(caregiver._id, 'family_alert', {
            type: 'missed_dose',
            patientName: patient.name,
            medicineName: medicine.name,
            dosage: medicine.dosage,
            scheduledTime: dose.scheduledTime
          });

          if (socketSent) {
            famNotification.status = 'sent';
            famNotification.channel = 'push';
          }

          // 2. Email notification to caregiver
          if (caregiver.notificationPreferences?.email !== false) {
            try {
              await sendMissedDoseEmail(
                caregiver.email,
                caregiver.name,
                patient.name,
                medicine.name,
                medicine.dosage,
                dose.scheduledTime
              );
              famNotification.status = 'sent';
              famNotification.channel = 'email';
              console.log(`[MissedDoseCron] Alert email sent to caregiver ${caregiver.email}`);
            } catch (emailErr) {
              console.error(`[MissedDoseCron] Email alert failed for ${caregiver.email}:`, emailErr.message);
            }
          }

          // 3. SMS notification to caregiver via Twilio
          if (caregiver.phone) {
            try {
              const smsSent = await sendMissedDoseSMS(
                caregiver.phone,
                caregiver.name,
                patient.name,
                medicine.name,
                medicine.dosage
              );
              if (smsSent) {
                famNotification.status = 'sent';
                famNotification.channel = 'sms';
                console.log(`[MissedDoseCron] Alert SMS sent to caregiver ${caregiver.phone}`);
              }
            } catch (smsErr) {
              console.error(`[MissedDoseCron] SMS alert failed for ${caregiver.phone}:`, smsErr.message);
            }

            // 4. WhatsApp missed-dose alert to caregiver
            try {
              const waSent = await sendMissedDoseWhatsApp(
                caregiver.phone,
                caregiver.name,
                patient.name,
                medicine.name,
                medicine.dosage,
                dose.scheduledTime
              );
              if (waSent) {
                famNotification.status = 'sent';
                console.log(`[MissedDoseCron] Alert WhatsApp sent to caregiver ${caregiver.phone}`);
              }
            } catch (waErr) {
              console.error(`[MissedDoseCron] WhatsApp alert failed for ${caregiver.phone}:`, waErr.message);
            }
          }

          await famNotification.save();
        }
      }
    } catch (err) {
      console.error('[MissedDoseCron] Error:', err);
    }
  });

  console.log('[MissedDoseCron] Missed dose cron started (runs every 15 minutes)');
};

module.exports = startMissedDoseCron;
