const Medicine = require('../models/Medicine');
const Schedule = require('../models/Schedule');
const DoseLog = require('../models/DoseLog');
const { getBucket } = require('../db');
const qr = require('qrcode');
const { Readable } = require('stream');
const mongoose = require('mongoose');

// Helper to upload a buffer stream to GridFS
const uploadToGridFS = (buffer, filename, mimetype) => {
  return new Promise((resolve, reject) => {
    try {
      const bucket = getBucket();
      const uploadStream = bucket.openUploadStream(filename, {
        contentType: mimetype
      });
      const fileId = uploadStream.id;

      const readableStream = new Readable();
      readableStream.push(buffer);
      readableStream.push(null);

      readableStream.pipe(uploadStream)
        .on('error', (err) => reject(err))
        .on('finish', () => resolve(fileId));
    } catch (err) {
      reject(err);
    }
  });
};

// CREATE MEDICINE + GENERATE QR & INLINE SCHEDULE
exports.createMedicine = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      name, genericName, dosage, form, totalQuantity, remainingQuantity,
      lowStockThreshold, instructions, prescribedBy, expiryDate,
      // Inline Schedule fields
      frequency, times, daysOfWeek, startDate, endDate, dosePerIntake
    } = req.body;

    let photoFileId = null;

    // Handle medicine image upload to GridFS
    if (req.file) {
      photoFileId = await uploadToGridFS(req.file.buffer, req.file.originalname, req.file.mimetype);
    }

    // Create the Medicine document first
    const medicine = new Medicine({
      userId,
      name,
      genericName,
      dosage,
      form,
      photoFileId,
      totalQuantity: Number(totalQuantity) || 0,
      remainingQuantity: Number(remainingQuantity) || 0,
      lowStockThreshold: Number(lowStockThreshold) || 5,
      instructions,
      prescribedBy,
      expiryDate: expiryDate ? new Date(expiryDate) : null
    });

    await medicine.save();

    // Generate QR Code encoding details and medicine ID
    const qrPayload = JSON.stringify({
      medicineId: medicine._id,
      name: medicine.name,
      dosage: medicine.dosage,
      instructions: medicine.instructions,
      prescribedBy: medicine.prescribedBy
    });

    const qrCodeData = await qr.toDataURL(qrPayload);
    medicine.qrCodeData = qrCodeData;
    await medicine.save();

    // Create the Inline Schedule if timing parameters are provided
    let schedule = null;
    if (times && times.length > 0) {
      const parsedTimes = Array.isArray(times) ? times : JSON.parse(times);
      const parsedDaysOfWeek = daysOfWeek ? (Array.isArray(daysOfWeek) ? daysOfWeek : JSON.parse(daysOfWeek)) : [];

      schedule = new Schedule({
        medicineId: medicine._id,
        userId,
        frequency: frequency || 'daily',
        times: parsedTimes,
        daysOfWeek: parsedDaysOfWeek,
        startDate: startDate ? new Date(startDate) : new Date(),
        endDate: endDate ? new Date(endDate) : null,
        dosePerIntake: Number(dosePerIntake) || 1
      });

      await schedule.save();

      // Generate Dose Logs for today matching schedule times
      const today = new Date();
      for (const timeStr of parsedTimes) {
        const [hour, minute] = timeStr.split(':').map(Number);
        const scheduledTime = new Date(today.getFullYear(), today.getMonth(), today.getDate(), hour, minute, 0, 0);

        // Filter for specific days of week if schedule is weekly
        if (frequency === 'weekly' && parsedDaysOfWeek.length > 0) {
          if (!parsedDaysOfWeek.includes(scheduledTime.getDay())) {
            continue; // skip this day
          }
        }

        const doseLog = new DoseLog({
          scheduleId: schedule._id,
          medicineId: medicine._id,
          userId,
          scheduledTime,
          status: 'pending'
        });
        await doseLog.save();
      }
    }

    res.status(201).json({
      message: 'Medicine and Schedule successfully created.',
      medicine,
      schedule
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error creating medicine', error: err.message });
  }
};

// GET ALL MEDICINES
exports.getMedicines = async (req, res) => {
  try {
    const medicines = await Medicine.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json(medicines);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching medicines' });
  }
};

