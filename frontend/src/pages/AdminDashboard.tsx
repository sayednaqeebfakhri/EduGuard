import { useEffect, useState, lazy, Suspense } from 'react';
import {
  Users,
  AlertTriangle,
  Activity,
  Brain,
  ClipboardList,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AdminLayout, AdminSection } from '../components/AdminLayout';
import { AdminCoursesPanel } from '../components/AdminCoursesPanel';
import { StatsCard } from '../components/StatsCard';
import { Dashboard } from './Dashboard';
import {
  fetchStudents,
  listInterventions,
  trainModel,
} from '../lib/api';
import { Intervention, StudentWithPrediction } from '../types/database';

const AdminReportsPanel = lazy(() =>
  import('../components/AdminReportsPanel').then((m) => ({ default: m.AdminReportsPanel })),
);

interface AdminDashboardProps {
  onNavigate: (page: string) => void;
}

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const { token, signOut, profile } = useAuth();
  const [section, setSection] = useState<AdminSection>('overview');
  const [students, setStudents] = useState<StudentWithPrediction[]>([]);
  const [interventions, setInterventions] = useState<Record<number, Intervention[]>>({});
  const [loading, setLoading] = useState(true);
  const [training, setTraining] = useState(false);
  const [trainingMessage, setTrainingMessage] = useState<string | null>(null);
  const [syntheticSize, setSyntheticSize] = useState(1000);

  const loadData = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const studentList = await fetchStudents(token);
      setStudents(studentList);
      const interventionEntries = await Promise.all(
        studentList.map(async (s) => [s.id, await listInterventions(token, s.id)] as const),
      );
      setInterventions(Object.fromEntries(interventionEntries));
    } catch (err) {
      console.error('Failed to load admin data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token && section !== 'students') {
      loadData();
    }
  }, [token, section]);

  const handleSignOut = async () => {
    await signOut();
    onNavigate('home');
  };

  const handleTrainModel = async () => {
    if (!token) return;
    setTraining(true);
    setTrainingMessage(null);
    try {
      const result = await trainModel(token, {
        use_synthetic_data: true,
        synthetic_size: syntheticSize,
      });
      setTrainingMessage(
        `Trained ${result.model_name} on ${result.trained_samples} samples (accuracy ${(result.accuracy * 100).toFixed(1)}%)`,
      );
    } catch (err) {
      console.error(err);
      setTrainingMessage('Model training failed. Check backend logs.');
    } finally {
      setTraining(false);
    }
  };

  const totalStudents = students.length;
  const highRisk = students.filter((s) => s.prediction?.risk_level === 'high').length;
  const mediumRisk = students.filter((s) => s.prediction?.risk_level === 'medium').length;
  const lowRisk = students.filter((s) => s.prediction?.risk_level === 'low').length;
  const averageGPA = totalStudents
    ? (students.reduce((sum, s) => sum + s.gpa, 0) / totalStudents).toFixed(2)
    : '—';
  const averageAttendance = totalStudents
    ? `${(students.reduce((sum, s) => sum + s.attendance_rate, 0) / totalStudents).toFixed(1)}%`
    : '—';

  const allInterventions = Object.entries(interventions).flatMap(([studentId, items]) =>
    items.map((i) => ({ ...i, student: students.find((s) => s.id === Number(studentId)) })),
  );

  return (
    <AdminLayout active={section} onChangeSection={setSection} onSignOut={handleSignOut}>
      {section === 'overview' && (
        <div className="p-6 lg:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-100">
                Welcome back, {profile?.full_name?.split(' ')[0] ?? 'Admin'}
              </h1>
              <p className="text-slate-400">Quick view of the EduGuard system.</p>
            </div>
            <button
              onClick={loadData}
              disabled={loading}
              className="flex items-center space-x-2 px-3 py-2 text-sm bg-edu-surface border border-slate-700 rounded-lg shadow-sm hover:bg-slate-800/90 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatsCard title="Total Students" value={totalStudents} icon={Users} color="blue" />
            <StatsCard title="High Risk" value={highRisk} icon={AlertTriangle} color="red" />
            <StatsCard title="Average GPA" value={averageGPA} icon={TrendingUp} color="green" />
            <StatsCard title="Avg Attendance" value={averageAttendance} icon={Activity} color="yellow" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-edu-surface rounded-lg shadow-sm border border-slate-700 p-5">
              <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Risk Distribution</h3>
              <div className="space-y-3">
                <RiskBar label="High" value={highRisk} total={totalStudents} color="bg-red-950/350" />
                <RiskBar label="Medium" value={mediumRisk} total={totalStudents} color="bg-amber-500" />
                <RiskBar label="Low" value={lowRisk} total={totalStudents} color="bg-emerald-500" />
              </div>
            </div>

            <div className="bg-edu-surface rounded-lg shadow-sm border border-slate-700 p-5 lg:col-span-2">
              <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Latest Interventions</h3>
              {allInterventions.length === 0 ? (
                <p className="text-sm text-slate-500">No counselor interventions recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-800">
                  {allInterventions.slice(0, 5).map((item) => (
                    <li key={item.id} className="py-2 flex items-start justify-between">
                      <div className="min-w-0 pr-3">
                        <p className="text-sm font-medium text-slate-100 truncate">
                          {item.student?.full_name ?? 'Unknown student'}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{item.note}</p>
                      </div>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 capitalize">
                        {item.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {section === 'students' && (
        <div className="bg-edu-bg">
          <Dashboard />
        </div>
      )}

      {section === 'courses' && <AdminCoursesPanel />}

      {section === 'reports' && (
        <Suspense
          fallback={
            <div className="p-8 text-center text-slate-500 text-sm">Loading reports &amp; charts…</div>
          }
        >
          <AdminReportsPanel />
        </Suspense>
      )}

      {section === 'interventions' && (
        <div className="p-6 lg:p-8 space-y-4">
          <h1 className="text-2xl font-bold text-slate-100 flex items-center space-x-2">
            <ClipboardList className="h-6 w-6 text-teal-400" />
            <span>All Counselor Interventions</span>
          </h1>
          <p className="text-slate-400">Aggregated list of interventions across every student.</p>

          <div className="bg-edu-surface rounded-lg shadow-sm border border-slate-700 overflow-hidden">
            {allInterventions.length === 0 ? (
              <div className="p-8 text-center text-slate-500">No interventions yet.</div>
            ) : (
              <table className="min-w-full divide-y divide-slate-700">
                <thead className="bg-edu-bg">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Student</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Counselor</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Note</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Status</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {allInterventions.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2 text-sm text-slate-100">{item.student?.full_name ?? '—'}</td>
                      <td className="px-4 py-2 text-sm text-slate-300">{item.counselor_name}</td>
                      <td className="px-4 py-2 text-sm text-slate-300 max-w-md truncate">{item.note}</td>
                      <td className="px-4 py-2 text-sm capitalize">{item.status}</td>
                      <td className="px-4 py-2 text-xs text-slate-500">
                        {new Date(item.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {section === 'model' && (
        <div className="p-6 lg:p-8 space-y-4">
          <h1 className="text-2xl font-bold text-slate-100 flex items-center space-x-2">
            <Brain className="h-6 w-6 text-teal-400" />
            <span>Dropout Prediction Model</span>
          </h1>
          <p className="text-slate-400">
            Retrain the dropout-risk classifier with the latest synthetic dataset.
          </p>

          <div className="bg-edu-surface rounded-lg shadow-sm border border-slate-700 p-6 max-w-2xl">
            <p className="text-sm text-slate-300 mb-4">
              Training generates a balanced synthetic dataset labelled with realistic academic and
              behavioural risk factors. Pick a sample size, then kick off training — new model versions
              are persisted to disk and recorded in the database.
            </p>
            <label className="block text-xs font-medium text-slate-400 mb-1">Synthetic dataset size</label>
            <input
              type="number"
              min={200}
              max={5000}
              step={100}
              value={syntheticSize}
              onChange={(e) => {
                const v = parseInt(e.target.value);
                setSyntheticSize(Number.isFinite(v) ? Math.min(5000, Math.max(200, v)) : 1000);
              }}
              className="w-40 px-3 py-2 mb-4 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500"
            />
            <div>
              <button
                onClick={handleTrainModel}
                disabled={training}
                className="inline-flex items-center space-x-2 px-4 py-2 bg-teal-500 hover:bg-teal-400 text-white font-semibold rounded-lg disabled:opacity-50"
              >
                <Brain className="h-4 w-4" />
                <span>{training ? 'Training...' : 'Train Model Now'}</span>
              </button>
            </div>
            {trainingMessage && (
              <p className="mt-4 text-sm text-slate-300 bg-edu-bg border border-slate-700 rounded p-3">
                {trainingMessage}
              </p>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

function RiskBar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-slate-400">{label}</span>
        <span className="text-slate-100 font-medium">{value} ({pct}%)</span>
      </div>
      <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
        <div className={`${color} h-2`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
