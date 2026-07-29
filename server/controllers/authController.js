const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { sendOtpEmail, sendResetOtpEmail } = require('../services/emailService');
const { sendOtpSMS } = require('../services/twilioService');

const JWT_SECRET = process.env.JWT_SECRET || 'jwt_access_secret_key_12345';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'jwt_refresh_secret_key_12345';

// ─── Password Strength Validator ─────────────────────────────────────────────
const validatePasswordStrength = (password) => {
  const errors = [];
  if (password.length < 8)             errors.push('Password must be at least 8 characters long');
  if (!/[a-z]/.test(password))         errors.push('Password must contain at least one lowercase letter');
  if (!/[A-Z]/.test(password))         errors.push('Password must contain at least one uppercase letter');
  if (!/[0-9]/.test(password))         errors.push('Password must contain at least one number');
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password))
                                        errors.push('Password must contain at least one special character');

  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 8) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score++;

  const strength = score >= 4 ? 'strong' : score >= 2 ? 'medium' : 'weak';
  return { isValid: errors.length === 0, errors, strength };
};

// ─── REGISTER ─────────────────────────────────────────────────────────────────
exports.register = async (req, res) => {
  try {
    const { name, email, password, phone, role, timezone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    // Validate password strength
    const passCheck = validatePasswordStrength(password);
    if (!passCheck.isValid) {
      return res.status(400).json({ message: 'Password validation failed', errors: passCheck.errors });
    }

    const newUser = new User({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone ? phone.trim() : '',
      role: role || 'patient',
      timezone: timezone || 'UTC',
      isVerified: true,
      notificationPreferences: {
        push: true,
        sms: !!phone,
        email: true
      }
    });

    await newUser.save();
    console.log(`[Auth] New user registered: ${newUser.email} (${newUser.role})`);

    res.status(201).json({
      message: 'Registration successful! You can now log in.',
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role
      }
    });
  } catch (err) {
    console.error('[Auth] Registration error:', err);
    if (err.code === 11000) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }
    res.status(500).json({ message: 'Server error during registration', error: err.message });
  }
};

// ─── LOGIN (Step 1 – send OTP) ────────────────────────────────────────────────
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials. No account found with this email.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials. Wrong password.' });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.otp = otp;
    user.otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    await user.save();

    console.log(`[Auth] OTP generated for ${user.email}: ${otp}`);

    let emailSent = false;
    let smsSent = false;

    // Try to send OTP via Email
    try {
      await sendOtpEmail(user.email, user.name, otp);
      emailSent = true;
      console.log(`[Auth] OTP email sent to ${user.email}`);
    } catch (mailErr) {
      console.error('[Auth] Email OTP failed:', mailErr.message);
    }

    // Try to send OTP via SMS (Twilio) if phone exists
    if (user.phone) {
      try {
        smsSent = await sendOtpSMS(user.phone, user.name, otp);
      } catch (smsErr) {
        console.error('[Auth] SMS OTP failed:', smsErr.message);
      }
    }

    // In development, always print OTP to server console as backup
    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n====================================`);
      console.log(`[DEV] OTP for ${user.email}: ${otp}`);
      console.log(`====================================\n`);
    }

    if (!emailSent && !smsSent) {
      // In production, fail hard. In dev, still allow login with console OTP.
      if (process.env.NODE_ENV === 'production') {
        return res.status(500).json({ message: 'Failed to deliver OTP. Check your Gmail App Password configuration.' });
      }
    }

    res.status(200).json({
      message: emailSent
        ? `OTP sent to your email (${user.email}). Please enter it to continue.`
        : `OTP generated. Check your server console (development mode).`,
      requiresOTP: true,
      email: user.email,
      emailSent,
      smsSent
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({ message: 'Server error during login', error: err.message });
  }
};

// ─── VERIFY OTP (Step 2 – issue JWT) ─────────────────────────────────────────
exports.verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and OTP are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!user.otp || !user.otpExpires) {
      return res.status(400).json({ message: 'No OTP was requested. Please log in first.' });
    }

    if (new Date() > user.otpExpires) {
      return res.status(400).json({ message: 'OTP has expired. Please log in again to receive a new code.' });
    }

    if (user.otp !== otp.toString().trim()) {
      return res.status(400).json({ message: 'Invalid OTP code. Please check and try again.' });
    }

    // Clear OTP fields
    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save();

    // Generate JWT tokens
    const accessToken = jwt.sign(
      { id: user._id, role: user.role },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    const refreshToken = jwt.sign(
      { id: user._id },
      JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    );

    // Set refresh token as HttpOnly cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    console.log(`[Auth] OTP verified. User ${user.email} logged in successfully.`);

    res.status(200).json({
      message: 'Login successful!',
      token: accessToken,
      refreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatarUrl: user.avatarUrl,
        timezone: user.timezone,
        notificationPreferences: user.notificationPreferences,
        familyMembers: user.familyMembers
      }
    });
  } catch (err) {
    console.error('[Auth] OTP verification error:', err);
    res.status(500).json({ message: 'Server error during OTP verification', error: err.message });
  }
};

// ─── REFRESH TOKEN ────────────────────────────────────────────────────────────
exports.refreshToken = async (req, res) => {
  try {
    const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({ message: 'Access denied. No refresh token provided.' });
    }

    jwt.verify(refreshToken, JWT_REFRESH_SECRET, async (err, decoded) => {
      if (err) {
        return res.status(403).json({ message: 'Invalid or expired refresh token. Please log in again.' });
      }

      const user = await User.findById(decoded.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found.' });
      }

      const newAccessToken = jwt.sign(
        { id: user._id, role: user.role },
        JWT_SECRET,
        { expiresIn: '1h' }
      );

      res.status(200).json({ token: newAccessToken });
    });
  } catch (err) {
    console.error('[Auth] Refresh token error:', err);
    res.status(500).json({ message: 'Server error refreshing token', error: err.message });
  }
};

// ─── LOGOUT ───────────────────────────────────────────────────────────────────
exports.logout = (req, res) => {
  res.clearCookie('refreshToken');
  res.status(200).json({ message: 'Logged out successfully' });
};

// ─── GET PROFILE ──────────────────────────────────────────────────────────────
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password -otp -otpExpires');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(200).json(user);
  } catch (err) {
    console.error('[Auth] Get profile error:', err);
    res.status(500).json({ message: 'Server error retrieving profile' });
  }
};

// ─── UPDATE PROFILE ───────────────────────────────────────────────────────────
exports.updateProfile = async (req, res) => {
  try {
    const { name, phone, timezone, notificationPreferences } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (name)     user.name = name.trim();
    if (phone !== undefined) {
      const trimmedPhone = phone.trim();
      const oldPhone = user.phone;
      user.phone = trimmedPhone;
      if (trimmedPhone && !oldPhone && user.notificationPreferences) {
        user.notificationPreferences.sms = true;
      }
    }
    if (timezone) user.timezone = timezone;
    if (notificationPreferences) {
      user.notificationPreferences = {
        ...user.notificationPreferences,
        ...notificationPreferences
      };
    }

    await user.save();
    console.log(`[Auth] Profile updated for ${user.email}`);

    res.status(200).json({
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatarUrl: user.avatarUrl,
        timezone: user.timezone,
        notificationPreferences: user.notificationPreferences
      }
    });
  } catch (err) {
    console.error('[Auth] Update profile error:', err);
    res.status(500).json({ message: 'Server error updating profile' });
  }
};

// ─── FORGOT PASSWORD (Step 1 – Send OTP) ──────────────────────────────────────
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email address is required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email' });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.resetPasswordOtp = otp;
    user.resetPasswordOtpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    user.resetPasswordOtpVerified = false;
    await user.save();

    console.log(`[Auth] Forgot Password OTP generated for ${user.email}: ${otp}`);

    let emailSent = false;
    try {
      await sendResetOtpEmail(user.email, user.name, otp);
      emailSent = true;
    } catch (mailErr) {
      console.error('[Auth] Reset password email OTP failed:', mailErr.message);
    }

    // In development, print to console
    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n====================================`);
      console.log(`[DEV] Forgot Password OTP for ${user.email}: ${otp}`);
      console.log(`====================================\n`);
    }

    res.status(200).json({
      message: emailSent
        ? `Reset OTP sent to your email (${user.email}).`
        : `Reset OTP generated. Check your server console (development mode).`,
      email: user.email,
      emailSent
    });
  } catch (err) {
    console.error('[Auth] Forgot password error:', err);
    res.status(500).json({ message: 'Server error during forgot password', error: err.message });
  }
};