// GET MEDICINE DETAILS
exports.getMedicineDetails = async (req, res) => {
  try {
    const medicine = await Medicine.findOne({ _id: req.params.id, userId: req.user.id });
    if (!medicine) {
      return res.status(404).json({ message: 'Medicine not found' });
    }

    const schedule = await Schedule.findOne({ medicineId: medicine._id });
    const logs = await DoseLog.find({ medicineId: medicine._id }).sort({ scheduledTime: -1 }).limit(30);

    res.status(200).json({
      medicine,
      schedule,
      logs
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error retrieving medicine details' });
  }
};

// UPDATE MEDICINE
exports.updateMedicine = async (req, res) => {
  try {
    const {
      name, genericName, dosage, form, totalQuantity, remainingQuantity,
      lowStockThreshold, instructions, prescribedBy, expiryDate, isActive,
      // Schedule fields (optional — if provided, update the linked schedule)
      frequency, times, daysOfWeek, startDate, endDate, dosePerIntake
    } = req.body;

    const medicine = await Medicine.findOne({ _id: req.params.id, userId: req.user.id });
    if (!medicine) {
      return res.status(404).json({ message: 'Medicine not found' });
    }

    if (name) medicine.name = name;
    if (genericName) medicine.genericName = genericName;
    if (dosage) medicine.dosage = dosage;
    if (form) medicine.form = form;
    if (totalQuantity !== undefined) medicine.totalQuantity = Number(totalQuantity);
    if (remainingQuantity !== undefined) medicine.remainingQuantity = Number(remainingQuantity);
    if (lowStockThreshold !== undefined) medicine.lowStockThreshold = Number(lowStockThreshold);
    if (instructions !== undefined) medicine.instructions = instructions;
    if (prescribedBy !== undefined) medicine.prescribedBy = prescribedBy;
    if (expiryDate !== undefined) medicine.expiryDate = expiryDate ? new Date(expiryDate) : null;
    if (isActive !== undefined) medicine.isActive = isActive;

    if (req.file) {
      // Upload new image to GridFS
      medicine.photoFileId = await uploadToGridFS(req.file.buffer, req.file.originalname, req.file.mimetype);
    }

    // Refresh QR code if core info changed
    const qrPayload = JSON.stringify({
      medicineId: medicine._id,
      name: medicine.name,
      dosage: medicine.dosage,
      instructions: medicine.instructions,
      prescribedBy: medicine.prescribedBy
    });
    medicine.qrCodeData = await qr.toDataURL(qrPayload);

    await medicine.save();

    // ── Update Schedule / Reminder Times if provided ──────────────────────────
    let updatedSchedule = null;
    const hasScheduleData = times !== undefined;
    if (hasScheduleData) {
      const parsedTimes = Array.isArray(times) ? times : JSON.parse(times || '[]');
      const parsedDaysOfWeek = daysOfWeek
        ? (Array.isArray(daysOfWeek) ? daysOfWeek : JSON.parse(daysOfWeek))
        : [];

      // Find existing schedule or create a new one
      let schedule = await Schedule.findOne({ medicineId: medicine._id, userId: req.user.id });

      if (schedule) {
        // Update existing schedule
        if (frequency) schedule.frequency = frequency;
        if (parsedTimes.length > 0) schedule.times = parsedTimes;
        if (parsedDaysOfWeek) schedule.daysOfWeek = parsedDaysOfWeek;
        if (startDate) schedule.startDate = new Date(startDate);
        if (endDate !== undefined) schedule.endDate = endDate ? new Date(endDate) : null;
        if (dosePerIntake !== undefined) schedule.dosePerIntake = Number(dosePerIntake) || 1;
        await schedule.save();
      } else {
        // Create a new schedule if none existed
        schedule = new Schedule({
          medicineId: medicine._id,
          userId: req.user.id,
          frequency: frequency || 'daily',
          times: parsedTimes,
          daysOfWeek: parsedDaysOfWeek,
          startDate: startDate ? new Date(startDate) : new Date(),
          endDate: endDate ? new Date(endDate) : null,
          dosePerIntake: Number(dosePerIntake) || 1
        });
        await schedule.save();
      }

      // Delete old pending dose logs (not yet taken/missed) and regenerate
      await DoseLog.deleteMany({
        scheduleId: schedule._id,
        status: 'pending',
        scheduledTime: { $gte: new Date() }
      });

      // Regenerate pending dose logs for today onward matching new times
      if (schedule.isActive && schedule.times.length > 0) {
        const today = new Date();
        for (const timeStr of schedule.times) {
          const [hour, minute] = timeStr.split(':').map(Number);
          const scheduledTime = new Date(
            today.getFullYear(), today.getMonth(), today.getDate(), hour, minute, 0, 0
          );

          if (scheduledTime < new Date()) continue; // skip past times for today

          if (schedule.frequency === 'weekly' && schedule.daysOfWeek.length > 0) {
            if (!schedule.daysOfWeek.includes(scheduledTime.getDay())) continue;
          }

          const doseLog = new DoseLog({
            scheduleId: schedule._id,
            medicineId: medicine._id,
            userId: req.user.id,
            scheduledTime,
            status: 'pending'
          });
          await doseLog.save();
        }
      }

      updatedSchedule = schedule;
      console.log(`[MedicineController] Schedule updated for medicine ${medicine._id}`);
    }

    res.status(200).json({
      message: 'Medicine updated successfully',
      medicine,
      schedule: updatedSchedule
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error updating medicine', error: err.message });
  }
};

// DELETE MEDICINE
exports.deleteMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!medicine) {
      return res.status(404).json({ message: 'Medicine not found' });
    }

    // Delete schedules and logs associated with it
    await Schedule.deleteMany({ medicineId: medicine._id });
    await DoseLog.deleteMany({ medicineId: medicine._id });

    // GridFS clean up could be triggered here (bucket.delete)
    if (medicine.photoFileId) {
      try {
        const bucket = getBucket();
        await bucket.delete(medicine.photoFileId);
      } catch (gridErr) {
        console.error('Failed to delete image from GridFS:', gridErr);
      }
    }

    res.status(200).json({ message: 'Medicine and related schedules/logs deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error deleting medicine' });
  }
};

// QR CODE GEN / RETRIEVE
exports.getQrCode = async (req, res) => {
  try {
    const medicine = await Medicine.findOne({ _id: req.params.id, userId: req.user.id });
    if (!medicine) {
      return res.status(404).json({ message: 'Medicine not found' });
    }
    res.status(200).json({ qrCodeData: medicine.qrCodeData });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error generating QR code' });
  }
};

// SCAN QR AND AUTOFILL DETAILS / LOCATE MEDICINE
exports.scanQrCode = async (req, res) => {
  try {
    const { qrCodeData } = req.body;
    if (!qrCodeData) {
      return res.status(400).json({ message: 'No QR Code data supplied' });
    }

    // Try parsing QR payload to see if it is from our app
    try {
      const payload = JSON.parse(qrCodeData);
      if (payload.medicineId) {
        // Look up medicine for this user
        const medicine = await Medicine.findOne({ _id: payload.medicineId, userId: req.user.id });
        if (medicine) {
          return res.status(200).json({
            found: true,
            medicine,
            source: 'database'
          });
        }

        // If not found in DB but structure is valid, return details to auto-fill
        return res.status(200).json({
          found: false,
          medicineDetails: {
            name: payload.name || '',
            dosage: payload.dosage || '',
            instructions: payload.instructions || '',
            prescribedBy: payload.prescribedBy || ''
          },
          source: 'qr_payload'
        });
      }
    } catch (parseErr) {
      // QR Code might be plain text from outside the app (e.g. barcode / generic drug code)
      return res.status(200).json({
        found: false,
        medicineDetails: {
          name: qrCodeData,
          dosage: '',
          instructions: '',
          prescribedBy: ''
        },
        source: 'text'
      });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error scanning QR Code' });
  }
};

// REFILL MEDICINE STOCK
exports.refillMedicine = async (req, res) => {
  try {
    const { quantity } = req.body;
    const medicine = await Medicine.findOne({ _id: req.params.id, userId: req.user.id });
    if (!medicine) {
      return res.status(404).json({ message: 'Medicine not found' });
    }

    const refillQty = Number(quantity);
    if (isNaN(refillQty) || refillQty <= 0) {
      return res.status(400).json({ message: 'Please specify a valid quantity greater than 0' });
    }

    medicine.remainingQuantity += refillQty;
    medicine.totalQuantity = Math.max(medicine.totalQuantity, medicine.remainingQuantity);
    await medicine.save();

    res.status(200).json({
      message: 'Medicine successfully refilled',
      medicine
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error refilling stock' });
  }
};
