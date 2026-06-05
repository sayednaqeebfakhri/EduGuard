import { useState, FormEvent } from 'react';
import { ShieldCheck, Mail, Lock, AlertCircle, ArrowLeft } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AutofillDecoyFields, autofillBlockProps } from '../lib/authFormAutofill';

interface AdminLoginProps {
  onNavigate: (page: string) => void;
}

export function AdminLogin({ onNavigate }: AdminLoginProps) {
  const { signInAdmin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { error } = await signInAdmin(email, password);

      if (error) {
        const message: string = error?.message || '';
        if (message.toLowerCase().includes('restricted')) {
          setError('This account is not an administrator.');
        } else if (message.toLowerCase().includes('invalid')) {
          setError('Invalid administrator credentials.');
        } else {
          setError(message || 'Unable to sign in. Please try again.');
        }
      } else {
        onNavigate('admin-dashboard');
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-[#141b28] to-slate-950 flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center space-x-2 text-slate-400 hover:text-teal-300 mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="text-sm font-medium">Back to home</span>
        </button>

        <div className="bg-edu-surface rounded-2xl shadow-xl p-8 border border-slate-800">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-teal-950/35 rounded-full mb-4 border border-teal-800/50">
              <ShieldCheck className="h-8 w-8 text-teal-400" />
            </div>
            <h2 className="text-3xl font-bold text-slate-100">Admin sign in</h2>
            <p className="text-slate-400 mt-2">
              Administrator access only — matches the rest of EduGuard with a dedicated sign-in route.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-950/35 border border-red-800/45 rounded-lg flex items-start space-x-3">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-200">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6 relative" autoComplete="off" name="admin-signin">
            <AutofillDecoyFields />
            <div>
              <label htmlFor="admin-login-email" className="block text-sm font-medium text-slate-300 mb-2">
                Admin email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  id="admin-login-email"
                  name="admin-login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full pl-10 pr-3 py-3 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors"
                  placeholder="admin@eduguard.it"
                  {...autofillBlockProps}
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-login-password" className="block text-sm font-medium text-slate-300 mb-2">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  id="admin-login-password"
                  name="admin-login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-3 py-3 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors"
                  placeholder="Enter password"
                  {...autofillBlockProps}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-teal-500 text-white py-3 px-4 rounded-lg font-semibold hover:bg-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Signing in...' : 'Sign in as administrator'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-slate-400">
              Student or faculty?{' '}
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="text-teal-400 font-medium hover:text-teal-300 transition-colors"
              >
                Use student login
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
