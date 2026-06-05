import { useState, FormEvent } from 'react';
import { UserPlus, Mail, Lock, User, Shield, AlertCircle, CheckCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { validateEmail, validateFullName, validatePassword } from '../lib/validation';
import { AutofillDecoyFields, autofillBlockProps, preventAutofillOnFocus, registerPasswordProps } from '../lib/authFormAutofill';

interface RegisterProps {
  onNavigate: (page: string) => void;
}

export function Register({ onNavigate }: RegisterProps) {
  const { signUp } = useAuth();
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student' as 'admin' | 'faculty' | 'student',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    const nameError = validateFullName(formData.fullName);
    if (nameError) {
      setError(nameError);
      return;
    }

    const emailError = validateEmail(formData.email);
    if (emailError) {
      setError(emailError);
      return;
    }

    const passwordError = validatePassword(formData.password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setLoading(true);

    try {
      const { error } = await signUp(
        formData.email.trim(),
        formData.password,
        formData.fullName.trim(),
        formData.role
      );

      if (error) {
        const message = error instanceof Error ? error.message : 'Failed to create account. Please try again.';
        if (message.includes('already registered')) {
          setError('This email is already registered. Please sign in instead.');
        } else {
          setError(message || 'Failed to create account. Please try again.');
        }
      } else {
        setSuccess(true);
        setTimeout(() => {
          onNavigate('dashboard');
        }, 2000);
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
        <div className="bg-edu-surface rounded-2xl shadow-xl p-8 border border-slate-800">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-teal-950/35 rounded-full mb-4">
              <UserPlus className="h-8 w-8 text-teal-400" />
            </div>
            <h2 className="text-3xl font-bold text-slate-100">Create Account</h2>
            <p className="text-slate-400 mt-2">Join EduGuard to start tracking students</p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-950/35 border border-red-800/45 rounded-lg flex items-start space-x-3">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-200">{error}</p>
            </div>
          )}

          {success && (
            <div className="mb-6 p-4 bg-emerald-950/35 border border-emerald-800/45 rounded-lg flex items-start space-x-3">
              <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-emerald-200">Account created successfully! Redirecting to dashboard...</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5 relative" autoComplete="off" name="student-register">
            <AutofillDecoyFields />
            <div>
              <label htmlFor="register-full-name" className="block text-sm font-medium text-slate-300 mb-2">
                Full Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  id="register-full-name"
                  name="register-full-name"
                  type="text"
                  required
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="block w-full pl-10 pr-3 py-3 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors"
                  placeholder="Enter Your Full Name"
                  autoComplete="name"
                  readOnly
                  onFocus={preventAutofillOnFocus}
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">Letters and spaces only — no numbers or symbols.</p>
            </div>

            <div>
              <label htmlFor="register-email" className="block text-sm font-medium text-slate-300 mb-2">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  id="register-email"
                  name="register-email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="block w-full pl-10 pr-3 py-3 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors"
                  placeholder="your@email.com"
                  {...autofillBlockProps}
                />
              </div>
            </div>

            <div>
              <label htmlFor="role" className="block text-sm font-medium text-slate-300 mb-2">
                Role
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Shield className="h-5 w-5 text-slate-500" />
                </div>
                <select
                  id="role"
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value as 'admin' | 'faculty' | 'student' })}
                  className="block w-full pl-10 pr-3 py-3 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors appearance-none"
                >
                  <option value="student">Student</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="register-password" className="block text-sm font-medium text-slate-300 mb-2">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  id="register-password"
                  name="register-password"
                  type="password"
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="block w-full pl-10 pr-3 py-3 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors"
                  placeholder="Min. 8 characters"
                  {...registerPasswordProps}
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                At least 8 characters with uppercase, lowercase, number, and special character.
              </p>
            </div>

            <div>
              <label htmlFor="register-confirm-password" className="block text-sm font-medium text-slate-300 mb-2">
                Confirm Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  id="register-confirm-password"
                  name="register-confirm-password"
                  type="password"
                  required
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  className="block w-full pl-10 pr-3 py-3 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors"
                  placeholder="Confirm your password"
                  {...registerPasswordProps}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || success}
              className="w-full bg-teal-500 text-white py-3 px-4 rounded-lg font-semibold hover:bg-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <div className="mt-6 space-y-2 text-center">
            <p className="text-sm text-slate-400">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="text-teal-400 font-medium hover:text-teal-300 transition-colors"
              >
                Student login
              </button>
            </p>
            <p className="text-sm text-slate-500">
              Administrator?{' '}
              <button
                type="button"
                onClick={() => onNavigate('admin-login')}
                className="text-teal-400 font-medium hover:text-teal-200"
              >
                Admin login
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
