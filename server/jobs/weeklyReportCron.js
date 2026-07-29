const cron = require('node-cron');
const User = require('../models/User');
const DoseLog = require('../models/DoseLog');
const Medicine = require('../models/Medicine');
const HealthReport = require('../models/HealthReport');
const { getBucket } = require('../db');
const PDFDocument = require('pdfkit');
const nodemailer = require('nodemailer');
const { Writable } = require('stream');

const getTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: 'narendrareddy0312@gmail.com',
      pass: process.env.PASS ? process.env.PASS.replace(/\s+/g, "") : ""
    }
  });
};

const sendReportEmailWithPdf = async (email, name, pdfBuffer, filename) => {
  const transporter = getTransporter();
  const mailOptions = {
    from: 'narendrareddy0312@gmail.com',
    to: email,
    subject: `Weekly Adherence Report - ${name}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #4F46E5; border-radius: 10px; background-color: #F8FAFC;">
        <h2 style="color: #4F46E5; text-align: center;">Weekly Adherence Report</h2>
        <hr style="border: 0; border-top: 1px solid #CBD5E1; margin-bottom: 20px;"/>
        <p>Hello <strong>${name}</strong>,</p>
        <p>Your weekly health and medication adherence report has been compiled successfully. Please check the attached PDF document for complete logs, adherence statistics, and medicine breakdowns.</p>
        <p>This report compiles your medication intake from the past 7 days to help you and your physician review compliance trends.</p>
        <br/>
        <p>Stay healthy,<br/><strong>The Med-Reminder Team</strong></p>
      </div>
    `,
    attachments: [{
      filename: filename,
      content: pdfBuffer,
      contentType: 'application/pdf'
    }]
  };
  await transporter.sendMail(mailOptions);
};

const generatePdfBuffer = (user, metrics, start, end) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const buffers = [];

    doc.on('data', buffers.push.bind(buffers));
    doc.on('end', () => {
      const pdfData = Buffer.concat(buffers);
      resolve(pdfData);
    });
    doc.on('error', reject);

    // Title
    doc.fillColor('#4F46E5').fontSize(24).text('Medicine Reminder & Tracker', { align: 'center' });
    doc.fillColor('#1E1B4B').fontSize(14).text('Weekly Personal Compliance Sheet', { align: 'center' });
    doc.moveDown(1.5);

    // Patient card
    doc.rect(50, doc.y, 500, 80).fill('#F8FAFC');
    doc.fillColor('#0F172A');
    doc.fontSize(10);
    doc.text(`Patient: ${user.name}`, 60, doc.y + 10);
    doc.text(`Email: ${user.email}`, 60, doc.y + 25);
    doc.text(`Report Window: ${start.toDateString()} to ${end.toDateString()}`, 60, doc.y + 40);
    doc.text(`Created On: ${new Date().toDateString()}`, 60, doc.y + 55);
    doc.moveDown(3);

    // Summary
    doc.fillColor('#4F46E5').fontSize(16).text('Weekly Adherence Overview', 50, doc.y);
    doc.moveDown(0.5);

    doc.fillColor('#0F172A').fontSize(12);
    doc.text(`Scheduled Doses: ${metrics.totalDoses}`, 60, doc.y);
    doc.text(`Doses Taken: ${metrics.takenCount}`, 60, doc.y + 18);
    doc.text(`Doses Missed: ${metrics.missedCount}`, 60, doc.y + 36);
    doc.text(`Doses Skipped: ${metrics.skippedCount}`, 60, doc.y + 54);
    
    const complianceColor = metrics.adherenceRate >= 85 ? '#10B981' : (metrics.adherenceRate >= 60 ? '#F59E0B' : '#EF4444');
    doc.fillColor(complianceColor).fontSize(14).text(`Overall Compliance Score: ${metrics.adherenceRate}%`, 60, doc.y + 75);
    doc.moveDown(7);

    // Medicines Breakdown Table
    doc.fillColor('#4F46E5').fontSize(16).text('Medicine Adherence Breakdown', 50, doc.y);
    doc.moveDown(0.5);

    let breakdownY = doc.y;
    doc.fillColor('#64748B').fontSize(10);
    doc.text('Medicine Name', 50, breakdownY);
    doc.text('Dosage', 200, breakdownY);
    doc.text('Taken/Total', 320, breakdownY);
    doc.text('Compliance', 450, breakdownY);
    doc.moveDown(0.5);
    
    doc.strokeColor('#CBD5E1').lineWidth(1).moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.5);

    doc.fillColor('#0F172A');
    metrics.medicineWiseBreakdown.forEach((med) => {
      let currentY = doc.y;
      doc.text(med.name, 50, currentY);
      doc.text(med.dosage, 200, currentY);
      doc.text(`${med.taken}/${med.total}`, 320, currentY);
      doc.text(`${med.adherenceRate}%`, 450, currentY);
      doc.moveDown(1);
    });

    doc.end();
  });
};

