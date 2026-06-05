import { ReactNode } from 'react';
import {
  LayoutDashboard,
  Users,
  Brain,
  BookOpen,
  BarChart3,
  ClipboardList,
  GraduationCap,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export type AdminSection =
  | 'overview'
  | 'students'
  | 'courses'
  | 'interventions'
  | 'reports'
  | 'model';

interface AdminLayoutProps {
  active: AdminSection;
  onChangeSection: (section: AdminSection) => void;
  onSignOut: () => void;
  children: ReactNode;
}

const navItems: Array<{ key: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'students', label: 'Students', icon: Users },
  { key: 'courses', label: 'Courses', icon: BookOpen },
  { key: 'interventions', label: 'Interventions', icon: ClipboardList },
  { key: 'reports', label: 'Reports', icon: BarChart3 },
  { key: 'model', label: 'ML Model', icon: Brain },
];

export function AdminLayout({ active, onChangeSection, onSignOut, children }: AdminLayoutProps) {
  const { profile } = useAuth();

  return (
    <div className="min-h-screen bg-edu-bg flex">
      <aside className="hidden md:flex md:flex-col w-64 bg-edu-surface border-r border-slate-700 shadow-sm">
        <div className="px-5 py-5 border-b border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-teal-950/35 rounded-lg border border-teal-800/50">
              <GraduationCap className="h-6 w-6 text-teal-400" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-slate-100 leading-tight truncate">EduGuard</p>
              <p className="text-xs text-teal-400 font-medium truncate">Admin dashboard</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ key, label, icon: Icon }) => {
            const isActive = key === active;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChangeSection(key)}
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-950/25 text-teal-200 border border-teal-900/35 shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/90 border border-transparent'
                }`}
              >
                <Icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-teal-400' : 'text-slate-500'}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-3 py-4 border-t border-slate-800 space-y-3 bg-edu-bg/80">
          {profile && (
            <div className="px-2">
              <p className="text-sm font-medium text-slate-100 truncate">{profile.full_name}</p>
              <p className="text-xs text-slate-500 truncate capitalize">{profile.role}</p>
            </div>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center space-x-2 px-3 py-2 text-sm font-medium text-slate-300 bg-edu-surface border border-slate-700 hover:bg-slate-800/90 rounded-lg transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden bg-edu-surface border-b border-slate-700 px-4 py-3 flex items-center justify-between shadow-sm">
          <div className="flex items-center space-x-2 min-w-0">
            <GraduationCap className="h-5 w-5 text-teal-400 shrink-0" />
            <span className="font-semibold text-slate-100 truncate">Admin</span>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="flex items-center space-x-1 text-sm text-slate-400 hover:text-slate-100"
          >
            <LogOut className="h-4 w-4" />
            <span>Out</span>
          </button>
        </header>

        <div className="md:hidden bg-edu-surface border-b border-slate-700 px-2 py-2 flex overflow-x-auto gap-1.5">
          {navItems.map(({ key, label, icon: Icon }) => {
            const isActive = key === active;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChangeSection(key)}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors border ${
                  isActive
                    ? 'bg-teal-950/25 text-teal-200 border-teal-800/50'
                    : 'text-slate-300 border-slate-700 bg-edu-surface hover:bg-slate-800/90'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
