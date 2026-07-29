const mongoose = require('mongoose');

const scheduleSchema = new mongoose.Schema({
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  frequency: {
    type: String,
    enum: ['daily', 'weekly', 'custom'],
    required: true,
    default: 'daily'
  },
  times: {
    type: [String], // e.g. ["08:00", "14:00", "21:00"]
    required: true
  },
  daysOfWeek: {
    type: [Number], // 0-6 for Sunday-Saturday (used if frequency is weekly)
    default: []
  },
  startDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  endDate: {
    type: Date
  },
  dosePerIntake: {
    type: Number,
    required: true,
    default: 1
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Schedule', scheduleSchema);
