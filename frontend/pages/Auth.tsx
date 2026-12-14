
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { User } from '../types';
import { api } from '../services/api';

interface AuthProps {
  mode: 'login' | 'register';
  setUser: (user: User) => void;
}

const Auth: React.FC<AuthProps> = ({ mode, setUser }) => {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'register') {
        const user = await api.auth.register(username.trim(), email.trim(), password);
        setUser(user);
        if (user.role === 'admin') {
          navigate('/admin', { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      } else {
        const user = await api.auth.login(username.trim(), password);
        setUser(user);
        if (user.role === 'admin') {
          navigate('/admin', { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://jjjjelglerjoekishnjw.supabase.co';
    const redirectUrl = `${window.location.origin}/`;
    window.location.href = `${supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <main className="min-h-dvh flex items-start sm:items-center justify-center px-4 pt-24 pb-10">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl sm:text-3xl font-bold mb-1">
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </h1>
        <p className="text-muted mb-7">
          {mode === 'login' ? 'Sign in to read your messages.' : 'Get a link people can message you through.'}
        </p>

        {error && (
          <div className="mb-5 p-3 rounded-xl bg-danger-soft text-danger text-sm">{error}</div>
        )}

        <button type="button" onClick={handleGoogleLogin} className="btn btn-secondary w-full h-12">
          <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
          Continue with Google
        </button>

        <div className="flex items-center gap-3 my-6 text-xs text-subtle">
          <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={handleAuth} className="space-y-4">
          <div>
            <label className="label" htmlFor="auth-user">{mode === 'login' ? 'Username or email' : 'Username'}</label>
            <input
              id="auth-user"
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder={mode === 'login' ? 'you@example.com' : 'yourname'}
              autoComplete="username"
              autoCapitalize="none"
              className="field"
              required
            />
          </div>
          {mode === 'register' && (
            <div>
              <label className="label" htmlFor="auth-email">Email</label>
              <input id="auth-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" className="field" required />
            </div>
          )}
          <div>
            <label className="label" htmlFor="auth-pass">Password</label>
            <div className="relative">
              <input
                id="auth-pass"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="field pr-12"
                required
                minLength={mode === 'register' ? 6 : undefined}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="icon-btn absolute right-1.5 top-1/2 -translate-y-1/2"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn btn-primary w-full h-12 !mt-6">
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <p className="text-sm text-muted text-center mt-6">
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <Link to={mode === 'login' ? '/register' : '/login'} className="text-accent font-medium hover:underline">
            {mode === 'login' ? 'Sign up' : 'Log in'}
          </Link>
        </p>
      </div>
    </main>
  );
};

export default Auth;
