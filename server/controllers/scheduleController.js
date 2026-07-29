const Schedule = require('../models/Schedule');
const DoseLog = require('../models/DoseLog');

exports.createSchedule = async (req, res) => {
  try {
    const userId = req.user.id;
    const { medicineId, frequency, times, daysOfWeek, startDate, endDate, dosePerIntake } = req.body;

    const schedule = new Schedule({
      medicineId,
      userId,
      frequency,
      times,
      daysOfWeek,
      startDate: startDate ? new Date(startDate) : new Date(),
      endDate: endDate ? new Date(endDate) : null,
      dosePerIntake: Number(dosePerIntake) || 1
    });

    await schedule.save();

    // Create Dose logs for today matching schedule times
    const today = new Date();
    for (const timeStr of times) {
      const [hour, minute] = timeStr.split(':').map(Number);
      const scheduledTime = new Date(today.getFullYear(), today.getMonth(), today.getDate(), hour, minute, 0, 0);

      // Verify matching weekday
      if (frequency === 'weekly' && daysOfWeek.length > 0) {
        if (!daysOfWeek.includes(scheduledTime.getDay())) {
          continue;
        }
      }

      const doseLog = new DoseLog({
        scheduleId: schedule._id,
        medicineId,
        userId,
        scheduledTime,
        status: 'pending'
      });
      await doseLog.save();
    }

    res.status(201).json({ message: 'Schedule created successfully', schedule });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error creating schedule' });
  }
};

exports.getSchedules = async (req, res) => {
  try {
    const schedules = await Schedule.find({ userId: req.user.id }).populate('medicineId');
    res.status(200).json(schedules);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching schedules' });
  }
};

exports.updateSchedule = async (req, res) => {
  try {
    const { frequency, times, daysOfWeek, startDate, endDate, dosePerIntake, isActive } = req.body;
    const schedule = await Schedule.findOne({ _id: req.params.id, userId: req.user.id });
    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }

    if (frequency) schedule.frequency = frequency;
    if (times) schedule.times = times;
    if (daysOfWeek) schedule.daysOfWeek = daysOfWeek;
    if (startDate) schedule.startDate = new Date(startDate);
    if (endDate !== undefined) schedule.endDate = endDate ? new Date(endDate) : null;
    if (dosePerIntake !== undefined) schedule.dosePerIntake = Number(dosePerIntake);
    if (isActive !== undefined) schedule.isActive = isActive;

    await schedule.save();

    // Clean up future pending logs and recreate them
    await DoseLog.deleteMany({ scheduleId: schedule._id, status: 'pending', scheduledTime: { $gte: new Date() } });

    if (schedule.isActive) {
      const today = new Date();
      for (const timeStr of schedule.times) {
        const [hour, minute] = timeStr.split(':').map(Number);
        const scheduledTime = new Date(today.getFullYear(), today.getMonth(), today.getDate(), hour, minute, 0, 0);

        if (scheduledTime >= new Date()) {
          if (schedule.frequency === 'weekly' && schedule.daysOfWeek.length > 0) {
            if (!schedule.daysOfWeek.includes(scheduledTime.getDay())) {
              continue;
            }
          }

          const doseLog = new DoseLog({
            scheduleId: schedule._id,
            medicineId: schedule.medicineId,
            userId: req.user.id,
            scheduledTime,
            status: 'pending'
          });
          await doseLog.save();
        }
      }
    }

    res.status(200).json({ message: 'Schedule updated successfully', schedule });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error updating schedule' });
  }
};

exports.deleteSchedule = async (req, res) => {
  try {
    const schedule = await Schedule.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!schedule) {
      return res.status(404).json({ message: 'Schedule not found' });
    }

    // Delete pending logs
    await DoseLog.deleteMany({ scheduleId: schedule._id });

    res.status(200).json({ message: 'Schedule deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error deleting schedule' });
  }
};