const uploadBufferToGridFS = (pdfBuffer, filename) => {
  return new Promise((resolve, reject) => {
    try {
      const bucket = getBucket();
      const uploadStream = bucket.openUploadStream(filename, {
        contentType: 'application/pdf'
      });
      const fileId = uploadStream.id;

      const readableStream = new Readable();
      readableStream.push(pdfBuffer);
      readableStream.push(null);

      readableStream.pipe(uploadStream)
        .on('error', reject)
        .on('finish', () => resolve(fileId));
    } catch (err) {
      reject(err);
    }
  });
};

const compileAndSaveWeeklyReport = async (user) => {
  const start = new Date();
  start.setDate(start.getDate() - 7);
  start.setHours(0, 0, 0, 0);

  const end = new Date();
  end.setHours(23, 59, 59, 999);

  // Retrieve logs
  const logs = await DoseLog.find({
    userId: user._id,
    scheduledTime: { $gte: start, $lte: end }
  }).populate('medicineId');

  const totalDoses = logs.length;
  if (totalDoses === 0) return; // No logs to compile a report on

  const takenCount = logs.filter(l => l.status === 'taken').length;
  const missedCount = logs.filter(l => l.status === 'missed').length;
  const skippedCount = logs.filter(l => l.status === 'skipped').length;
  const adherenceRate = parseFloat(((takenCount / totalDoses) * 100).toFixed(1));

  // Medicine wise breakdown
  const medGroup = {};
  logs.forEach(log => {
    const med = log.medicineId;
    if (!med) return;
    const medIdStr = med._id.toString();

    if (!medGroup[medIdStr]) {
      medGroup[medIdStr] = {
        medicineId: med._id,
        name: med.name,
        dosage: med.dosage,
        total: 0,
        taken: 0,
        missed: 0,
        skipped: 0
      };
    }
    medGroup[medIdStr].total += 1;
    if (log.status === 'taken') medGroup[medIdStr].taken += 1;
    if (log.status === 'missed') medGroup[medIdStr].missed += 1;
    if (log.status === 'skipped') medGroup[medIdStr].skipped += 1;
  });

  const medicineWiseBreakdown = Object.values(medGroup).map(med => {
    med.adherenceRate = med.total > 0 ? parseFloat(((med.taken / med.total) * 100).toFixed(1)) : 100;
    return med;
  });

  const metrics = {
    totalDoses,
    takenCount,
    missedCount,
    skippedCount,
    adherenceRate,
    medicineWiseBreakdown
  };

  const filename = `WeeklyHealthReport_${user.name.replace(/\s+/g, '_')}_${start.toISOString().split('T')[0]}.pdf`;
  
  // Generate PDF in-memory buffer
  const pdfBuffer = await generatePdfBuffer(user, metrics, start, end);
  
  // Upload to MongoDB GridFS
  const pdfFileId = await uploadBufferToGridFS(pdfBuffer, filename);

  // Save report database record
  const healthReport = new HealthReport({
    userId: user._id,
    periodStart: start,
    periodEnd: end,
    adherenceRate,
    totalDoses,
    takenCount,
    missedCount,
    skippedCount,
    medicineWiseBreakdown,
    pdfFileId
  });
  await healthReport.save();

  // Send PDF via email if enabled
  if (user.notificationPreferences.email) {
    try {
      await sendReportEmailWithPdf(user.email, user.name, pdfBuffer, filename);
    } catch (mailErr) {
      console.error(`Failed to send weekly report email to ${user.email}:`, mailErr);
    }
  }
};

const startWeeklyReportCron = () => {
  // Sunday at midnight: 0 0 * * 0
  cron.schedule('0 0 * * 0', async () => {
    try {
      console.log('Cron: Starting weekly health reports generation...');
      const users = await User.find({ isVerified: true });
      for (const user of users) {
        await compileAndSaveWeeklyReport(user);
      }
    } catch (err) {
      console.error('Error in weekly health report cron:', err);
    }
  });
};

module.exports = startWeeklyReportCron;
