const DoseLog = require('../models/DoseLog');
const HealthReport = require('../models/HealthReport');
const Medicine = require('../models/Medicine');
const User = require('../models/User');
const PDFDocument = require('pdfkit');
const { getBucket } = require('../db');
const { Readable } = require('stream');

// HELPER: CALCULATE ADHERENCE METRICS
const calculateMetrics = async (userId, start, end) => {
  const query = {
    userId,
    scheduledTime: { $gte: start, $lte: end }
  };

  const logs = await DoseLog.find(query).populate('medicineId');
  const totalDoses = logs.length;
  const takenCount = logs.filter(l => l.status === 'taken').length;
  const missedCount = logs.filter(l => l.status === 'missed').length;
  const skippedCount = logs.filter(l => l.status === 'skipped').length;
  const adherenceRate = totalDoses > 0 ? parseFloat(((takenCount / totalDoses) * 100).toFixed(1)) : 100;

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

  return {
    totalDoses,
    takenCount,
    missedCount,
    skippedCount,
    adherenceRate,
    medicineWiseBreakdown,
    logs
  };
};

// GET ADHERENCE METRICS OVERVIEW
exports.getAdherenceOverview = async (req, res) => {
  try {
    let userId = req.user.id;
    if (req.query.userId && req.query.userId !== req.user.id) {
      const targetUser = await User.findById(req.query.userId);
      if (!targetUser) {
        return res.status(404).json({ message: 'Patient not found' });
      }
      const isLinked = targetUser.familyMembers.some(
        (m) => m.userId.toString() === req.user.id
      );
      if (!isLinked) {
        return res.status(403).json({ message: 'Access denied. You are not authorized to view this patient\'s reports.' });
      }
      userId = req.query.userId;
    }
    const { range } = req.query; // 'weekly', 'monthly', 'custom'
    let { startDate, endDate } = req.query;

    let start = new Date();
    let end = new Date();

    if (range === 'weekly') {
      start.setDate(start.getDate() - 7);
    } else if (range === 'monthly') {
      start.setMonth(start.getMonth() - 1);
    } else if (startDate && endDate) {
      start = new Date(startDate);
      end = new Date(endDate);
    } else {
      start.setDate(start.getDate() - 7); // Default to last 7 days
    }

    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    const metrics = await calculateMetrics(userId, start, end);
    res.status(200).json({
      periodStart: start,
      periodEnd: end,
      ...metrics
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error loading adherence statistics' });
  }
};

// EXPORT REPORT AS PDF
exports.exportPdfReport = async (req, res) => {
  try {
    let userId = req.user.id;
    if (req.query.userId && req.query.userId !== req.user.id) {
      const targetUser = await User.findById(req.query.userId);
      if (!targetUser) {
        return res.status(404).json({ message: 'Patient not found' });
      }
      const isLinked = targetUser.familyMembers.some(
        (m) => m.userId.toString() === req.user.id
      );
      if (!isLinked) {
        return res.status(403).json({ message: 'Access denied. You are not authorized to view this patient\'s reports.' });
      }
      userId = req.query.userId;
    }
    const { range, startDate, endDate } = req.query;

    let start = new Date();
    let end = new Date();

    if (range === 'weekly') {
      start.setDate(start.getDate() - 7);
    } else if (range === 'monthly') {
      start.setMonth(start.getMonth() - 1);
    } else if (startDate && endDate) {
      start = new Date(startDate);
      end = new Date(endDate);
    } else {
      start.setDate(start.getDate() - 7);
    }

    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    const user = await User.findById(userId);
    const metrics = await calculateMetrics(userId, start, end);

    // Create PDF document
    const doc = new PDFDocument({ margin: 50 });
    
    // Set headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=HealthReport_${start.toISOString().split('T')[0]}.pdf`);

    // Stream PDF directly to client response
    doc.pipe(res);

    // PDF Styling & Branding
    doc.fillColor('#4F46E5').fontSize(24).text('Medicine Reminder & Tracker', { align: 'center' });
    doc.fillColor('#1E1B4B').fontSize(14).text('Personal Health & Adherence Report', { align: 'center' });
    doc.moveDown(1.5);

    // Patient Details Table / Box
    doc.rect(50, doc.y, 500, 80).fill('#F8FAFC');
    doc.fillColor('#0F172A');
    doc.fontSize(10);
    doc.text(`Patient Name: ${user.name}`, 60, doc.y + 10);
    doc.text(`Email: ${user.email}`, 60, doc.y + 25);
    doc.text(`Report Period: ${start.toDateString()} to ${end.toDateString()}`, 60, doc.y + 40);
    doc.text(`Generated On: ${new Date().toDateString()}`, 60, doc.y + 55);
    doc.moveDown(3);

    // Metrics Summary
    doc.fillColor('#4F46E5').fontSize(16).text('Adherence Overview', 50, doc.y);
    doc.moveDown(0.5);

    doc.fillColor('#0F172A').fontSize(12);
    doc.text(`Total Scheduled Doses: ${metrics.totalDoses}`, 60, doc.y);
    doc.text(`Doses Taken: ${metrics.takenCount}`, 60, doc.y + 18);
    doc.text(`Doses Missed: ${metrics.missedCount}`, 60, doc.y + 36);
    doc.text(`Doses Skipped: ${metrics.skippedCount}`, 60, doc.y + 54);
    
    // Progress Adherence Ring Mock
    const complianceColor = metrics.adherenceRate >= 85 ? '#10B981' : (metrics.adherenceRate >= 60 ? '#F59E0B' : '#EF4444');
    doc.fillColor(complianceColor).fontSize(14).text(`Overall Adherence Rate: ${metrics.adherenceRate}%`, 60, doc.y + 75);
    doc.moveDown(7);

    // Medicine Breakdown
    doc.fillColor('#4F46E5').fontSize(16).text('Medicine Breakdown', 50, doc.y);
    doc.moveDown(0.5);

    let breakdownY = doc.y;
    doc.fillColor('#64748B').fontSize(10);
    doc.text('Medicine Name', 50, breakdownY);
    doc.text('Dosage', 200, breakdownY);
    doc.text('Taken/Total', 320, breakdownY);
    doc.text('Adherence', 450, breakdownY);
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

    doc.moveDown(2);
    doc.fillColor('#94A3B8').fontSize(9).text('Disclaimer: This report is automatically compiled based on application logs and is intended for informational reference. Please consult your physician regarding dosage schedules.', { align: 'center' });

    doc.end();
  } catch (err) {
    console.error(err);
    // Avoid double header issues
    if (!res.headersSent) {
      res.status(500).json({ message: 'Server error compiling PDF report' });
    }
  }
};
