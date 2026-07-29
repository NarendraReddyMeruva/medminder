const Medicine = require('../models/Medicine');
const RefillReminder = require('../models/RefillReminder');

// GET LOW STOCK MEDICINES & REMINDERS
exports.getRefillList = async (req, res) => {
  try {
    const userId = req.user.id;

    // Find medicines where remaining quantity is below threshold
    const lowStockMedicines = await Medicine.find({
      userId,
      isActive: true,
      $expr: { $lte: ['$remainingQuantity', '$lowStockThreshold'] }
    });

    // Find pending reminders
    const reminders = await RefillReminder.find({
      userId,
      status: { $in: ['pending', 'notified'] }
    }).populate('medicineId');

    res.status(200).json({
      lowStockMedicines,
      reminders
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error loading refill list' });
  }
};

// MARK AS REFILLED AND UPDATE STOCK
exports.markRefilled = async (req, res) => {
  try {
    const userId = req.user.id;
    const medicineId = req.params.id;
    const { quantity } = req.body;

    const medicine = await Medicine.findOne({ _id: medicineId, userId });
    if (!medicine) {
      return res.status(404).json({ message: 'Medicine not found' });
    }

    const refillQty = Number(quantity);
    if (isNaN(refillQty) || refillQty <= 0) {
      return res.status(400).json({ message: 'A valid number for refill quantity is required' });
    }

    // Update quantities
    medicine.remainingQuantity += refillQty;
    medicine.totalQuantity = Math.max(medicine.totalQuantity, medicine.remainingQuantity);
    await medicine.save();

    // Mark associated RefillReminder as refilled
    await RefillReminder.updateMany(
      { medicineId, userId, status: { $in: ['pending', 'notified'] } },
      { status: 'refilled' }
    );

    res.status(200).json({
      message: 'Medicine restocked and reminders resolved',
      medicine
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error marking refill status' });
  }
};
