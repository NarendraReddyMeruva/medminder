const express = require('express');
const router = express.Router();

// Controllers
const authController = require('../controllers/authController');
const familyController = require('../controllers/familyController');
const medicineController = require('../controllers/medicineController');
const scheduleController = require('../controllers/scheduleController');
const doseLogController = require('../controllers/doseLogController');
const refillController = require('../controllers/refillController');
const reportController = require('../controllers/reportController');

// Middlewares
const authMiddleware = require('../middleware/authMiddleware');
const uploadMiddleware = require('../middleware/uploadMiddleware');
const mongoose = require('mongoose');
const { getBucket } = require('../db');
const rateLimit = require('express-rate-limit');

// Rate Limiter for Auth Routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: { message: 'Too many authentication attempts. Please try again later.' }
});

// ─── Auth / Profile & Family Routes ───────────────────────────────────────────
router.post('/auth/register', authLimiter, authController.register);
router.post('/auth/login', authLimiter, authController.login);
router.post('/auth/verify-otp', authLimiter, authController.verifyOtp);
router.post('/auth/refresh-token', authController.refreshToken);
router.post('/auth/logout', authController.logout);

// Protected Auth Profile Settings
router.get('/auth/profile', authMiddleware, authController.getProfile);
router.put('/auth/profile', authMiddleware, authController.updateProfile);

// Forgot Password Flow
router.post('/auth/forgot-password', authLimiter, authController.forgotPassword);
router.post('/auth/verify-forgot-otp', authLimiter, authController.verifyForgotOtp);
router.post('/auth/reset-password', authLimiter, authController.resetPassword);

// Family Members Linkage
router.post('/auth/family', authMiddleware, familyController.addFamilyMember);
router.get('/auth/family', authMiddleware, familyController.getFamilyMembers);
router.put('/auth/family/:id/approve', authMiddleware, familyController.approveFamilyMember);
router.delete('/auth/family/:id', authMiddleware, familyController.removeFamilyMember);
router.get('/auth/caregiver/dashboard', authMiddleware, familyController.getCaregiverDashboard);

// ─── Medicines Routes ──────────────────────────────────────────────────────────
router.get('/medicines', authMiddleware, medicineController.getMedicines);
router.post('/medicines', authMiddleware, uploadMiddleware.single('photo'), medicineController.createMedicine);
router.get('/medicines/:id', authMiddleware, medicineController.getMedicineDetails);
router.put('/medicines/:id', authMiddleware, uploadMiddleware.single('photo'), medicineController.updateMedicine);
router.delete('/medicines/:id', authMiddleware, medicineController.deleteMedicine);
router.get('/medicines/:id/qr', authMiddleware, medicineController.getQrCode);
router.post('/medicines/scan', authMiddleware, medicineController.scanQrCode);
router.put('/medicines/:id/refill', authMiddleware, medicineController.refillMedicine);

// ─── Schedules Routes ──────────────────────────────────────────────────────────
router.get('/schedules', authMiddleware, scheduleController.getSchedules);
router.post('/schedules', authMiddleware, scheduleController.createSchedule);
router.put('/schedules/:id', authMiddleware, scheduleController.updateSchedule);
router.delete('/schedules/:id', authMiddleware, scheduleController.deleteSchedule);

// ─── Dose Logs Routes ──────────────────────────────────────────────────────────
router.get('/doselogs/today', authMiddleware, doseLogController.getTodayDoses);
router.put('/doselogs/:id/take', authMiddleware, doseLogController.takeDose);
router.put('/doselogs/:id/skip', authMiddleware, doseLogController.skipDose);
router.get('/doselogs/missed', authMiddleware, doseLogController.getMissedDoses);

// ─── Refills Routes ─────────────────────────────────────────────────────────────
router.get('/refills', authMiddleware, refillController.getRefillList);
router.put('/refills/:id/mark-refilled', authMiddleware, refillController.markRefilled);

// ─── Reports Routes ────────────────────────────────────────────────────────────
router.get('/reports/overview', authMiddleware, reportController.getAdherenceOverview);
router.get('/reports/pdf', authMiddleware, reportController.exportPdfReport);

// ─── Image Serving Route (GridFS) ──────────────────────────────────────────────
router.get('/images/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid image ID format' });
    }

    const fileId = new mongoose.Types.ObjectId(req.params.id);
    const bucket = getBucket();

    // Verify file exists
    const files = await bucket.find({ _id: fileId }).toArray();
    if (!files || files.length === 0) {
      return res.status(404).json({ message: 'Image not found' });
    }

    // Set matching MIME type
    res.setHeader('Content-Type', files[0].contentType || 'image/jpeg');

    // Create stream download
    const downloadStream = bucket.openDownloadStream(fileId);
    downloadStream.on('error', (err) => {
      console.error('Error in download stream:', err);
      res.status(500).end();
    });

    downloadStream.pipe(res);
  } catch (err) {
    console.error('Error fetching image from GridFS:', err);
    res.status(500).json({ message: 'Server error serving image' });
  }
});

module.exports = router;