// ─── VERIFY FORGOT OTP (Step 2 – Verify code) ──────────────────────────────────
exports.verifyForgotOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and OTP are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!user.resetPasswordOtp || !user.resetPasswordOtpExpires) {
      return res.status(400).json({ message: 'No reset request found. Please request a code first.' });
    }

    if (new Date() > user.resetPasswordOtpExpires) {
      return res.status(400).json({ message: 'Reset OTP has expired. Please request a new one.' });
    }

    if (user.resetPasswordOtp !== otp.toString().trim()) {
      return res.status(400).json({ message: 'Invalid OTP code. Please check and try again.' });
    }

    // OTP matches! Set verified flag
    user.resetPasswordOtpVerified = true;
    await user.save();

    console.log(`[Auth] Forgot Password OTP verified for ${user.email}`);

    res.status(200).json({
      message: 'OTP verified successfully. You can now reset your password.',
      email: user.email
    });
  } catch (err) {
    console.error('[Auth] Verify forgot OTP error:', err);
    res.status(500).json({ message: 'Server error verifying reset OTP', error: err.message });
  }
};

// ─── RESET PASSWORD (Step 3 – Set new password) ──────────────────────────────
exports.resetPassword = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and new password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!user.resetPasswordOtpVerified) {
      return res.status(403).json({ message: 'Verification required. Please verify the OTP first.' });
    }

    // Validate password strength
    const passCheck = validatePasswordStrength(password);
    if (!passCheck.isValid) {
      return res.status(400).json({ message: 'Password validation failed', errors: passCheck.errors });
    }

    // Save the new password (model pre-save will bcrypt it)
    user.password = password;
    // Clear reset password fields
    user.resetPasswordOtp = undefined;
    user.resetPasswordOtpExpires = undefined;
    user.resetPasswordOtpVerified = false;

    await user.save();
    console.log(`[Auth] Password successfully reset for user: ${user.email}`);

    res.status(200).json({
      message: 'Password reset successful! You can now log in with your new password.'
    });
  } catch (err) {
    console.error('[Auth] Reset password error:', err);
    res.status(500).json({ message: 'Server error resetting password', error: err.message });
  }
};
