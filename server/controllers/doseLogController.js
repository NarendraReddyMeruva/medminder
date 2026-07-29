const DoseLog = require('../models/DoseLog');
const Schedule = require('../models/Schedule');
const Medicine = require('../models/Medicine');

// Helper to auto-generate today's dose logs if they do not exist
const generateTodayLogsIfMissing = async (userId) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  // Check if logs already exist for today
  const existingCount = await DoseLog.countDocuments({
    userId,
    scheduledTime: { $gte: startOfDay, $lte: endOfDay }
  });

  if (existingCount > 0) return; // Logs already exist

  // Find active schedules for the user
  const activeSchedules = await Schedule.find({ userId, isActive: true });
  const today = new Date();
  const currentDayOfWeek = today.getDay();

  for (const schedule of activeSchedules) {
    // Check weekday filter if weekly
    if (schedule.frequency === 'weekly' && schedule.daysOfWeek.length > 0) {
      if (!schedule.daysOfWeek.includes(currentDayOfWeek)) {
        continue; // Skip if today is not scheduled
      }
    }

    for (const timeStr of schedule.times) {
      const [hour, minute] = timeStr.split(':').map(Number);
      const scheduledTime = new Date(today.getFullYear(), today.getMonth(), today.getDate(), hour, minute, 0, 0);

      // Save a new DoseLog
      const doseLog = new DoseLog({
        scheduleId: schedule._id,
        medicineId: schedule.medicineId,
        userId,
        scheduledTime,
        status: 'pending'
      });
      await doseLog.save();
    }
  }
};

// GET TODAY'S DOSES
exports.getTodayDoses = async (req, res) => {
  try {
    const userId = req.user.id;

    // Check and populate missing logs first
    await generateTodayLogsIfMissing(userId);

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const doses = await DoseLog.find({
      userId,
      scheduledTime: { $gte: startOfDay, $lte: endOfDay }
    }).populate('medicineId').sort({ scheduledTime: 1 });

    res.status(200).json(doses);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error retrieving today\'s doses' });
  }
};

// MARK AS TAKEN
exports.takeDose = async (req, res) => {
  try {
    const doseLog = await DoseLog.findOne({ _id: req.params.id, userId: req.user.id }).populate('medicineId');
    if (!doseLog) {
      return res.status(404).json({ message: 'Dose log not found' });
    }

    if (doseLog.status === 'taken') {
      return res.status(400).json({ message: 'Dose is already marked as taken' });
    }

    const prevStatus = doseLog.status;
    doseLog.status = 'taken';
    doseLog.takenAt = new Date();
    doseLog.actionSource = req.body.actionSource || 'app';
    await doseLog.save();

    // Deduct stock quantity of the associated medicine
    const medicine = doseLog.medicineId;
    if (medicine) {
      // Find dose intake quantity from schedule
      const schedule = await Schedule.findById(doseLog.scheduleId);
      const doseQty = schedule ? schedule.dosePerIntake : 1;
      
      // Only deduct if previous status wasn't already taking stock (e.g. pending/missed/skipped)
      medicine.remainingQuantity = Math.max(0, medicine.remainingQuantity - doseQty);
      await medicine.save();
    }

    res.status(200).json({ message: 'Dose marked as taken successfully', doseLog });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error updating dose log' });
  }
};

// MARK AS SKIPPED
exports.skipDose = async (req, res) => {
  try {
    const doseLog = await DoseLog.findOne({ _id: req.params.id, userId: req.user.id });
    if (!doseLog) {
      return res.status(404).json({ message: 'Dose log not found' });
    }

    doseLog.status = 'skipped';
    doseLog.takenAt = undefined;
    await doseLog.save();

    res.status(200).json({ message: 'Dose marked as skipped', doseLog });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error updating dose log' });
  }
};

// GET MISSED DOSES
exports.getMissedDoses = async (req, res) => {
  try {
    const missed = await DoseLog.find({
      userId: req.user.id,
      status: 'missed'
    }).populate('medicineId').sort({ scheduledTime: -1 });
    
    res.status(200).json(missed);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error retrieving missed doses' });
  }
};
