import { useEffect, useState, FormEvent } from 'react';
import { Calculator, Plus, Trash2, BookOpen, TrendingUp } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchLatestGpaPrediction, submitGpaPrediction } from '../lib/api';
import { GpaPredictionRecord } from '../types/database';
import { formatSemester, SEMESTER_OPTIONS } from '../lib/studentFormHelpers';

const inputCls =
  'w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm';

const MIDTERM_MAX = 25;
const FINAL_EXAM_MAX = 50;

type ScoredMarkForm = { score: number; maxScore: number };

type SubjectForm = {
  subject_name: string;
  credit_hours: number;
  quizzes: ScoredMarkForm[];
  assignments: ScoredMarkForm[];
  midterm_mark: number;
  estimated_final_mark: number;
};

function emptySubject(): SubjectForm {
  return {
    subject_name: '',
    credit_hours: 3,
    quizzes: [
      { score: 0, maxScore: 10 },
      { score: 0, maxScore: 10 },
    ],
    assignments: [{ score: 0, maxScore: 10 }],
    midterm_mark: 0,
    estimated_final_mark: 0,
  };
}

function MarkRow({
  label,
  score,
  maxScore,
  onScore,
  onMax,
  onRemove,
  canRemove,
}: {
  label: string;
  score: number;
  maxScore: number;
  onScore: (v: number) => void;
  onMax: (v: number) => void;
  onRemove?: () => void;
  canRemove?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2 p-2 rounded-lg bg-edu-bg/60 border border-slate-800">
      <div className="flex-1 min-w-[72px]">
        <label className="block text-[10px] text-slate-500 mb-0.5">{label}</label>
        <input
          type="number"
          min={0}
          step={0.5}
          max={maxScore}
          value={score}
          onChange={(e) => onScore(parseFloat(e.target.value) || 0)}
          className={inputCls}
          placeholder="Score"
        />
      </div>
      <div className="w-20">
        <label className="block text-[10px] text-slate-500 mb-0.5">Out of</label>
        <input
          type="number"
          min={1}
          step={1}
          value={maxScore}
          onChange={(e) => onMax(parseFloat(e.target.value) || 10)}
          className={inputCls}
        />
      </div>
      {canRemove && onRemove && (
        <button type="button" onClick={onRemove} className="pb-2 px-1 text-slate-500 hover:text-red-400 text-lg">
          ×
        </button>
      )}
    </div>
  );
}

