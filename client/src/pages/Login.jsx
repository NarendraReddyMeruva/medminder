import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, KeyRound } from 'lucide-react';

const Login = () => {
  const { login, verifyOtp, forgotPassword, verifyForgotOtp, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionExpired = searchParams.get('expired') === 'true';

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [requiresOtp, setRequiresOtp] = useState(false);

  // Forgot password states
  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'reset_otp' | 'reset_password'
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Status states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState(sessionExpired ? 'Your session has expired. Please log in again.' : '');

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');

    try {
      const res = await login(email, password);
      if (res.requiresOTP) {
        setRequiresOtp(true);
        setInfo('An OTP code was sent to your email address.');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await verifyOtp(email, otp);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Verification failed. Invalid OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');

    try {
      const res = await forgotPassword(email);
      setMode('reset_otp');
      setOtp('');
      setInfo(res.message || 'An OTP has been sent to your email for password reset.');
    } catch (err) {
      setError(err.message || 'Failed to send OTP code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyForgotOtpSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');

    try {
      await verifyForgotOtp(email, otp);
      setMode('reset_password');
      setInfo('OTP verified. Please enter a new password.');
    } catch (err) {
      setError(err.message || 'Verification failed. Invalid OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');

    try {
      const res = await resetPassword(email, newPassword);
      setMode('login');
      setNewPassword('');
      setPassword('');
      setInfo(res.message || 'Password reset successfully. You can now login.');
    } catch (err) {
      setError(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const getHeaderTitle = () => {
    if (requiresOtp) return 'Enter Security Code';
    if (mode === 'forgot') return 'Forgot Password';
    if (mode === 'reset_otp') return 'Verify Reset Code';
    if (mode === 'reset_password') return 'Set New Password';
    return 'Sign in to MedMinder';
  };

  const getHeaderDesc = () => {
    if (requiresOtp) return `Verification code sent to ${email}`;
    if (mode === 'forgot') return 'Enter your email to receive a password reset OTP';
    if (mode === 'reset_otp') return `Enter the 6-digit OTP code sent to ${email}`;
    if (mode === 'reset_password') return 'Choose a strong new password for your account';
    return 'Keep track of your family\'s medication schedule';
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-tr from-brand-900 via-indigo-950 to-slate-900 px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 rounded-2xl bg-white/95 p-6 shadow-2xl backdrop-blur-md sm:p-10 border border-white/20">
        
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <span className="text-5xl mb-2">💊</span>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
            {getHeaderTitle()}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {getHeaderDesc()}
          </p>
        </div>

        {/* Notices */}
        {error && (
          <div className="rounded-lg bg-red-50 p-3 border border-red-200 text-sm font-semibold text-red-600">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-lg bg-indigo-50 p-3 border border-indigo-200 text-sm font-semibold text-indigo-700">
            {info}
          </div>
        )}

        {/* Auth Forms */}
        {requiresOtp ? (
          <form className="mt-6 space-y-6" onSubmit={handleOtpSubmit}>
            <div>
              <label htmlFor="otp" className="block text-xs font-bold uppercase tracking-wider text-slate-500 text-center mb-2">
                6-Digit Email OTP
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <KeyRound size={18} />
                </span>
                <input
                  type="text"
                  maxLength={6}
                  id="otp"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  required
                  placeholder="Enter 6 digit OTP"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-center text-xl font-extrabold tracking-[8px] text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="flex w-full justify-center rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition focus:outline-none disabled:opacity-50"
              >
                {loading ? 'Verifying...' : 'Verify OTP & Log In'}
              </button>
              <button
                type="button"
                onClick={() => setRequiresOtp(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-700 py-2 focus:outline-none"
              >
                ← Back to Password Sign In
              </button>
            </div>
          </form>
        ) : mode === 'login' ? (
          <form className="mt-6 space-y-6" onSubmit={handleLoginSubmit}>
            <div className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Email Address
                </label>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Mail size={18} />
                  </span>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center">
                  <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setInfo('');
                    }}
                    className="text-xs font-bold text-indigo-600 hover:underline focus:outline-none"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Lock size={18} />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="password"
                    name="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 focus:outline-none"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full justify-center rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50"
            >
              {loading ? 'Sending OTP...' : 'Send Verification OTP'}
            </button>

            <div className="text-center text-xs text-slate-500">
              New to MedMinder?{' '}
              <Link to="/register" className="font-bold text-indigo-600 hover:underline">
                Create an account
              </Link>
            </div>
          </form>
        ) : mode === 'forgot' ? (
          <form className="mt-6 space-y-6" onSubmit={handleForgotPasswordSubmit}>
            <div>
              <label htmlFor="email" className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Email Address
              </label>
              <div className="relative mt-1">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Mail size={18} />
                </span>
                <input
                  type="email"
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full justify-center rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition focus:outline-none disabled:opacity-50"
            >
              {loading ? 'Sending Reset OTP...' : 'Send Reset Code'}
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfo('');
                }}
                className="text-xs font-bold text-indigo-600 hover:underline focus:outline-none"
              >
                ← Back to Login
              </button>
            </div>
          </form>
        ) : mode === 'reset_otp' ? (
          <form className="mt-6 space-y-6" onSubmit={handleVerifyForgotOtpSubmit}>
            <div>
              <label htmlFor="otp" className="block text-xs font-bold uppercase tracking-wider text-slate-500 text-center mb-2">
                6-Digit Reset OTP
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <KeyRound size={18} />
                </span>
                <input
                  type="text"
                  maxLength={6}
                  id="otp"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  required
                  placeholder="Enter 6 digit OTP"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-center text-xl font-extrabold tracking-[8px] text-slate-800 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="flex w-full justify-center rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition focus:outline-none disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify Reset Code'}
            </button>

            <div className="text-center flex flex-col gap-2">
              <button
                type="button"
                onClick={handleForgotPasswordSubmit}
                className="text-xs font-bold text-indigo-600 hover:underline focus:outline-none"
              >
                Resend Code
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfo('');
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-700 focus:outline-none"
              >
                ← Back to Login
              </button>
            </div>
          </form>
        ) : (
          <form className="mt-6 space-y-6" onSubmit={handleResetPasswordSubmit}>
            <div>
              <label htmlFor="newPassword" className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                New Password
              </label>
              <div className="relative mt-1">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Lock size={18} />
                </span>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  id="newPassword"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 focus:outline-none"
                >
                  {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full justify-center rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition focus:outline-none disabled:opacity-50"
            >
              {loading ? 'Setting Password...' : 'Reset Password'}
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfo('');
                }}
                className="text-xs font-bold text-indigo-600 hover:underline focus:outline-none"
              >
                ← Cancel & Back to Login
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default Login;
