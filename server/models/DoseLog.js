const mongoose = require('mongoose');

const doseLogSchema = new mongoose.Schema({
  scheduleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Schedule',
    required: true
  },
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
  scheduledTime: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'taken', 'missed', 'skipped'],
    default: 'pending'
  },
  takenAt: {
    type: Date
  },
  actionSource: {
    type: String,
    enum: ['app', 'family', 'auto'],
    default: 'app'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('DoseLog', doseLogSchema);
