const mongoose = require('mongoose');

const healthReportSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  periodStart: {
    type: Date,
    required: true
  },
  periodEnd: {
    type: Date,
    required: true
  },
  adherenceRate: {
    type: Number,
    required: true, // percentage (e.g. 85.5)
    default: 0
  },
  totalDoses: {
    type: Number,
    required: true,
    default: 0
  },
  takenCount: {
    type: Number,
    required: true,
    default: 0
  },
  missedCount: {
    type: Number,
    required: true,
    default: 0
  },
  skippedCount: {
    type: Number,
    required: true,
    default: 0
  },
  medicineWiseBreakdown: [
    {
      medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine' },
      name: String,
      dosage: String,
      total: Number,
      taken: Number,
      missed: Number,
      skipped: Number,
      adherenceRate: Number
    }
  ],
  pdfFileId: {
    type: mongoose.Schema.Types.ObjectId, // references generated PDF in GridFS
    default: null
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('HealthReport', healthReportSchema);
