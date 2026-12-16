import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  LogOut,
  Package,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import type { ActiveRoute, AuthUser } from '../types.ts';
import {
  ApiError,
  claimAdminRole,
  getAdminStatus,
  logInUser,
  logOutUser,
  requestOtpCode,
  signUpUser,
  verifyOtpCode,
} from '../lib/api.ts';
import { formatDateShort } from '../lib/format.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface AccountAuthViewProps {
  user: AuthUser | null;
  initialMode?: 'login' | 'signup' | 'otp' | 'forgot' | 'profile';
  onAuthSuccess: (user: AuthUser) => void;
  onLogoutSuccess: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

export const AccountAuthView: React.FC<AccountAuthViewProps> = ({
  user,
  initialMode = 'login',
  onAuthSuccess,
  onLogoutSuccess,
  onNavigate,
}) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'otp' | 'forgot' | 'profile'>(
    user ? 'profile' : initialMode,
  );

  // VIP Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Sign Up state
  const [name, setName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showSignupPw, setShowSignupPw] = useState(false);

  // 6-Digit OTP state
  const [otpEmail, setOtpEmail] = useState('');
  const [otpName, setOtpName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpPreview, setOtpPreview] = useState<string | null>(null);

  // Forgot password helper
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Admin bootstrap / claim state
  const [adminStatus, setAdminStatus] = useState<{
    hasAdmin: boolean;
    passcodeConfigured: boolean;
  } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setMode('profile');
      getAdminStatus()
        .then(setAdminStatus)
        .catch(() => setAdminStatus(null));
    } else if (initialMode !== 'profile') {
      setMode(initialMode);
    } else {
      setMode('login');
    }
  }, [user, initialMode]);

  const switchMode = (nextMode: 'login' | 'signup' | 'otp' | 'forgot') => {
    setMode(nextMode);
    setError(null);
    setSuccessMsg(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const trimmedEmail = loginEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!loginPassword) {
      setError('Please enter your password.');
      return;
    }
    setLoading(true);
    try {
      const res = await logInUser({ email: trimmedEmail, password: loginPassword });
      onAuthSuccess(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to log in right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const trimmedName = name.trim();
    const trimmedEmail = signupEmail.trim();
    if (trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (
      signupPassword.length < 8 ||
      !/[A-Z]/.test(signupPassword) ||
      !/[a-z]/.test(signupPassword) ||
      !/\d/.test(signupPassword)
    ) {
      setError(
        'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      );
      return;
    }
    if (signupPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await signUpUser({
        name: trimmedName,
        email: trimmedEmail,
        password: signupPassword,
        confirmPassword,
      });
      onAuthSuccess(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const trimmedEmail = otpEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address for OTP delivery.');
      return;
    }
    setLoading(true);
    try {
      const res = await requestOtpCode(trimmedEmail);
      setOtpRequested(true);
      setOtpPreview(res.previewCode);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send OTP right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedCode = otpCode.trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      setError('Please enter the 6-digit numeric verification code.');
      return;
    }
    setLoading(true);
    try {
      const res = await verifyOtpCode({
        email: otpEmail.trim(),
        otp: trimmedCode,
        name: otpName.trim() || undefined,
      });
      onAuthSuccess(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to verify OTP right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await logOutUser();
    } catch {
      // Clear client state regardless
    } finally {
      setLoading(false);
      onLogoutSuccess();
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError(null);
    setClaimLoading(true);
    try {
      const res = await claimAdminRole(passcode);
      onAuthSuccess(res.user);
      setSuccessMsg(res.message);
      setPasscode('');
    } catch (err) {
      setClaimError(err instanceof ApiError ? err.message : 'Unable to activate admin role.');
    } finally {
      setClaimLoading(false);
    }
  };

  const pwChecks = [
    { label: 'At least 8 characters', ok: signupPassword.length >= 8 },
    { label: '1 uppercase letter', ok: /[A-Z]/.test(signupPassword) },
    { label: '1 lowercase letter', ok: /[a-z]/.test(signupPassword) },
    { label: '1 number', ok: /\d/.test(signupPassword) },
  ];

  if (user && mode === 'profile') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 lg:px-6">
        <div className="mb-6 rounded-2xl border border-amber-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-amber-100 pb-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-[#059669]">
                <UserIcon className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[#064E3B]">{user.name}</h1>
                <p className="text-sm text-slate-600">{user.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                  user.role === 'Admin'
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-amber-50 text-[#064E3B]'
                }`}
              >
                Role: {user.role}
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 px-3.5 py-1.5 text-xs font-bold text-[#064E3B] hover:bg-amber-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>

          {successMsg && (
            <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-[#059669]">
              {successMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onNavigate({ view: 'orders' })}
              className="flex items-start gap-3 rounded-xl border border-amber-200 bg-[#FEFCE8] p-4 text-left transition hover:border-[#059669] hover:bg-amber-50"
            >
              <Package className="mt-0.5 h-5 w-5 text-[#059669]" />
              <div>
                <p className="text-sm font-bold text-[#064E3B]">Your Orders &amp; Tracking</p>
                <p className="text-xs text-slate-600">
                  View purchase history, 6-stage tracking, and GST invoices
                </p>
              </div>
            </button>

            {user.role === 'Admin' ? (
              <button
                type="button"
                onClick={() => onNavigate({ view: 'admin' })}
                className="flex items-start gap-3 rounded-xl border border-amber-300 bg-[#FEF9C3]/60 p-4 text-left transition hover:border-[#059669]"
              >
                <ShieldCheck className="mt-0.5 h-5 w-5 text-[#059669]" />
                <div>
                  <p className="text-sm font-bold text-[#064E3B]">Open Admin Console</p>
                  <p className="text-xs text-slate-600">
                    Manage 216+ products across 20 departments, stock, and orders
                  </p>
                </div>
              </button>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-[#FEFCE8] p-4 text-xs text-slate-600">
                <p className="font-bold text-[#064E3B]">Account Member Since</p>
                <p className="mt-1">{formatDateShort(user.createdAt)}</p>
              </div>
            )}
          </div>
        </div>

        {/* Separate Admin Activation Card */}
        {user.role !== 'Admin' &&
          adminStatus &&
          (!adminStatus.hasAdmin || adminStatus.passcodeConfigured) && (
            <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-xs">
              <div className="mb-3 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#059669]" />
                <h2 className="text-sm font-extrabold text-[#064E3B]">
                  {!adminStatus.hasAdmin
                    ? 'Store Owner First-Run Admin Setup'
                    : 'Administrator Access'}
                </h2>
              </div>
              <p className="mb-4 text-xs text-slate-600">
                {!adminStatus.hasAdmin
                  ? 'No administrator has been provisioned yet. Activate Admin privileges on your signed-in account to manage products, inventory, and orders.'
                  : 'Enter the server ADMIN_PASSCODE to promote your account to Admin.'}
              </p>
              <form onSubmit={handleClaimAdmin} className="flex flex-wrap gap-3">
                {adminStatus.hasAdmin && (
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter ADMIN_PASSCODE"
                    aria-label="Admin Passcode"
                    className="rounded-lg border border-emerald-200 px-3 py-2 text-sm focus:border-[#059669] focus:outline-none"
                  />
                )}
                <button
                  type="submit"
                  disabled={claimLoading}
                  className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857] disabled:opacity-60"
                >
                  {claimLoading
                    ? 'Activating...'
                    : !adminStatus.hasAdmin
                      ? 'Activate Store Admin Role'
                      : 'Unlock Admin Console'}
                </button>
              </form>
              {claimError && (
                <p className="mt-2.5 text-xs font-medium text-red-600">{claimError}</p>
              )}
            </div>
          )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-8">
      <div className="rounded-2xl border border-amber-200/90 bg-white p-6 shadow-lg shadow-amber-950/5 sm:p-8">
        {/* Centered Store Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <BrandLogo onDark={false} />
          <p className="mt-2.5 text-xs font-medium text-slate-500">
            VIP Electronics &amp; Home Appliances Portal
          </p>
        </div>

        {/* Clean 3-Mode Auth Tabs */}
        {mode !== 'forgot' && (
          <div
            role="tablist"
            aria-label="Sign-in options"
            className="mb-6 grid grid-cols-3 rounded-xl border border-amber-200/70 bg-[#FEFCE8] p-1 text-xs font-bold"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`rounded-lg py-2 transition ${
                mode === 'login'
                  ? 'bg-white text-[#064E3B] shadow-xs ring-1 ring-amber-200'
                  : 'text-amber-950/70 hover:text-[#064E3B]'
              }`}
            >
              VIP Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`rounded-lg py-2 transition ${
                mode === 'signup'
                  ? 'bg-white text-[#064E3B] shadow-xs ring-1 ring-amber-200'
                  : 'text-amber-950/70 hover:text-[#064E3B]'
              }`}
            >
              Sign Up
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'otp'}
              onClick={() => switchMode('otp')}
              className={`rounded-lg py-2 transition ${
                mode === 'otp'
                  ? 'bg-white text-[#064E3B] shadow-xs ring-1 ring-amber-200'
                  : 'text-amber-950/70 hover:text-[#064E3B]'
              }`}
            >
              6-Digit OTP
            </button>
          </div>
        )}

        {/* Mode 1: VIP Login */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <h1 className="text-lg font-extrabold text-[#064E3B]">VIP Member Sign In</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Sign in to unlock 20 curated electronics departments and instant checkout.
              </p>
            </div>

            <div>
              <label
                htmlFor="login-email"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-[#059669] focus:ring-2 focus:ring-emerald-100 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="login-pw"
                  className="text-xs font-bold text-slate-700"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs font-semibold text-[#059669] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-pw"
                  type={showLoginPw ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pl-3 pr-10 text-sm focus:border-[#059669] focus:ring-2 focus:ring-emerald-100 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPw((v) => !v)}
                  className="absolute right-2.5 top-3 text-slate-400 hover:text-slate-700"
                  aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                >
                  {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#059669] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-60"
            >
              {loading ? 'Signing In...' : 'Sign In & Enter Store'}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs text-slate-600">
              <button
                type="button"
                onClick={() => switchMode('otp')}
                className="font-semibold text-[#059669] hover:underline"
              >
                Use 6-Digit OTP instead
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="font-bold text-[#064E3B] hover:underline"
              >
                Create account
              </button>
            </div>
          </form>
        )}

        {/* Mode 2: Sign Up */}
        {mode === 'signup' && (
          <form onSubmit={handleSignUp} className="space-y-4">
            <div>
              <h1 className="text-lg font-extrabold text-[#064E3B]">
                Create Ajo Mart Account
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Join for saved carts, GST invoices, and 6-stage shipment tracking.
              </p>
            </div>

            <div>
              <label
                htmlFor="su-name"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                Full Name
              </label>
              <input
                id="su-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#059669] focus:ring-2 focus:ring-emerald-100 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="su-email"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                Email Address
              </label>
              <input
                id="su-email"
                type="email"
                required
                value={signupEmail}
                onChange={(e) => setSignupEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#059669] focus:ring-2 focus:ring-emerald-100 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="su-pw"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="su-pw"
                  type={showSignupPw ? 'text' : 'password'}
                  required
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-10 text-sm focus:border-[#059669] focus:ring-2 focus:ring-emerald-100 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSignupPw((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                  aria-label={showSignupPw ? 'Hide password' : 'Show password'}
                >
                  {showSignupPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <ul className="mt-2 grid grid-cols-2 gap-1 text-[11px]">
                {pwChecks.map((c) => (
                  <li
                    key={c.label}
                    className={`flex items-center gap-1 ${
                      c.ok ? 'font-semibold text-[#059669]' : 'text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    {c.label}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <label
                htmlFor="su-confirm"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                Confirm Password
              </label>
              <input
                id="su-confirm"
                type={showSignupPw ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#059669] focus:ring-2 focus:ring-emerald-100 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#059669] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-60"
            >
              {loading ? 'Creating Account...' : 'Create Account & Enter Store'}
            </button>

            <p className="pt-1 text-center text-xs text-slate-600">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-bold text-[#059669] hover:underline"
              >
                VIP Login
              </button>
            </p>
          </form>
        )}

        {/* Mode 3: 6-Digit OTP Verification */}
        {mode === 'otp' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-lg font-extrabold text-[#064E3B]">
                VIP 6-Digit OTP Access
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Sign in or register instantly with a one-time 6-digit security code.
              </p>
            </div>

            {!otpRequested ? (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div>
                  <label
                    htmlFor="otp-email"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    Email Address
                  </label>
                  <input
                    id="otp-email"
                    type="email"
                    required
                    value={otpEmail}
                    onChange={(e) => setOtpEmail(e.target.value)}
                    placeholder="vip@example.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-[#059669] focus:ring-2 focus:ring-emerald-100 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="otp-name"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    Full Name <span className="font-normal text-slate-400">(optional for returning VIPs)</span>
                  </label>
                  <input
                    id="otp-name"
                    type="text"
                    value={otpName}
                    onChange={(e) => setOtpName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#059669] focus:ring-2 focus:ring-emerald-100 focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-[#059669] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-60"
                >
                  {loading ? 'Sending 6-Digit OTP...' : 'Send 6-Digit OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                {otpPreview && (
                  <div className="rounded-xl border border-amber-200 bg-[#FEFCE8] p-3 text-xs text-[#064E3B]">
                    <p className="font-bold">VIP Code Issued for {otpEmail}</p>
                    <p className="mt-1 text-slate-600">
                      Preview verification code:{' '}
                      <strong className="rounded bg-white px-2 py-0.5 font-mono text-sm tracking-widest text-[#059669] ring-1 ring-amber-200">
                        {otpPreview}
                      </strong>
                    </p>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="otp-code-input"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    Enter 6-Digit Verification Code
                  </label>
                  <input
                    id="otp-code-input"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center font-mono text-xl font-extrabold tracking-[0.45em] text-[#064E3B] focus:border-[#059669] focus:ring-2 focus:ring-emerald-100 focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || otpCode.length !== 6}
                  className="w-full rounded-lg bg-[#059669] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-60"
                >
                  {loading ? 'Verifying...' : 'Verify OTP & Enter Store'}
                </button>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpRequested(false);
                      setOtpCode('');
                      setOtpPreview(null);
                      setError(null);
                    }}
                    className="font-semibold text-slate-600 hover:text-[#064E3B]"
                  >
                    Change email
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleRequestOtp}
                    className="font-bold text-[#059669] hover:underline"
                  >
                    Resend 6-digit code
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Forgot Password */}
        {mode === 'forgot' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-lg font-extrabold text-[#064E3B]">Reset Password</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Or switch to instant 6-Digit OTP sign-in without a password.
              </p>
            </div>
            {forgotSent ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-[#059669]">
                If an account exists for <strong>{forgotEmail}</strong>, you can also sign in
                immediately via the <strong>6-Digit OTP</strong> tab.
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setError(null);
                  const trimmed = forgotEmail.trim();
                  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
                    setError('Please enter a valid email address.');
                    return;
                  }
                  setForgotEmail(trimmed);
                  setForgotSent(true);
                }}
                className="space-y-3"
              >
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#059669] focus:outline-none"
                />
                {error && (
                  <p className="text-xs font-medium text-red-600">{error}</p>
                )}
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#059669] px-4 py-2.5 text-sm font-bold text-white"
                >
                  Request Reset
                </button>
              </form>
            )}
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  switchMode('login');
                  setForgotSent(false);
                }}
                className="font-bold text-[#059669] hover:underline"
              >
                Back to VIP Login
              </button>
              <button
                type="button"
                onClick={() => {
                  switchMode('otp');
                  setForgotSent(false);
                }}
                className="font-semibold text-slate-600 hover:text-[#064E3B]"
              >
                Try 6-Digit OTP
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Subtle Store-Related Assurance Strip (Keeps Focus on Form) */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-medium text-amber-950/75">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
          Official Brand Warranty
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
          20 Electronics Departments
        </span>
        <span className="inline-flex items-center gap-1.5">
          <LockKeyhole className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
          Encrypted Session
        </span>
      </div>
    </div>
  );
};
