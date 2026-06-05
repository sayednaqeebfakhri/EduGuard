import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  PieChart as PieIcon,
  RefreshCw,
  TrendingUp,
  Users as UsersIcon,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { fetchCourses, fetchStudents, fetchStudentPredictions } from '../lib/api';
import { Course, Prediction, StudentWithPrediction } from '../types/database';
import { formatSemester } from '../lib/studentFormHelpers';

const RISK_COLORS: Record<string, string> = {
  high: '#ef4444',
  medium: '#f59e0b',
  low: '#10b981',
  unknown: '#94a3b8',
};

const CHART_GRID_STROKE = '#475569';

const chartTooltipProps = {
  contentStyle: {
    backgroundColor: '#1e2736',
    border: '1px solid #475569',
    borderRadius: '8px',
    color: '#e8eef7',
  },
};

const chartLegendProps = {
  wrapperStyle: { color: '#cbd5e1', fontSize: '12px' },
};

export function AdminReportsPanel() {
  const { token } = useAuth();
  const [students, setStudents] = useState<StudentWithPrediction[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [predictionHistory, setPredictionHistory] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [s, c] = await Promise.all([fetchStudents(token), fetchCourses(token)]);
      setStudents(s);
      setCourses(c);
      const histories = await Promise.all(
        s.map((stu) => fetchStudentPredictions(token, stu.id).catch(() => [] as Prediction[])),
      );
      setPredictionHistory(histories.flat());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [token]);

  const riskData = useMemo(() => {
    const counts: Record<string, number> = { low: 0, medium: 0, high: 0, unknown: 0 };
    for (const s of students) {
      const key = (s.prediction?.risk_level || 'unknown') as keyof typeof counts;
      counts[key] = (counts[key] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [students]);

  const departmentData = useMemo(() => {
    const map = new Map<string, { department: string; total: number; high: number; medium: number; low: number }>();
    for (const s of students) {
      const dept = s.department || 'Unspecified';
      if (!map.has(dept)) {
        map.set(dept, { department: dept, total: 0, high: 0, medium: 0, low: 0 });
      }
      const entry = map.get(dept)!;
      entry.total += 1;
      const lvl = (s.prediction?.risk_level || 'unknown') as 'high' | 'medium' | 'low' | 'unknown';
      if (lvl === 'high' || lvl === 'medium' || lvl === 'low') entry[lvl] += 1;
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total).slice(0, 8);
  }, [students]);

  const riskBySemesterData = useMemo(() => {
    const map = new Map<number, { semester: string; high: number; medium: number; low: number }>();
    for (const s of students) {
      if (!map.has(s.year)) {
        map.set(s.year, { semester: formatSemester(s.year), high: 0, medium: 0, low: 0 });
      }
      const entry = map.get(s.year)!;
      const lvl = (s.prediction?.risk_level || 'unknown') as 'high' | 'medium' | 'low' | 'unknown';
      if (lvl === 'high' || lvl === 'medium' || lvl === 'low') entry[lvl] += 1;
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a - b)
      .map(([, v]) => v);
  }, [students]);

  const gpaBuckets = useMemo(() => {
    const buckets = [
      { range: '0-1.0', count: 0 },
      { range: '1.0-2.0', count: 0 },
      { range: '2.0-2.5', count: 0 },
      { range: '2.5-3.0', count: 0 },
      { range: '3.0-3.5', count: 0 },
      { range: '3.5-4.0', count: 0 },
    ];
    for (const s of students) {
      const g = s.gpa;
      if (g < 1) buckets[0].count++;
      else if (g < 2) buckets[1].count++;
      else if (g < 2.5) buckets[2].count++;
      else if (g < 3) buckets[3].count++;
      else if (g < 3.5) buckets[4].count++;
      else buckets[5].count++;
    }
    return buckets;
  }, [students]);

  const riskTrend = useMemo(() => {
    const byDay = new Map<string, { date: string; avgRisk: number; count: number; sum: number }>();
    for (const p of predictionHistory) {
      const key = p.predicted_at.slice(0, 10);
      if (!byDay.has(key)) {
        byDay.set(key, { date: key, avgRisk: 0, count: 0, sum: 0 });
      }
      const entry = byDay.get(key)!;
      entry.count += 1;
      entry.sum += p.risk_score;
    }
    return Array.from(byDay.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => ({ date: e.date, avgRisk: Number((e.sum / e.count).toFixed(2)) }));
  }, [predictionHistory]);

  const difficultyData = useMemo(() => {
    const buckets = [1, 2, 3, 4, 5].map((d) => ({ difficulty: `${d}/5`, count: 0 }));
    for (const c of courses) {
      if (c.difficulty == null) continue;
      const idx = Math.min(4, Math.max(0, Math.round(c.difficulty) - 1));
      buckets[idx].count += 1;
    }
    return buckets;
  }, [courses]);

  const semesterData = useMemo(() => {
    const buckets = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ semester: `Sem ${s}`, count: 0 }));
    for (const c of courses) {
      if (c.offered_in_semester == null) continue;
      const idx = c.offered_in_semester - 1;
      if (idx >= 0 && idx < 8) buckets[idx].count += 1;
    }
    return buckets;
  }, [courses]);

  const totalStudents = students.length;
  const evaluated = students.filter((s) => s.prediction).length;
  const evaluatedPct = totalStudents > 0 ? Math.round((evaluated / totalStudents) * 100) : 0;
  const totalCourses = courses.length;
  const totalPredictions = predictionHistory.length;

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500">Loading report data...</div>
    );
  }

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-teal-400" />
            Visual Reports
          </h1>
          <p className="text-slate-400 text-sm">Comprehensive analytics on student risk, performance, and the course catalog.</p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-edu-surface border border-slate-700 rounded-lg hover:bg-slate-800/90"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Kpi icon={UsersIcon} label="Students Tracked" value={totalStudents} accent="text-teal-400" />
        <Kpi
          icon={Activity}
          label="With Predictions"
          value={`${evaluated} (${evaluatedPct}%)`}
          accent="text-emerald-600"
        />
        <Kpi icon={AlertTriangle} label="Total Predictions Run" value={totalPredictions} accent="text-teal-400" />
        <Kpi icon={TrendingUp} label="Courses in Catalog" value={totalCourses} accent="text-purple-400" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Risk Level Distribution" icon={PieIcon}>
          {totalStudents === 0 ? (
            <Empty message="No students yet." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={riskData.filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {riskData.map((entry) => (
                    <Cell key={entry.name} fill={RISK_COLORS[entry.name] || '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip {...chartTooltipProps} />
                <Legend {...chartLegendProps} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Risk by Semester" icon={BarChart3}>
          {riskBySemesterData.length === 0 ? (
            <Empty message="No data to plot." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={riskBySemesterData}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
                <XAxis dataKey="semester" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <Tooltip {...chartTooltipProps} />
                <Legend {...chartLegendProps} />
                <Bar dataKey="high" stackId="a" fill={RISK_COLORS.high} name="High" />
                <Bar dataKey="medium" stackId="a" fill={RISK_COLORS.medium} name="Medium" />
                <Bar dataKey="low" stackId="a" fill={RISK_COLORS.low} name="Low" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="GPA Distribution" icon={TrendingUp}>
          {totalStudents === 0 ? (
            <Empty message="No GPA data." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={gpaBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
                <XAxis dataKey="range" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <Tooltip {...chartTooltipProps} />
                <Bar dataKey="count" fill="#2dd4bf" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Department vs Risk" icon={BarChart3}>
          {departmentData.length === 0 ? (
            <Empty message="Add students with department info to see this chart." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={departmentData}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
                <XAxis dataKey="department" tick={{ fill: '#cbd5e1', fontSize: 11 }} interval={0} angle={-15} textAnchor="end" height={60} />
                <YAxis allowDecimals={false} tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <Tooltip {...chartTooltipProps} />
                <Legend {...chartLegendProps} />
                <Bar dataKey="high" stackId="a" fill={RISK_COLORS.high} name="High" />
                <Bar dataKey="medium" stackId="a" fill={RISK_COLORS.medium} name="Medium" />
                <Bar dataKey="low" stackId="a" fill={RISK_COLORS.low} name="Low" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Average Risk Score Over Time" icon={Activity}>
          {riskTrend.length === 0 ? (
            <Empty message="No prediction history recorded yet." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={riskTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
                <XAxis dataKey="date" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <Tooltip {...chartTooltipProps} />
                <Line type="monotone" dataKey="avgRisk" stroke="#dc2626" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Course Difficulty Distribution" icon={BarChart3}>
          {totalCourses === 0 ? (
            <Empty message="No courses in catalog." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={difficultyData}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
                <XAxis dataKey="difficulty" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <Tooltip {...chartTooltipProps} />
                <Bar dataKey="count" fill="#7c3aed" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Courses Offered per Semester" icon={BarChart3} className="lg:col-span-2">
          {totalCourses === 0 ? (
            <Empty message="No courses in catalog." />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={semesterData}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_STROKE} />
                <XAxis dataKey="semester" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <Tooltip {...chartTooltipProps} />
                <Bar dataKey="count" fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  accent: string;
}) {
  return (
    <div className="bg-edu-surface rounded-lg border border-slate-700 p-4 flex items-center justify-between">
      <div>
        <p className="text-xs text-slate-500 uppercase tracking-wide">{label}</p>
        <p className="text-xl font-bold text-slate-100 mt-1">{value}</p>
      </div>
      <Icon className={`h-6 w-6 ${accent}`} />
    </div>
  );
}

function ChartCard({
  title,
  icon: Icon,
  children,
  className,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-edu-surface rounded-lg border border-slate-700 p-5 ${className ?? ''}`}>
      <div className="flex items-center gap-2 mb-3">
        <Icon className="h-4 w-4 text-slate-500" />
        <h3 className="text-sm font-semibold text-slate-300">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function Empty({ message }: { message: string }) {
  return <div className="py-16 text-center text-sm text-slate-500">{message}</div>;
}
