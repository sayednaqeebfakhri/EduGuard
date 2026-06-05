import { useEffect, useState, FormEvent } from 'react';
import {
  Activity,
  AlertCircle,
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileDown,
  GraduationCap,
  Lightbulb,
  Pencil,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  downloadMyPdfReport,
  fetchMyStudent,
  submitMyStudent,
  SelfStudentPayload,
} from '../lib/api';
import { StudentWithPrediction } from '../types/database';
import { CourseGuidanceModal } from '../components/CourseGuidanceModal';
import { notifyWarningsUpdated } from '../components/EarlyWarningDrawer';
import {
  formatSemester,
  countInputValue,
  numInputValue,
  parseCountInput,
  parseFloatInput,
  parseIntInput,
  PREREQUISITE_GAPS_HELP,
  RISK_FACTOR_LABELS,
  RISK_LEVEL_LABELS,
  SEMESTER_OPTIONS,
} from '../lib/studentFormHelpers';

const inputCls =
  'w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent disabled:bg-slate-100 disabled:text-slate-500';

/** Form state: null on count fields = empty input; 0 is a valid entered value. */
type ProfileFormState = Omit<SelfStudentPayload, 'failed_courses' | 'prerequisite_gaps'> & {
  failed_courses: number | null;
  prerequisite_gaps: number | null;
};

const emptyForm: ProfileFormState = {
  student_id: '',
  department: '',
  year: 1,
  gpa: 0,
  attendance_rate: 0,
  assignments_completed: 0,
  total_assignments: 0,
  failed_courses: null,
  prerequisite_gaps: null,
  study_hours_per_week: 0,
  financial_stress_level: 0,
  family_support_level: 0,
};

function toSubmitPayload(form: ProfileFormState): SelfStudentPayload {
  return {
    ...form,
    failed_courses: form.failed_courses ?? 0,
    prerequisite_gaps: form.prerequisite_gaps ?? 0,
  };
}

const riskBg: Record<string, string> = {
  on_track: 'bg-teal-950/40 text-teal-100 border-teal-600/60',
  low: 'bg-emerald-950/35 text-emerald-200 border-emerald-800/45',
  medium: 'bg-amber-950/35 text-amber-200 border-amber-700/50',
  high: 'bg-red-950/35 text-red-200 border-red-800/45',
};

