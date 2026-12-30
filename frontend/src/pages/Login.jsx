import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../contexts/AuthContext';
import {
  LogIn,
  UserPlus,
  Loader2,
  Mail,
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { apiClient } from '../utils/api';
import { toast } from 'react-toastify';

const Login = () => {
  const { login, register, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'register_otp' | 'forgot_password' | 'reset_password'

  // Login & Register states
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');

  // Forgot / Reset password states
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [resetOtpCode, setResetOtpCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const timerRef = useRef(null);

  // Support ?mode=register or ?mode=reset_password&email=...&otp=...
  useEffect(() => {
    const urlMode = searchParams.get('mode');
    const urlEmail = searchParams.get('email');
    const urlOtp = searchParams.get('otp') || searchParams.get('token');

    if (urlMode === 'register') {
      setMode('register');
    } else if (urlMode === 'forgot_password') {
      setMode('forgot_password');
    } else if (urlMode === 'reset_password' || (urlEmail && urlOtp)) {
      setMode('reset_password');
      if (urlEmail) {
        setResetEmail(urlEmail);
        setMaskedEmail(urlEmail);
      }
      if (urlOtp) {
        setResetOtpCode(urlOtp);
      }
    }
  }, [searchParams]);

  // Countdown timer for OTP resend
  useEffect(() => {
    if (resendCooldown > 0) {
      timerRef.current = setTimeout(() => {
        setResendCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearTimeout(timerRef.current);
  }, [resendCooldown]);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      const from = location.state?.from?.pathname;
      if (from) {
        navigate(from, { replace: true });
      } else if (user?.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate, location]);

  const switchMode = (nextMode) => {
    setError('');
    setMode(nextMode);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await login(username, password);
      if (result.success) {
        toast.success('Berhasil masuk.');
      } else {
        const msg = result.error || 'Login gagal';
        setError(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = err.message || 'Terjadi kesalahan saat login';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Register Step 1: Send OTP
  const handleRequestRegisterOtp = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Nama wajib diisi');
      return;
    }
    const usernameNormalized = username.trim().toLowerCase().replace(/\s+/g, '');
    if (usernameNormalized.length < 3) {
      setError('Username minimal 3 karakter');
      return;
    }
    if (!/^[a-z0-9._-]+$/.test(usernameNormalized)) {
      setError('Username hanya boleh huruf kecil, angka, titik, underscore, atau dash (tanpa spasi).');
      return;
    }
    if (!email.trim()) {
      setError('Email wajib diisi untuk verifikasi OTP');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password minimal 6 karakter');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.sendRegisterOtp({
        name: name.trim(),
        username: usernameNormalized,
        email: email.trim(),
        password,
      });
      if (res && res.status) {
        toast.success(res.message || 'Kode OTP telah dikirim ke email Anda.');
        setMode('register_otp');
        setResendCooldown(60);
      } else {
        const msg = res?.error || 'Gagal mengirim kode OTP';
        setError(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = err.message || 'Gagal mengirim kode OTP';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Register Step 2: Verify OTP & Complete Registration
  const handleVerifyRegisterOtp = async (e) => {
    e.preventDefault();
    setError('');
    if (!otpCode.trim()) {
      setError('Masukkan 6 digit kode OTP yang diterima di email');
      return;
    }

    const usernameNormalized = username.trim().toLowerCase().replace(/\s+/g, '');
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('username', usernameNormalized);
      formData.append('password', password);
      formData.append('email', email.trim());
      formData.append('otp_code', otpCode.trim());

      const result = await register(formData);
      if (result.success) {
        toast.success('Registrasi berhasil! Anda sudah masuk.');
      } else {
        const msg = result.error || 'Registrasi gagal';
        setError(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = err.message || 'Registrasi gagal';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResendRegisterOtp = async () => {
    if (resendCooldown > 0) return;
    setError('');
    setLoading(true);
    try {
      const usernameNormalized = username.trim().toLowerCase().replace(/\s+/g, '');
      const res = await apiClient.sendRegisterOtp({
        name: name.trim(),
        username: usernameNormalized,
        email: email.trim(),
        password,
      });
      if (res && res.status) {
        toast.success('Kode OTP baru telah dikirim ke email Anda.');
        setResendCooldown(60);
      } else {
        const msg = res?.error || 'Gagal mengirim ulang OTP';
        setError(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = err.message || 'Gagal mengirim ulang OTP';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Forgot Password Step 1: Send Reset OTP
  const handleRequestForgotOtp = async (e) => {
    e.preventDefault();
    setError('');
    if (!forgotIdentifier.trim()) {
      setError('Masukkan email atau username akun Anda');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.forgotPassword(forgotIdentifier.trim());
      if (res && res.status) {
        setResetEmail(res.email || forgotIdentifier.trim());
        setMaskedEmail(res.maskedEmail || res.email || forgotIdentifier.trim());
        setMode('reset_password');
        setResendCooldown(60);
        toast.success(res.message || 'Kode reset password telah dikirim ke email Anda.');
      } else {
        const msg = res?.error || 'Gagal mengirim kode reset password';
        setError(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = err.message || 'Gagal mengirim kode reset password';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Forgot Password Step 2: Reset with OTP
  const handleVerifyResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (!resetOtpCode.trim()) {
      setError('Kode OTP wajib diisi');
      return;
    }
    if (!resetNewPassword || resetNewPassword.length < 6) {
      setError('Password baru minimal 6 karakter');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setError('Konfirmasi password baru tidak cocok');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.resetPassword({
        email: resetEmail,
        otp_code: resetOtpCode.trim(),
        new_password: resetNewPassword,
      });

      if (res && res.status) {
        toast.success(res.message || 'Password berhasil diubah. Silakan masuk.');
        setMode('login');
        setUsername(resetEmail);
        setPassword('');
        setResetOtpCode('');
        setResetNewPassword('');
        setResetConfirmPassword('');
      } else {
        const msg = res?.error || 'Gagal mereset password';
        setError(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = err.message || 'Gagal mereset password';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border-2 border-gray-900 bg-white px-4 py-3 text-[15px] font-medium text-gray-900 placeholder:text-gray-400 outline-none transition-all focus:border-[#6D4AFF] focus:shadow-nb-sm';
  const labelCls = 'mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-gray-900';

  return (
    <div className="min-h-screen nb-dot-bg flex items-center justify-center p-4">
      <Helmet>
        <title>
          {mode === 'register' || mode === 'register_otp'
            ? 'Daftar | KingKomik'
            : mode === 'forgot_password' || mode === 'reset_password'
            ? 'Reset Password | KingKomik'
            : 'Login | KingKomik'}
        </title>
        <meta name="description" content="Masuk atau daftar akun KingKomik untuk membaca komik dan mengelola akun." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <div className="w-full max-w-md">
        <div className="nb-card p-6 sm:p-8">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-[#CAFF33] border-2 border-gray-900 rounded-2xl shadow-nb-sm mb-3">
              {mode === 'register' || mode === 'register_otp' ? (
                <UserPlus className="h-7 w-7 text-gray-900" />
              ) : mode === 'forgot_password' || mode === 'reset_password' ? (
                <KeyRound className="h-7 w-7 text-gray-900" />
              ) : (
                <LogIn className="h-7 w-7 text-gray-900" />
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-gray-900 mb-1.5">
              {mode === 'login' && 'Masuk Akun'}
              {mode === 'register' && 'Daftar Akun Baru'}
              {mode === 'register_otp' && 'Verifikasi Email'}
              {mode === 'forgot_password' && 'Lupa Password'}
              {mode === 'reset_password' && 'Atur Password Baru'}
            </h1>
            <p className="text-sm font-medium text-gray-600">
              {mode === 'login' && 'Masuk ke akun KingKomik atau panel admin'}
              {mode === 'register' && 'Buat akun KingKomik gratis dengan verifikasi OTP'}
              {mode === 'register_otp' && `Masukkan 6 digit kode OTP yang dikirim ke ${email}`}
              {mode === 'forgot_password' && 'Masukkan username atau email untuk menerima kode reset'}
              {mode === 'reset_password' && `Masukkan kode OTP yang dikirim ke ${maskedEmail || resetEmail}`}
            </p>
          </div>

          {(mode === 'login' || mode === 'register') && (
            <div className="mb-6 flex gap-2 rounded-2xl border-2 border-gray-900 bg-[#FBF8F1] p-1.5">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition-all duration-150 ${
                  mode === 'login'
                    ? 'border-2 border-gray-900 bg-[#6D4AFF] text-white shadow-nb-sm'
                    : 'text-gray-700 hover:bg-white hover:text-gray-900'
                }`}
              >
                <LogIn className="h-4 w-4 shrink-0" />
                Login
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition-all duration-150 ${
                  mode === 'register'
                    ? 'border-2 border-gray-900 bg-[#6D4AFF] text-white shadow-nb-sm'
                    : 'text-gray-700 hover:bg-white hover:text-gray-900'
                }`}
              >
                <UserPlus className="h-4 w-4 shrink-0" />
                Daftar
              </button>
            </div>
          )}

          {error && (
            <div className="mb-5 p-3.5 bg-red-50 border-2 border-red-600 rounded-xl">
              <p className="text-sm font-bold text-red-700">{error}</p>
            </div>
          )}

          {/* 1. LOGIN */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label htmlFor="username" className={labelCls}>
                  Username atau Email
                </label>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className={inputCls}
                  placeholder="Masukkan username atau email"
                  disabled={loading}
                  autoComplete="username"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="password" className="block text-xs font-extrabold uppercase tracking-wider text-gray-900">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotIdentifier(username || '');
                      switchMode('forgot_password');
                    }}
                    className="text-xs font-bold text-[#6D4AFF] hover:underline"
                  >
                    Lupa password?
                  </button>
                </div>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className={inputCls}
                  placeholder="Masukkan password"
                  disabled={loading}
                  autoComplete="current-password"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="nb-btn nb-btn-primary mt-2 w-full py-3.5 text-[15px] font-extrabold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Memproses...
                  </>
                ) : (
                  <>
                    <LogIn className="h-5 w-5" />
                    Masuk
                  </>
                )}
              </button>
            </form>
          )}

          {/* 2. REGISTER - STEP 1 */}
          {mode === 'register' && (
            <form onSubmit={handleRequestRegisterOtp} className="space-y-4">
              <div>
                <label htmlFor="reg-name" className={labelCls}>
                  Nama Lengkap *
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className={inputCls}
                  placeholder="Nama Anda"
                  disabled={loading}
                  autoComplete="name"
                />
              </div>
              <div>
                <label htmlFor="reg-username" className={labelCls}>
                  Username * (min. 3 karakter)
                </label>
                <input
                  id="reg-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                  required
                  minLength={3}
                  className={inputCls}
                  placeholder="username_kamu"
                  disabled={loading}
                  autoComplete="username"
                />
              </div>
              <div>
                <label htmlFor="reg-email" className={labelCls}>
                  Email Aktif * (untuk verifikasi OTP)
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className={inputCls}
                  placeholder="nama@email.com"
                  disabled={loading}
                  autoComplete="email"
                />
              </div>
              <div>
                <label htmlFor="reg-password" className={labelCls}>
                  Password * (min. 6 karakter)
                </label>
                <input
                  id="reg-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  className={inputCls}
                  placeholder="Minimal 6 karakter"
                  disabled={loading}
                  autoComplete="new-password"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="nb-btn nb-btn-primary mt-2 w-full py-3.5 text-[15px] font-extrabold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mail className="h-5 w-5" />}
                Kirim Kode OTP Verifikasi
              </button>
            </form>
          )}

          {/* 3. REGISTER OTP - STEP 2 */}
          {mode === 'register_otp' && (
            <form onSubmit={handleVerifyRegisterOtp} className="space-y-4">
              <div className="rounded-2xl border-2 border-gray-900 bg-[#FFD43B]/35 p-4 text-center">
                <Mail className="mx-auto mb-2 h-8 w-8 text-[#6D4AFF]" />
                <p className="text-xs font-medium text-gray-700">Kami telah mengirimkan 6 digit kode OTP ke:</p>
                <p className="mt-1 text-sm font-extrabold text-gray-900">{email}</p>
                <p className="mt-1 text-[11px] font-medium text-gray-600">Cek folder Inbox atau Spam email Anda.</p>
              </div>
              <div>
                <label htmlFor="reg-otp" className={`${labelCls} text-center`}>
                  Kode OTP (6 Digit)
                </label>
                <input
                  id="reg-otp"
                  type="text"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  className={`${inputCls} text-center font-mono text-2xl font-extrabold tracking-[8px] text-[#6D4AFF]`}
                  placeholder="••••••"
                  required
                  disabled={loading}
                  autoFocus
                />
              </div>
              <div className="flex items-center justify-between text-xs font-medium text-gray-600">
                <span>Tidak menerima kode?</span>
                <button
                  type="button"
                  onClick={handleResendRegisterOtp}
                  disabled={resendCooldown > 0 || loading}
                  className="flex items-center gap-1 font-bold text-[#6D4AFF] hover:underline disabled:text-gray-400"
                >
                  <RefreshCw className="h-3 w-3" />
                  {resendCooldown > 0 ? `Kirim ulang (${resendCooldown}s)` : 'Kirim Ulang OTP'}
                </button>
              </div>
              <button
                type="submit"
                disabled={loading || otpCode.length < 6}
                className="nb-btn nb-btn-primary w-full py-3.5 text-[15px] font-extrabold disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
                Verifikasi & Daftar
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="flex w-full items-center justify-center gap-2 text-xs font-bold text-gray-600 hover:text-gray-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Ubah data pendaftaran
              </button>
            </form>
          )}

          {/* 4. FORGOT PASSWORD - STEP 1 */}
          {mode === 'forgot_password' && (
            <form onSubmit={handleRequestForgotOtp} className="space-y-4">
              <div>
                <label htmlFor="forgot-id" className={labelCls}>
                  Email atau Username Terdaftar
                </label>
                <input
                  id="forgot-id"
                  type="text"
                  value={forgotIdentifier}
                  onChange={(e) => setForgotIdentifier(e.target.value)}
                  className={inputCls}
                  placeholder="nama@email.com atau username"
                  required
                  disabled={loading}
                  autoFocus
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="nb-btn nb-btn-primary w-full py-3.5 text-[15px] font-extrabold disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mail className="h-5 w-5" />}
                Kirim Kode Reset Password
              </button>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="flex w-full items-center justify-center gap-2 text-xs font-bold text-gray-600 hover:text-gray-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Halaman Login
              </button>
            </form>
          )}

          {/* 5. RESET PASSWORD - STEP 2 */}
          {mode === 'reset_password' && (
            <form onSubmit={handleVerifyResetPassword} className="space-y-4">
              <div className="rounded-2xl border-2 border-gray-900 bg-[#FFD43B]/35 p-4 text-center">
                <KeyRound className="mx-auto mb-1 h-7 w-7 text-[#6D4AFF]" />
                <p className="text-xs font-medium text-gray-700">Kode verifikasi reset telah dikirim ke:</p>
                <p className="mt-0.5 text-sm font-extrabold text-gray-900">{maskedEmail || resetEmail}</p>
              </div>
              <div>
                <label htmlFor="reset-otp" className={labelCls}>
                  Kode OTP (6 Digit) *
                </label>
                <input
                  id="reset-otp"
                  type="text"
                  maxLength={6}
                  value={resetOtpCode}
                  onChange={(e) => setResetOtpCode(e.target.value.replace(/\D/g, ''))}
                  className={`${inputCls} text-center font-mono text-xl font-extrabold tracking-[6px] text-[#6D4AFF]`}
                  placeholder="••••••"
                  required
                  disabled={loading}
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="reset-newpw" className={labelCls}>
                  Password Baru * (min. 6 karakter)
                </label>
                <input
                  id="reset-newpw"
                  type="password"
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  className={inputCls}
                  placeholder="Password baru Anda"
                  required
                  minLength={6}
                  disabled={loading}
                  autoComplete="new-password"
                />
              </div>
              <div>
                <label htmlFor="reset-confirmpw" className={labelCls}>
                  Konfirmasi Password Baru *
                </label>
                <input
                  id="reset-confirmpw"
                  type="password"
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  className={inputCls}
                  placeholder="Ulangi password baru"
                  required
                  minLength={6}
                  disabled={loading}
                  autoComplete="new-password"
                />
              </div>
              <div className="flex items-center justify-between text-xs font-medium text-gray-600">
                <span>Tidak menerima kode?</span>
                <button
                  type="button"
                  onClick={handleRequestForgotOtp}
                  disabled={resendCooldown > 0 || loading}
                  className="flex items-center gap-1 font-bold text-[#6D4AFF] hover:underline disabled:text-gray-400"
                >
                  <RefreshCw className="h-3 w-3" />
                  {resendCooldown > 0 ? `Kirim ulang (${resendCooldown}s)` : 'Kirim Ulang OTP'}
                </button>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="nb-btn nb-btn-primary w-full py-3.5 text-[15px] font-extrabold disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />}
                Simpan Password Baru
              </button>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="flex w-full items-center justify-center gap-2 text-xs font-bold text-gray-600 hover:text-gray-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Batal & Kembali ke Login
              </button>
            </form>
          )}

          <div className="mt-5 text-center">
            <Link to="/" className="text-sm font-bold text-[#6D4AFF] hover:underline">
              ← Kembali ke halaman utama
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
