const mongoose = require('mongoose');

const refillReminderSchema = new mongoose.Schema({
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
  triggerAtQuantity: {
    type: Number,
    required: true
  },
  reminderDate: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['pending', 'notified', 'refilled'],
    default: 'pending'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('RefillReminder', refillReminderSchema);