export function StudentDashboard() {
  const { token, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [record, setRecord] = useState<StudentWithPrediction | null>(null);
  const [formData, setFormData] = useState<ProfileFormState>(emptyForm);
  const [showGuidance, setShowGuidance] = useState(false);

  useEffect(() => {
    if (!token) return;
    loadMyRecord();
  }, [token]);

  const loadMyRecord = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await fetchMyStudent(token);
      setRecord(data);
      if (data) {
        setFormData({
          student_id: data.student_id,
          department: data.department,
          year: data.year,
          gpa: data.gpa,
          attendance_rate: data.attendance_rate,
          assignments_completed: data.assignments_completed,
          total_assignments: data.total_assignments,
          failed_courses: data.failed_courses,
          prerequisite_gaps: data.prerequisite_gaps,
          study_hours_per_week: data.study_hours_per_week,
          financial_stress_level: data.financial_stress_level,
          family_support_level: data.family_support_level,
        });
      }
    } catch (error) {
      console.error('Failed to load student record:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setErrorMessage('');
    setSubmitting(true);
    try {
      if (formData.failed_courses === null || formData.prerequisite_gaps === null) {
        setErrorMessage('Please enter Failed Courses and Prerequisite Gaps (use 0 if none).');
        setSubmitting(false);
        return;
      }
      const updated = await submitMyStudent(token, toSubmitPayload(formData));
      setRecord(updated);
      setEditing(false);
      notifyWarningsUpdated();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Submission failed';
      setErrorMessage(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadReport = async () => {
    if (!token) return;
    try {
      await downloadMyPdfReport(token);
    } catch (error) {
      console.error('Failed to download report:', error);
      alert('Failed to download report.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-edu-bg flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-500 mx-auto"></div>
          <p className="mt-4 text-slate-400">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  const showForm = !record || editing;
  const prediction = record?.prediction;

  return (
    <div className="min-h-screen bg-edu-bg">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-bold text-slate-100 mb-2">
              Welcome, {profile?.full_name || 'Student'}
            </h1>
            <p className="text-slate-400">
              View your academic performance, dropout risk and personalized recommendations.
            </p>
          </div>
          <button
            onClick={() => setShowGuidance(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 shadow-sm"
          >
            <ClipboardCheck className="h-4 w-4" />
            Course Registration Guidance
          </button>
        </div>

        {showForm ? (
          <div className="bg-edu-surface rounded-lg shadow-sm border border-slate-700 p-6">
            <h2 className="text-xl font-semibold text-slate-100 mb-4">
              {record ? 'Update My Academic Profile' : 'Enter My Academic Profile'}
            </h2>
            {errorMessage && (
              <div className="mb-4 p-3 bg-red-950/35 border border-red-800/45 rounded text-sm text-red-200">
                {errorMessage}
              </div>
            )}
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="University Student ID">
                <input
                  type="text"
                  required
                  value={formData.student_id}
                  disabled={!!record}
                  onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
                  className={inputCls}
                  placeholder="e.g., SP21-BCS-123"
                />
              </Field>
              <Field label="Department">
                <input
                  type="text"
                  required
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className={inputCls}
                  placeholder="Computer Science"
                />
              </Field>
              <Field
                label="Current Semester"
                hint="Which semester you are in now (e.g. 1 = first semester, 8 = final semester of a 4-year program)."
              >
                <select
                  value={formData.year}
                  onChange={(e) => setFormData({ ...formData, year: parseInt(e.target.value) })}
                  className={inputCls}
                >
                  {SEMESTER_OPTIONS.map((sem) => (
                    <option key={sem} value={sem}>
                      {formatSemester(sem)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="GPA (0.00 - 4.00)">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="4"
                  required
                  value={numInputValue(formData.gpa)}
                  onChange={(e) => setFormData({ ...formData, gpa: parseFloatInput(e.target.value) })}
                  className={inputCls}
                  placeholder="e.g. 3.2"
                />
              </Field>
              <Field label="Attendance Rate (%)">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  required
                  value={numInputValue(formData.attendance_rate)}
                  onChange={(e) =>
                    setFormData({ ...formData, attendance_rate: parseFloatInput(e.target.value) })
                  }
                  className={inputCls}
                  placeholder="e.g. 85"
                />
              </Field>
              <Field label="Assignments Completed">
                <input
                  type="number"
                  min="0"
                  required
                  value={numInputValue(formData.assignments_completed)}
                  onChange={(e) =>
                    setFormData({ ...formData, assignments_completed: parseIntInput(e.target.value) })
                  }
                  className={inputCls}
                  placeholder="e.g. 8"
                />
              </Field>
              <Field label="Total Assignments">
                <input
                  type="number"
                  min="0"
                  required
                  value={numInputValue(formData.total_assignments)}
                  onChange={(e) =>
                    setFormData({ ...formData, total_assignments: parseIntInput(e.target.value) })
                  }
                  className={inputCls}
                  placeholder="e.g. 10"
                />
              </Field>
              <Field label="Failed Courses">
                <input
                  type="number"
                  min="0"
                  required
                  value={countInputValue(formData.failed_courses)}
                  onChange={(e) =>
                    setFormData({ ...formData, failed_courses: parseCountInput(e.target.value) })
                  }
                  className={inputCls}
                  placeholder="0 if none"
                />
              </Field>
              <Field label="Prerequisite Gaps" hint={PREREQUISITE_GAPS_HELP}>
                <input
                  type="number"
                  min="0"
                  required
                  value={countInputValue(formData.prerequisite_gaps)}
                  onChange={(e) =>
                    setFormData({ ...formData, prerequisite_gaps: parseCountInput(e.target.value) })
                  }
                  className={inputCls}
                  placeholder="0 if none"
                />
              </Field>
              <Field label="Study Hours / Week">
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  required
                  value={numInputValue(formData.study_hours_per_week)}
                  onChange={(e) =>
                    setFormData({ ...formData, study_hours_per_week: parseFloatInput(e.target.value) })
                  }
                  className={inputCls}
                  placeholder="e.g. 12"
                />
              </Field>
              <Field label="Financial Stress (0-10)">
                <input
                  type="number"
                  min="0"
                  max="10"
                  required
                  value={numInputValue(formData.financial_stress_level)}
                  onChange={(e) =>
                    setFormData({ ...formData, financial_stress_level: parseIntInput(e.target.value) })
                  }
                  className={inputCls}
                  placeholder="0–10"
                />
              </Field>
              <Field label="Family Support (0-10)">
                <input
                  type="number"
                  min="0"
                  max="10"
                  required
                  value={numInputValue(formData.family_support_level)}
                  onChange={(e) =>
                    setFormData({ ...formData, family_support_level: parseIntInput(e.target.value) })
                  }
                  className={inputCls}
                  placeholder="0–10"
                />
              </Field>

              <div className="md:col-span-2 flex items-center justify-end gap-3 pt-2">
                {record && (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="px-4 py-2 text-slate-300 hover:bg-slate-700 rounded-lg"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-400 disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : record ? 'Update & Re-evaluate' : 'Submit & Get Prediction'}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            <div className={`rounded-lg border-2 p-6 ${prediction ? riskBg[prediction.risk_level] ?? riskBg.low : 'bg-edu-bg border-slate-700'}`}>
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div>
                  <p className="text-sm uppercase font-semibold tracking-wide">
                    {prediction?.risk_level === 'on_track' ? 'Academic Outlook' : 'Dropout Risk'}
                  </p>
                  <p className="text-4xl font-bold mt-1">
                    {prediction
                      ? prediction.risk_level === 'on_track'
                        ? 'On Track'
                        : `${prediction.risk_score.toFixed(1)}%`
                      : 'N/A'}
                  </p>
                  <p className="mt-2 text-sm">
                    {prediction?.risk_level === 'on_track' ? (
                      <>
                        Status:{' '}
                        <span className="font-semibold">
                          {RISK_LEVEL_LABELS.on_track}
                        </span>
                        <span className="block text-xs mt-1 opacity-90">
                          Outlook score {prediction.risk_score.toFixed(1)}% — not a dropout warning
                        </span>
                      </>
                    ) : (
                      <>
                        Risk level:{' '}
                        <span className="font-semibold uppercase">
                          {RISK_LEVEL_LABELS[prediction?.risk_level ?? 'unknown'] ??
                            prediction?.risk_level ??
                            'unknown'}
                        </span>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setShowGuidance(true)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                  >
                    <ClipboardCheck className="h-4 w-4" />
                    Course Registration Guidance
                  </button>
                  <button
                    onClick={() => setEditing(true)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-sm bg-edu-surface text-slate-300 rounded-lg shadow-sm hover:bg-slate-800/90"
                  >
                    <Pencil className="h-4 w-4" />
                    Update My Data
                  </button>
                  <button
                    onClick={handleDownloadReport}
                    className="inline-flex items-center gap-1 px-3 py-2 text-sm bg-teal-500 text-white rounded-lg hover:bg-teal-400"
                  >
                    <FileDown className="h-4 w-4" />
                    Download Report
                  </button>
                </div>
              </div>
              {prediction?.explanation && (
                <p className="mt-4 text-sm">{prediction.explanation}</p>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Stat icon={TrendingUp} title="GPA" value={record!.gpa.toFixed(2)} />
              <Stat icon={Activity} title="Attendance" value={`${record!.attendance_rate.toFixed(0)}%`} />
              <Stat
                icon={BookOpen}
                title="Assignments"
                value={`${
                  record!.total_assignments > 0
                    ? Math.round((record!.assignments_completed / record!.total_assignments) * 100)
                    : 0
                }%`}
              />
              <Stat icon={Calendar} title="Semester" value={formatSemester(record!.year)} />
            </div>

            <div className="bg-edu-surface rounded-lg shadow-sm border border-slate-700 p-6">
              <div className="flex items-center gap-2 mb-3">
                <GraduationCap className="h-5 w-5 text-teal-400" />
                <h2 className="text-lg font-semibold text-slate-100">My Profile</h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm text-slate-300">
                <div>
                  <p className="text-slate-500 text-xs">Student ID</p>
                  <p className="font-medium">{record!.student_id}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs">Department</p>
                  <p className="font-medium">{record!.department}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs">Failed Courses</p>
                  <p className="font-medium">{record!.failed_courses}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-slate-500 text-xs">Prerequisite Gaps</p>
                  <p className="font-medium">{record!.prerequisite_gaps}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Required courses not yet passed. Used in dropout risk prediction.
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs">Study Hours / Week</p>
                  <p className="font-medium">{record!.study_hours_per_week}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs">Financial Stress</p>
                  <p className="font-medium">{record!.financial_stress_level}/10</p>
                </div>
              </div>
            </div>

            {prediction?.factors && (
              <div className="bg-edu-surface rounded-lg shadow-sm border border-slate-700 p-6">
                <div className="flex items-center gap-2 mb-3">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                  <h2 className="text-lg font-semibold text-slate-100">Risk Factors</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(prediction.factors).map(
                    ([key, active]) =>
                      active && (
                        <span
                          key={key}
                          className="px-3 py-1 bg-red-950/35 text-red-300 text-xs rounded-full border border-red-800/45"
                        >
                          {RISK_FACTOR_LABELS[key] ?? key.replace(/_/g, ' ')}
                        </span>
                      ),
                  )}
                  {Object.values(prediction.factors).every((v) => !v) && (
                    <span className="text-sm text-slate-400">No major risk factors detected.</span>
                  )}
                </div>
              </div>
            )}

            {prediction && prediction.recommendations.length > 0 && (
              <div className="bg-edu-surface rounded-lg shadow-sm border border-slate-700 p-6">
                <div className="flex items-center gap-2 mb-3">
                  <Lightbulb className="h-5 w-5 text-yellow-500" />
                  <h2 className="text-lg font-semibold text-slate-100">Personalized Recommendations</h2>
                </div>
                <ul className="space-y-2 list-disc list-inside text-sm text-slate-300">
                  {prediction.recommendations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {prediction && prediction.guidance.length > 0 && (
              <div className="bg-edu-surface rounded-lg shadow-sm border border-slate-700 p-6">
                <div className="flex items-center gap-2 mb-3">
                  <BookOpen className="h-5 w-5 text-teal-400" />
                  <h2 className="text-lg font-semibold text-slate-100">Academic Guidance</h2>
                </div>
                <div className="space-y-3">
                  {prediction.guidance.map((item) => (
                    <div key={item.title} className="border border-slate-700 rounded p-3">
                      <p className="font-medium text-slate-100 text-sm">{item.title}</p>
                      <p className="text-xs text-slate-300 mt-1">{item.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      <CourseGuidanceModal open={showGuidance} onClose={() => setShowGuidance(false)} />
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-300 mb-1">{label}</label>
      {hint ? <p className="text-xs text-slate-500 mb-1.5">{hint}</p> : null}
      {children}
    </div>
  );
}

function Stat({
  icon: Icon,
  title,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  value: string;
}) {
  return (
    <div className="bg-edu-surface rounded-lg border border-slate-700 p-4 flex items-center justify-between">
      <div>
        <p className="text-xs text-slate-500">{title}</p>
        <p className="text-lg font-semibold text-slate-100">{value}</p>
      </div>
      <Icon className="h-6 w-6 text-teal-400" />
    </div>
  );
}
