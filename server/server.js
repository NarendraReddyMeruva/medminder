require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');

const { connectDB } = require('./db');
const { initSocket } = require('./services/socketService');

// Cron Jobs
const startReminderCron = require('./jobs/reminderCron');
const startMissedDoseCron = require('./jobs/missedDoseCron');
const startRefillCheckCron = require('./jobs/refillCheckCron');
const startWeeklyReportCron = require('./jobs/weeklyReportCron');

// Routes
const apiRoutes = require('./routes/apiRoutes');

const app = express();
const server = http.createServer(app);

// Connect to MongoDB
connectDB().then(() => {
  // Start Cron Jobs once DB is connected
  startReminderCron();
  startMissedDoseCron();
  startRefillCheckCron();
  startWeeklyReportCron();
  console.log('All Background Cron Jobs Started.');
});

// Configure Socket.io
initSocket(server);

// Security Middleware
app.use(mongoSanitize());

// General Middlewares
app.use(cors({
  origin: '*', // Allow development frontend
  credentials: true
}));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static assets if needed, otherwise just API
app.get('/', (req, res) => {
  res.json({ message: 'Medicine Reminder & Tracker API is running' });
});

// Bind API Routes
app.use('/api', apiRoutes);

// Global Error Handler Middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Error occurred:', err.message);
  res.status(500).json({
    message: err.message || 'An unexpected server error occurred',
    error: process.env.NODE_ENV === 'production' ? {} : err.stack
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server executing in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});
