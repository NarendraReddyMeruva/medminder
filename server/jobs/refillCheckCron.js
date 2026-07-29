const cron = require('node-cron');
const Medicine = require('../models/Medicine');
const RefillReminder = require('../models/RefillReminder');
const User = require('../models/User');
const { sendSocketNotification } = require('../services/socketService');
const nodemailer = require('nodemailer');

const getTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: 'narendrareddy0312@gmail.com',
      pass: process.env.PASS ? process.env.PASS.replace(/\s+/g, "") : ""
    }
  });
};

const sendRefillEmail = async (email, name, medicineName, remaining, threshold) => {
  const transporter = getTransporter();
  const mailOptions = {
    from: 'narendrareddy0312@gmail.com',
    to: email,
    subject: `REFILL ALERT: ${medicineName} is running low`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #F59E0B; border-radius: 10px; background-color: #FFFBEB;">
        <h2 style="color: #D97706; text-align: center;">Low Stock Warning</h2>
        <hr style="border: 0; border-top: 1px solid #FCD34D; margin-bottom: 20px;"/>
        <p>Hello <strong>${name}</strong>,</p>
        <p>This is a reminder that your medication is running low and needs to be refilled soon.</p>
        
        <div style="background: white; border: 1px solid #FCD34D; border-radius: 8px; padding: 15px; margin: 20px 0;">
          <p style="margin: 5px 0;"><strong>Medicine Name:</strong> ${medicineName}</p>
          <p style="margin: 5px 0;"><strong>Remaining Quantity:</strong> ${remaining}</p>
          <p style="margin: 5px 0;"><strong>Low Stock Limit:</strong> ${threshold}</p>
        </div>

        <p>Please purchase a new supply to prevent missing scheduled doses.</p>
        <br/>
        <p>Stay healthy,<br/><strong>The Med-Reminder Team</strong></p>
      </div>
    `
  };
  await transporter.sendMail(mailOptions);
};

const startRefillCheckCron = () => {
  // Run daily at midnight: 0 0 * * *
  cron.schedule('0 0 * * *', async () => {
    try {
      console.log('Cron: Running daily stock refill check...');
      
      // Find all medicines below threshold
      const lowStockMedicines = await Medicine.find({
        isActive: true,
        $expr: { $lte: ['$remainingQuantity', '$lowStockThreshold'] }
      }).populate('userId');

      for (const medicine of lowStockMedicines) {
        const user = medicine.userId;
        if (!user) continue;

        // Check if there is already a pending reminder for this medicine
        const existingReminder = await RefillReminder.findOne({
          medicineId: medicine._id,
          userId: user._id,
          status: { $in: ['pending', 'notified'] }
        });

        if (!existingReminder) {
          // Create RefillReminder
          const reminder = new RefillReminder({
            medicineId: medicine._id,
            userId: user._id,
            triggerAtQuantity: medicine.lowStockThreshold,
            status: 'notified',
            reminderDate: new Date()
          });
          await reminder.save();

          // Socket notify
          sendSocketNotification(user._id, 'refill_alert', {
            message: `${medicine.name} is running low! Remaining: ${medicine.remainingQuantity}`,
            medicineId: medicine._id,
            remainingQuantity: medicine.remainingQuantity
          });

          // Email notify if enabled
          if (user.notificationPreferences.email) {
            try {
              await sendRefillEmail(
                user.email,
                user.name,
                medicine.name,
                medicine.remainingQuantity,
                medicine.lowStockThreshold
              );
            } catch (mailErr) {
              console.error(`Failed to send refill email to ${user.email}:`, mailErr);
            }
          }
        }
      }
    } catch (err) {
      console.error('Error in refill check cron:', err);
    }
  });
};

module.exports = startRefillCheckCron;
