import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { LogIn, UserPlus, Loader2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'react-toastify';

const labelClass =
  'mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-gray-900';

const inputClass =
  'w-full rounded-xl border-2 border-gray-900 bg-white px-4 py-3 text-[15px] font-medium text-gray-900 placeholder:text-gray-400 outline-none transition-all focus:border-[#6D4AFF] focus:shadow-nb-sm';

const primaryBtnClass =
  'nb-btn nb-btn-primary mt-1 w-full py-3.5 text-[15px] font-extrabold disabled:pointer-events-none disabled:opacity-55';

const LoginModal = ({ open, onClose, onSuccess, title, description }) => {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return undefined;

    const scrollY = window.scrollY;
    const { style: htmlStyle } = document.documentElement;
    const { style: bodyStyle } = document.body;

    const prevHtmlOverflow = htmlStyle.overflow;
    const prevBodyOverflow = bodyStyle.overflow;
    const prevBodyPosition = bodyStyle.position;
    const prevBodyTop = bodyStyle.top;
    const prevBodyWidth = bodyStyle.width;

    htmlStyle.overflow = 'hidden';
    bodyStyle.overflow = 'hidden';
    bodyStyle.position = 'fixed';
    bodyStyle.top = `-${scrollY}px`;
    bodyStyle.width = '100%';

    return () => {
      htmlStyle.overflow = prevHtmlOverflow;
      bodyStyle.overflow = prevBodyOverflow;
      bodyStyle.position = prevBodyPosition;
      bodyStyle.top = prevBodyTop;
      bodyStyle.width = prevBodyWidth;
      window.scrollTo(0, scrollY);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setMode('login');
      setUsername('');
      setName('');
      setPassword('');
      setEmail('');
      setLoading(false);
    }
  }, [open]);

  if (!open) return null;

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await login(username, password);
      if (result.success) {
        toast.success('Berhasil masuk.');
        setUsername('');
        setPassword('');
        onSuccess?.();
        onClose?.();
      } else {
        toast.error(result.error || 'Login gagal');
      }
    } catch (err) {
      toast.error(err.message || 'Login gagal');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Nama wajib diisi');
      return;
    }
    if (!username.trim()) {
      toast.error('Username wajib diisi');
      return;
    }
    const usernameNormalized = username.trim().toLowerCase().replace(/\s+/g, '');
    if (usernameNormalized.length < 3) {
      toast.error('Username minimal 3 karakter');
      return;
    }
    if (!/^[a-z0-9._-]+$/.test(usernameNormalized)) {
      toast.error('Username hanya boleh huruf kecil, angka, titik, underscore, atau dash (tanpa spasi).');
      return;
    }
    if (!password) {
      toast.error('Password wajib diisi');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('username', usernameNormalized);
      formData.append('password', password);
      if (email.trim()) formData.append('email', email.trim());

      const result = await register(formData);
      if (result.success) {
        toast.success('Registrasi berhasil. Anda sudah masuk.');
        onSuccess?.();
        onClose?.();
      } else {
        toast.error(result.error || 'Registrasi gagal');
      }
    } catch (err) {
      toast.error(err.message || 'Registrasi gagal');
    } finally {
      setLoading(false);
    }
  };

  const modal = (
    <div
      className="fixed inset-0 z-[200] overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        aria-label="Tutup"
        onClick={(e) => { e.stopPropagation(); onClose?.(); }}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      />

      <div className="relative z-[1] flex min-h-[100dvh] min-h-full items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
        <div className="relative w-full max-w-md pb-5">
          <div className="nb-card relative overflow-visible p-6 sm:p-8">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onClose?.(); }}
            onMouseDown={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute right-4 top-4 rounded-lg border-2 border-gray-900 bg-[#FBF8F1] p-1.5 text-gray-900 transition-colors hover:bg-[#CAFF33]"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="mb-6 pr-10 text-center">
            <h2
              id="login-modal-title"
              className="font-display text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl"
            >
              {title || 'Login diperlukan'}
            </h2>
            <p className="mt-2 text-sm font-medium leading-relaxed text-gray-600">
              {description ||
                'Chapter terbaru dapat dibaca setelah login. Setelah 2 jam dari rilis, chapter ini bisa dibaca tanpa login.'}
            </p>
          </div>

          <div className="mb-6 flex gap-2 rounded-2xl border-2 border-gray-900 bg-[#FBF8F1] p-1.5">
            <button
              type="button"
              onClick={() => setMode('login')}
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
              onClick={() => setMode('register')}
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

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-modal-username" className={labelClass}>
                  Username atau email
                </label>
                <input
                  id="login-modal-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={inputClass}
                  placeholder="Username atau email"
                  required
                  disabled={loading}
                  autoComplete="username"
                />
              </div>
              <div>
                <label htmlFor="login-modal-password" className={labelClass}>
                  Password
                </label>
                <input
                  id="login-modal-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  autoComplete="current-password"
                />
              </div>
              <p className="text-center text-sm font-medium leading-relaxed text-gray-600">
                Lupa sandi?{' '}
                <Link
                  to="/login?mode=forgot_password"
                  onClick={onClose}
                  className="font-bold text-[#6D4AFF] underline underline-offset-2 transition-colors hover:text-[#5B3DF5]"
                >
                  Reset password
                </Link>
              </p>
              <div className="pb-1">
                <button type="submit" disabled={loading} className={primaryBtnClass}>
                  {loading ? (
                    <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
                  ) : (
                    <LogIn className="h-5 w-5 shrink-0" />
                  )}
                  Masuk
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-5">
              <div>
                <label htmlFor="login-modal-name" className={labelClass}>
                  Nama
                </label>
                <input
                  id="login-modal-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                  placeholder="Nama lengkap"
                  required
                  disabled={loading}
                  autoComplete="name"
                />
              </div>
              <div>
                <label htmlFor="login-modal-reg-username" className={labelClass}>
                  Username (unik, min. 3 karakter)
                </label>
                <input
                  id="login-modal-reg-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                  className={inputClass}
                  placeholder="username_unik"
                  required
                  minLength={3}
                  disabled={loading}
                  autoComplete="username"
                />
              </div>
              <div>
                <label htmlFor="login-modal-email" className={labelClass}>
                  Email (opsional)
                </label>
                <input
                  id="login-modal-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                  placeholder="email@contoh.com"
                  disabled={loading}
                  autoComplete="email"
                />
              </div>
              <div>
                <label htmlFor="login-modal-reg-password" className={labelClass}>
                  Password
                </label>
                <input
                  id="login-modal-reg-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  autoComplete="new-password"
                />
              </div>
              <div className="pb-1">
                <button type="submit" disabled={loading} className={primaryBtnClass}>
                  {loading ? (
                    <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
                  ) : (
                    <UserPlus className="h-5 w-5 shrink-0" />
                  )}
                  Daftar
                </button>
              </div>
            </form>
          )}
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};

export default LoginModal;
