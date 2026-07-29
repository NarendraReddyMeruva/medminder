const mongoose = require('mongoose');

const familyNotificationSchema = new mongoose.Schema({
  fromUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  toFamilyMemberId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine'
  },
  doseLogId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DoseLog'
  },
  type: {
    type: String,
    enum: ['missed_dose', 'low_stock', 'taken_confirmation'],
    required: true
  },
  channel: {
    type: String,
    enum: ['push', 'sms', 'email'],
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'sent', 'failed'],
    default: 'pending'
  },
  sentAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('FamilyNotification', familyNotificationSchema);
