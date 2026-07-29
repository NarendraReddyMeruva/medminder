const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  genericName: {
    type: String,
    trim: true
  },
  dosage: {
    type: String,
    required: true,
    trim: true // e.g. "500mg" or "10ml"
  },
  form: {
    type: String,
    enum: ['tablet', 'capsule', 'syrup', 'injection', 'drops'],
    required: true
  },
  photoFileId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null // References file in GridFS
  },
  qrCodeData: {
    type: String,
    default: '' // Holds generated base64 QR code or custom key
  },
  totalQuantity: {
    type: Number,
    required: true,
    default: 0
  },
  remainingQuantity: {
    type: Number,
    required: true,
    default: 0
  },
  lowStockThreshold: {
    type: Number,
    required: true,
    default: 5
  },
  instructions: {
    type: String,
    default: '' // e.g. "Take after food"
  },
  prescribedBy: {
    type: String,
    default: ''
  },
  expiryDate: {
    type: Date
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Medicine', medicineSchema);
