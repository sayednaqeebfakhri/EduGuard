import { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Calendar,
  ClipboardList,
  FileText,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { fetchStudentTracking } from '../lib/api';
import { StudentTrackingResponse, StudentWithPrediction } from '../types/database';
import { formatSemester } from '../lib/studentFormHelpers';

interface StudentTrackingModalProps {
  student: StudentWithPrediction | null;
  onClose: () => void;
}

const RISK_PILL: Record<string, string> = {
  on_track: 'bg-teal-950/50 text-teal-200 border border-teal-600/50',
  high: 'bg-red-950/50 text-red-300 border border-red-800/50',
  medium: 'bg-amber-950/50 text-amber-200 border border-amber-700/50',
  low: 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/50',
  unknown: 'bg-slate-800 text-slate-300 border border-slate-600',
};

const EVENT_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  created: User,
  prediction: Activity,
  intervention: ClipboardList,
};

const chartTooltipStyle = {
  contentStyle: {
    backgroundColor: '#1e2736',
    border: '1px solid #475569',
    borderRadius: '8px',
    color: '#e8eef7',
  },
};

const panelCls = 'bg-edu-bg border border-slate-700 rounded-lg p-4';

export function StudentTrackingModal({ student, onClose }: StudentTrackingModalProps) {
  const { token } = useAuth();
  const [data, setData] = useState<StudentTrackingResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!student || !token) return;
    setLoading(true);
    setError(null);
    setData(null);
    fetchStudentTracking(token, student.id)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load tracking data'))
      .finally(() => setLoading(false));
  }, [student, token]);

  if (!student) return null;

  const trend = (data?.predictions ?? []).map((p) => ({
    date: new Date(p.predicted_at).toLocaleDateString(),
    risk: Number(p.risk_score.toFixed(1)),
  }));

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-edu-surface w-full max-w-5xl rounded-xl shadow-2xl max-h-[92vh] overflow-y-auto border border-slate-700">
        <div className="px-6 py-4 border-b border-slate-700 flex items-center justify-between sticky top-0 bg-edu-surface z-10">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">
              Tracking — {student.full_name}
            </h2>
            <p className="text-xs text-slate-400">
              {student.student_id} · {student.department} · {formatSemester(student.year)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-100 p-1 rounded-lg hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {loading && <p className="text-sm text-slate-400">Loading tracking data...</p>}
          {error && (
            <div className="p-3 bg-red-950/35 border border-red-800/45 rounded text-sm text-red-200">
              {error}
            </div>
          )}

          {data && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <SnapshotCell label="GPA" value={data.student.gpa.toFixed(2)} icon={TrendingUp} />
                <SnapshotCell
                  label="Attendance"
                  value={`${data.student.attendance_rate.toFixed(0)}%`}
                  icon={Activity}
                />
                <SnapshotCell
                  label="Failed Courses"
                  value={String(data.student.failed_courses)}
                  icon={AlertCircle}
                />
                <SnapshotCell
                  label="Latest Risk"
                  value={
                    data.latest_prediction
                      ? `${data.latest_prediction.risk_level.toUpperCase()} (${data.latest_prediction.risk_score.toFixed(1)}%)`
                      : 'Not evaluated'
                  }
                  icon={FileText}
                />
              </div>

              <div className={panelCls}>
                <h3 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-teal-400" />
                  Risk Score Over Time
                </h3>
                {trend.length < 2 ? (
                  <p className="text-sm text-slate-400 py-6 text-center">
                    Not enough prediction history to plot. Run additional predictions to build the
                    trend line.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={trend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#cbd5e1' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#cbd5e1' }} />
                      <Tooltip {...chartTooltipStyle} />
                      <Line type="monotone" dataKey="risk" stroke="#f87171" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className={panelCls}>
                <h3 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-teal-400" />
                  Timeline
                </h3>
                {data.timeline.length === 0 ? (
                  <p className="text-sm text-slate-400 py-4 text-center">No activity recorded.</p>
                ) : (
                  <ul className="space-y-3">
                    {data.timeline.map((event, idx) => {
                      const Icon = EVENT_ICON[event.kind] || Calendar;
                      return (
                        <li key={idx} className="flex gap-3">
                          <div className="flex-shrink-0 mt-0.5">
                            <div className="h-7 w-7 rounded-full bg-slate-800 border border-slate-600 flex items-center justify-center">
                              <Icon className="h-3.5 w-3.5 text-teal-400" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-medium text-slate-100">{event.summary}</p>
                              {event.risk_level && (
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full ${RISK_PILL[event.risk_level] ?? RISK_PILL.unknown}`}
                                >
                                  {event.risk_level.toUpperCase()}
                                </span>
                              )}
                              {event.status && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-600 capitalize">
                                  {event.status}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500">
                              {new Date(event.occurred_at).toLocaleString()}
                            </p>
                            {event.detail && (
                              <p className="text-xs text-slate-300 mt-1">{event.detail}</p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={panelCls}>
                  <h3 className="text-sm font-semibold text-slate-200 mb-3">
                    Prediction History ({data.predictions.length})
                  </h3>
                  {data.predictions.length === 0 ? (
                    <p className="text-sm text-slate-400">No predictions yet.</p>
                  ) : (
                    <ul className="space-y-2 max-h-60 overflow-y-auto">
                      {[...data.predictions].reverse().map((p) => (
                        <li
                          key={p.id}
                          className="text-xs border border-slate-700 rounded-lg p-2 bg-edu-surface"
                        >
                          <div className="flex justify-between gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full ${RISK_PILL[p.risk_level] ?? RISK_PILL.unknown}`}
                            >
                              {p.risk_level.toUpperCase()} {p.risk_score.toFixed(1)}%
                            </span>
                            <span className="text-slate-500 shrink-0">
                              {new Date(p.predicted_at).toLocaleDateString()}
                            </span>
                          </div>
                          {p.explanation && (
                            <p className="mt-1.5 text-slate-300 leading-relaxed">{p.explanation}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className={panelCls}>
                  <h3 className="text-sm font-semibold text-slate-200 mb-3">
                    Interventions ({data.interventions.length})
                  </h3>
                  {data.interventions.length === 0 ? (
                    <p className="text-sm text-slate-400">No counselor interventions yet.</p>
                  ) : (
                    <ul className="space-y-2 max-h-60 overflow-y-auto">
                      {[...data.interventions].reverse().map((i) => (
                        <li
                          key={i.id}
                          className="text-xs border border-slate-700 rounded-lg p-2 bg-edu-surface"
                        >
                          <div className="flex justify-between gap-2">
                            <span className="font-medium text-slate-100">{i.counselor_name}</span>
                            <span className="text-slate-500 shrink-0">
                              {new Date(i.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-slate-300 mt-0.5">{i.note}</p>
                          {i.action_plan && (
                            <p className="text-slate-400 mt-1">
                              <span className="font-medium text-slate-300">Plan:</span> {i.action_plan}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SnapshotCell({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="bg-edu-bg border border-slate-700 rounded-lg p-3 flex items-center justify-between">
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-sm font-semibold text-slate-100 mt-0.5">{value}</p>
      </div>
      <Icon className="h-4 w-4 text-teal-400" />
    </div>
  );
}