export function GpaPredictionPage() {
  const { token } = useAuth();
  const [semester, setSemester] = useState(1);
  const [subjects, setSubjects] = useState<SubjectForm[]>([emptySubject()]);
  const [result, setResult] = useState<GpaPredictionRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    loadLatest();
  }, [token, semester]);

  const loadLatest = async () => {
    if (!token) return;
    try {
      const latest = await fetchLatestGpaPrediction(token, semester);
      setResult(latest);
    } catch {
      setResult(null);
    }
  };

  const updateSubject = (index: number, patch: Partial<SubjectForm>) => {
    setSubjects((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const addSubject = () => setSubjects((prev) => [...prev, emptySubject()]);

  const removeSubject = (index: number) => {
    if (subjects.length <= 1) return;
    setSubjects((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setLoading(true);
    try {
      for (const s of subjects) {
        if (!s.subject_name.trim()) throw new Error('Every subject needs a name.');
        for (const q of s.quizzes) {
          if (q.score > q.maxScore) throw new Error(`Quiz score cannot exceed max in ${s.subject_name}.`);
        }
        for (const a of s.assignments) {
          if (a.score > a.maxScore) throw new Error(`Assignment score cannot exceed max in ${s.subject_name}.`);
        }
        if (s.midterm_mark > MIDTERM_MAX) throw new Error(`Midterm cannot exceed ${MIDTERM_MAX} marks.`);
        if (s.estimated_final_mark > FINAL_EXAM_MAX) {
          throw new Error(`Estimated final exam cannot exceed ${FINAL_EXAM_MAX} marks.`);
        }
      }
      const record = await submitGpaPrediction(token, {
        semester,
        subjects: subjects.map((s) => ({
          subject_name: s.subject_name.trim(),
          credit_hours: s.credit_hours,
          quizzes: s.quizzes.map((q) => ({ score: q.score, max_score: q.maxScore })),
          assignments: s.assignments.map((a) => ({ score: a.score, max_score: a.maxScore })),
          midterm_mark: s.midterm_mark,
          estimated_final_mark: s.estimated_final_mark,
        })),
      });
      setResult(record);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prediction failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-start gap-3">
        <div className="p-3 rounded-xl bg-teal-950/30 border border-teal-800/40">
          <Calculator className="h-7 w-7 text-teal-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Semester GPA Predictor</h1>
          <p className="text-slate-400 mt-1 text-sm max-w-2xl">
            Enter marks as <strong className="text-slate-300">score / out of</strong> for each quiz and assignment
            (e.g. 8/10). Midterm is out of <strong className="text-slate-300">25</strong>. Add your{' '}
            <strong className="text-slate-300">estimated final exam</strong> out of{' '}
            <strong className="text-slate-300">50</strong>. EduGuard normalizes everything and applies:{' '}
            <strong className="text-slate-300">50% final</strong>,{' '}
            <strong className="text-slate-300">25% midterm</strong>,{' '}
            <strong className="text-slate-300">25% quizzes &amp; assignments</strong>.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-lg border border-slate-700 bg-edu-surface p-3 text-slate-400">
          <span className="text-teal-400 font-semibold">25%</span> Quizzes &amp; assignments — each item converted to
          % then averaged together
        </div>
        <div className="rounded-lg border border-slate-700 bg-edu-surface p-3 text-slate-400">
          <span className="text-teal-400 font-semibold">25%</span> Midterm — your score out of 25
        </div>
        <div className="rounded-lg border border-slate-700 bg-edu-surface p-3 text-slate-400">
          <span className="text-teal-400 font-semibold">50%</span> Final exam — your estimated score out of 50
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-edu-surface border border-slate-700 rounded-xl p-5">
          <label className="block text-sm font-medium text-slate-300 mb-2">Semester</label>
          <select
            value={semester}
            onChange={(e) => setSemester(parseInt(e.target.value))}
            className={`${inputCls} max-w-xs`}
          >
            {SEMESTER_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {formatSemester(s)}
              </option>
            ))}
          </select>
        </div>

        {subjects.map((subject, si) => (
          <div key={si} className="bg-edu-surface border border-slate-700 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-slate-200 font-semibold">
                <BookOpen className="h-4 w-4 text-teal-400" />
                Subject {si + 1}
              </div>
              {subjects.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeSubject(si)}
                  className="text-red-400 hover:text-red-300 text-xs inline-flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Subject name</label>
                <input
                  required
                  value={subject.subject_name}
                  onChange={(e) => updateSubject(si, { subject_name: e.target.value })}
                  className={inputCls}
                  placeholder="e.g. Data Structures"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Credit hours</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={subject.credit_hours}
                  onChange={(e) => updateSubject(si, { credit_hours: parseInt(e.target.value) || 3 })}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-slate-400">Quizzes (score / out of)</label>
                <button
                  type="button"
                  onClick={() =>
                    subject.quizzes.length < 8 &&
                    updateSubject(si, { quizzes: [...subject.quizzes, { score: 0, maxScore: 10 }] })
                  }
                  className="text-xs text-teal-400 hover:text-teal-300 inline-flex items-center gap-1"
                >
                  <Plus className="h-3 w-3" /> Add quiz
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {subject.quizzes.map((q, qi) => (
                  <MarkRow
                    key={qi}
                    label={`Quiz ${qi + 1}`}
                    score={q.score}
                    maxScore={q.maxScore}
                    onScore={(v) => {
                      const next = [...subject.quizzes];
                      next[qi] = { ...next[qi], score: v };
                      updateSubject(si, { quizzes: next });
                    }}
                    onMax={(v) => {
                      const next = [...subject.quizzes];
                      next[qi] = { ...next[qi], maxScore: v };
                      updateSubject(si, { quizzes: next });
                    }}
                    canRemove={subject.quizzes.length > 1}
                    onRemove={() =>
                      updateSubject(si, { quizzes: subject.quizzes.filter((_, i) => i !== qi) })
                    }
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-slate-400">Assignments (score / out of)</label>
                <button
                  type="button"
                  onClick={() =>
                    subject.assignments.length < 12 &&
                    updateSubject(si, { assignments: [...subject.assignments, { score: 0, maxScore: 10 }] })
                  }
                  className="text-xs text-teal-400 hover:text-teal-300 inline-flex items-center gap-1"
                >
                  <Plus className="h-3 w-3" /> Add assignment
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {subject.assignments.map((a, ai) => (
                  <MarkRow
                    key={ai}
                    label={`Assignment ${ai + 1}`}
                    score={a.score}
                    maxScore={a.maxScore}
                    onScore={(v) => {
                      const next = [...subject.assignments];
                      next[ai] = { ...next[ai], score: v };
                      updateSubject(si, { assignments: next });
                    }}
                    onMax={(v) => {
                      const next = [...subject.assignments];
                      next[ai] = { ...next[ai], maxScore: v };
                      updateSubject(si, { assignments: next });
                    }}
                    canRemove={subject.assignments.length > 1}
                    onRemove={() =>
                      updateSubject(si, { assignments: subject.assignments.filter((_, i) => i !== ai) })
                    }
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Midterm marks (out of {MIDTERM_MAX})</label>
                <input
                  type="number"
                  min={0}
                  max={MIDTERM_MAX}
                  step={0.5}
                  required
                  value={subject.midterm_mark}
                  onChange={(e) => updateSubject(si, { midterm_mark: parseFloat(e.target.value) || 0 })}
                  className={inputCls}
                  placeholder={`0 – ${MIDTERM_MAX}`}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Estimated final exam (out of {FINAL_EXAM_MAX})
                </label>
                <input
                  type="number"
                  min={0}
                  max={FINAL_EXAM_MAX}
                  step={0.5}
                  required
                  value={subject.estimated_final_mark}
                  onChange={(e) =>
                    updateSubject(si, { estimated_final_mark: parseFloat(e.target.value) || 0 })
                  }
                  className={inputCls}
                  placeholder={`0 – ${FINAL_EXAM_MAX}`}
                />
                <p className="text-[10px] text-slate-500 mt-1">Your best guess based on preparation and ability</p>
              </div>
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={addSubject}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-teal-300 border border-teal-800/50 rounded-lg hover:bg-teal-950/25"
        >
          <Plus className="h-4 w-4" />
          Add another subject
        </button>

        {error && (
          <div className="p-3 bg-red-950/35 border border-red-800/45 rounded-lg text-sm text-red-200">{error}</div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold rounded-lg disabled:opacity-50"
        >
          <Calculator className="h-4 w-4" />
          {loading ? 'Calculating…' : 'Predict semester GPA'}
        </button>
      </form>

      {result && (
        <div className="bg-edu-surface border border-slate-700 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wide">Predicted semester GPA</p>
              <p className="text-4xl font-bold text-teal-400 flex items-center gap-2">
                <TrendingUp className="h-8 w-8" />
                {result.predicted_gpa.toFixed(2)}
              </p>
              <p className="text-sm text-slate-400 mt-1">{formatSemester(result.semester)}</p>
            </div>
            <p className="text-xs text-slate-500 max-w-sm">
              Weighting: 25% quizzes &amp; assignments + 25% midterm (/25) + 50% estimated final (/50)
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 uppercase border-b border-slate-700">
                  <th className="py-2 pr-4">Subject</th>
                  <th className="py-2 pr-4">Q+A avg %</th>
                  <th className="py-2 pr-4">Midterm</th>
                  <th className="py-2 pr-4">Mid %</th>
                  <th className="py-2 pr-4">Est. final</th>
                  <th className="py-2 pr-4">Final %</th>
                  <th className="py-2 pr-4">Course %</th>
                  <th className="py-2 pr-4">Grade</th>
                  <th className="py-2">GPA pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {result.subjects.map((row) => (
                  <tr key={row.subject_name} className="text-slate-300">
                    <td className="py-2.5 pr-4 font-medium text-slate-100">{row.subject_name}</td>
                    <td className="py-2.5 pr-4">{row.quiz_assignment_average.toFixed(1)}%</td>
                    <td className="py-2.5 pr-4">
                      {row.midterm_mark.toFixed(1)}/{row.midterm_max}
                    </td>
                    <td className="py-2.5 pr-4">{row.midterm_percentage.toFixed(1)}%</td>
                    <td className="py-2.5 pr-4">
                      {row.estimated_final_mark.toFixed(1)}/{row.final_exam_max}
                    </td>
                    <td className="py-2.5 pr-4">{row.final_exam_percentage.toFixed(1)}%</td>
                    <td className="py-2.5 pr-4">{row.projected_percentage.toFixed(1)}%</td>
                    <td className="py-2.5 pr-4">{row.letter_grade}</td>
                    <td className="py-2.5">{row.grade_points.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
