import { useCallback, useEffect, useState } from 'react';
import { GraduationCap, LogOut, ShieldCheck, Users, Bell, Calculator } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchMyEarlyWarnings } from '../lib/api';
import { EarlyWarningDrawer } from './EarlyWarningDrawer';

interface NavigationProps {
  currentPage: string;
  onNavigate: (page: string) => void;
}

export function Navigation({ currentPage, onNavigate }: NavigationProps) {
  const { user, profile, token, signOut } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const isStudent = profile?.role === 'student';

  const refreshUnread = useCallback(async () => {
    if (!token || !isStudent) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await fetchMyEarlyWarnings(token);
      setUnreadCount(data.unread_count);
    } catch {
      /* ignore — drawer will show error if opened */
    }
  }, [token, isStudent]);

  useEffect(() => {
    refreshUnread();
  }, [refreshUnread, currentPage]);

  useEffect(() => {
    const handler = () => refreshUnread();
    window.addEventListener('eduguard:warnings-updated', handler);
    return () => window.removeEventListener('eduguard:warnings-updated', handler);
  }, [refreshUnread]);

  const handleSignOut = async () => {
    await signOut();
    onNavigate('home');
  };

  return (
    <>
      <nav className="bg-edu-surface shadow-sm border-b border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap justify-between items-center gap-y-3 py-3 md:py-0 md:h-16">
            <div className="flex items-center space-x-6 lg:space-x-8 min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="flex items-center space-x-2 text-teal-400 hover:text-teal-300 transition-colors shrink-0"
              >
                <GraduationCap className="h-8 w-8 shrink-0" />
                <span className="font-bold text-xl">EduGuard</span>
              </button>

            {user && (
              <div className="hidden md:flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    currentPage === 'dashboard'
                      ? 'bg-teal-950/25 text-teal-300'
                      : 'text-slate-300 hover:bg-slate-800/90'
                  }`}
                >
                  Dashboard
                </button>
                {isStudent && (
                  <button
                    type="button"
                    onClick={() => onNavigate('gpa-predictor')}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors inline-flex items-center gap-1.5 ${
                      currentPage === 'gpa-predictor'
                        ? 'bg-teal-950/25 text-teal-300'
                        : 'text-slate-300 hover:bg-slate-800/90'
                    }`}
                  >
                    <Calculator className="h-4 w-4" />
                    GPA Predictor
                  </button>
                )}
              </div>
            )}
            </div>

          <div className="flex flex-wrap items-center justify-end gap-2 w-full sm:w-auto">
            {user && profile && isStudent && (
              <button
                type="button"
                onClick={() => onNavigate('gpa-predictor')}
                className={`md:hidden inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                  currentPage === 'gpa-predictor'
                    ? 'bg-teal-950/25 text-teal-300'
                    : 'text-slate-300 border border-slate-600 hover:bg-slate-800/90'
                }`}
              >
                <Calculator className="h-4 w-4" />
                GPA
              </button>
            )}
            {user && profile ? (
                <div className="flex items-center flex-wrap gap-3 justify-end">
                  {isStudent && token && (
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(true)}
                      className="relative p-2 rounded-lg text-slate-300 hover:text-teal-300 hover:bg-slate-800/90 transition-colors"
                      aria-label={`Early warnings${unreadCount ? `, ${unreadCount} unread` : ''}`}
                    >
                      <Bell className="h-5 w-5" />
                      {unreadCount > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold">
                          {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                      )}
                    </button>
                  )}
                  <div className="text-sm text-right">
                    <p className="font-medium text-slate-100">{profile.full_name}</p>
                    <p className="text-slate-500 capitalize text-xs">{profile.role}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex items-center space-x-2 px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-100 hover:bg-slate-800/90 rounded-md transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-teal-300 bg-teal-950/25 border border-teal-800/50 rounded-lg hover:bg-slate-800 transition-colors"
                  >
                    <Users className="h-4 w-4" />
                    Student login
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('admin-login')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-200 bg-edu-surface border border-slate-600 rounded-lg hover:bg-slate-800/90 transition-colors"
                  >
                    <ShieldCheck className="h-4 w-4 text-teal-400" />
                    Admin login
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="px-4 py-2 text-sm font-semibold text-slate-950 bg-teal-500 hover:bg-teal-400 rounded-lg transition-colors shadow-edu-accent"
                  >
                    Register
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      {isStudent && token && (
        <EarlyWarningDrawer
          token={token}
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          onUnreadChange={setUnreadCount}
        />
      )}
    </>
  );
}
