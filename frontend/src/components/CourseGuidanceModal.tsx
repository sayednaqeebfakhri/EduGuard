import { useEffect, useMemo, useState, FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Plus,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchCourses, requestCourseGuidance } from '../lib/api';
import { Course, CourseGuidanceResponse } from '../types/database';

interface CourseGuidanceModalProps {
  open: boolean;
  onClose: () => void;
}

export function CourseGuidanceModal({ open, onClose }: CourseGuidanceModalProps) {
  const { token } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [registeringSemester, setRegisteringSemester] = useState<number>(1);
  const [lastSemPassed, setLastSemPassed] = useState<Set<string>>(new Set());
  const [lastSemFailed, setLastSemFailed] = useState<Set<string>>(new Set());
  const [earlierPassed, setEarlierPassed] = useState<Set<string>>(new Set());
  const [earlierSearch, setEarlierSearch] = useState('');
  const [creditLimit, setCreditLimit] = useState<number | null>(18);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CourseGuidanceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const previousSemester = registeringSemester > 1 ? registeringSemester - 1 : null;

  const lastSemesterCourses = useMemo(
    () =>
      previousSemester !== null
        ? courses.filter((c) => c.offered_in_semester === previousSemester)
        : [],
    [courses, previousSemester],
  );

  const eligibleEarlierCourses = useMemo(() => {
    const lastCodes = new Set(lastSemesterCourses.map((c) => c.code));
    return courses.filter((c) => {
      if (lastCodes.has(c.code)) return false;
      if (registeringSemester === 1) return true;
      if (previousSemester === null) return true;
      const os = c.offered_in_semester;
      return os === null || os < previousSemester;
    });
  }, [courses, lastSemesterCourses, registeringSemester, previousSemester]);

  const earlierFiltered = useMemo(() => {
    const s = earlierSearch.trim().toLowerCase();
    if (!s) return eligibleEarlierCourses.slice(0, 40);
    return eligibleEarlierCourses
      .filter((c) => c.code.toLowerCase().includes(s) || c.title.toLowerCase().includes(s))
      .slice(0, 50);
  }, [earlierSearch, eligibleEarlierCourses]);

  useEffect(() => {
    if (!open || !token) return;
    setLoading(true);
    fetchCourses(token)
      .then(setCourses)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load courses'))
      .finally(() => setLoading(false));
  }, [open, token]);

  useEffect(() => {
    if (!open) {
      setResult(null);
      setError(null);
      return;
    }
    setRegisteringSemester(1);
    setLastSemPassed(new Set());
    setLastSemFailed(new Set());
    setEarlierPassed(new Set());
    setEarlierSearch('');
    setCreditLimit(18);
  }, [open]);

  useEffect(() => {
    const codes = new Set(lastSemesterCourses.map((c) => c.code));
    setLastSemPassed((prev) => new Set([...prev].filter((x) => codes.has(x))));
    setLastSemFailed((prev) => new Set([...prev].filter((x) => codes.has(x))));
  }, [lastSemesterCourses]);

  const toggleLastSemPassed = (code: string) => {
    setLastSemPassed((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
    setLastSemFailed((f) => {
      const nf = new Set(f);
      nf.delete(code);
      return nf;
    });
  };

  const toggleLastSemFailed = (code: string) => {
    setLastSemFailed((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
    setLastSemPassed((p) => {
      const np = new Set(p);
      np.delete(code);
      return np;
    });
  };

  const addEarlierPassed = (code: string) => {
    setEarlierPassed((prev) => new Set(prev).add(code));
    setLastSemFailed((f) => {
      const nf = new Set(f);
      nf.delete(code);
      return nf;
    });
  };

  const removeEarlierPassed = (code: string) => {
    setEarlierPassed((prev) => {
      const next = new Set(prev);
      next.delete(code);
      return next;
    });
  };

  const mergedPassed = useMemo(() => {
    return new Set([...earlierPassed, ...lastSemPassed]);
  }, [earlierPassed, lastSemPassed]);

  const lastSemWithoutMark = lastSemesterCourses.filter(
    (c) => !lastSemPassed.has(c.code) && !lastSemFailed.has(c.code),
  );

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (creditLimit === null || creditLimit < 3 || creditLimit > 24) {
      setError('Enter a credit-hour limit between 3 and 24 (e.g. 9, 15, or 18).');
      return;
    }
    setError(null);
    setSubmitting(true);
    setResult(null);
    try {
      const response = await requestCourseGuidance(token, {
        passed_courses: Array.from(mergedPassed),
        failed_courses: Array.from(lastSemFailed),
        target_semester: registeringSemester,
        previous_semester: previousSemester,
        credit_limit: creditLimit,
      });
      setResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate guidance');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-edu-surface w-full max-w-5xl rounded-xl shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b flex items-center justify-between sticky top-0 bg-edu-surface z-10">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-teal-400" />
            <h2 className="text-lg font-semibold text-slate-100">Course Registration Guidance</h2>
          </div>
          <button type="button" onClick={onClose} className="text-slate-500 hover:text-slate-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-6">
          <div className="rounded-lg bg-teal-950/25 border border-teal-900/35 p-4 text-sm text-slate-200">
            <p className="font-medium text-teal-100">How this planner works</p>
            <ol className="list-decimal list-inside mt-2 space-y-1 text-teal-100/85">
              <li>
                Choose the <strong>semester you are registering for now</strong> — we only propose courses
                the catalog assigns to that offering.
              </li>
              <li>
                If you finished a prior semester already,{' '}
                <strong>tell us which courses you passed or failed in the semester immediately before</strong>.
              </li>
              <li>
                Add any <strong>earlier semesters</strong> you already passed — prerequisites from before last
                semester must be marked here so the system can unblock next courses.
              </li>
              <li>
                We check prerequisites against your dropout-risk profile (from your EduGuard prediction),
                cap your load at your credit-hour limit (default 18), and spell out{' '}
                <strong>can register vs cannot register</strong> with reasons.
              </li>
            </ol>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="text-sm md:col-span-1">
              <span className="block text-slate-300 font-medium mb-1">
                Semester I am registering for <span className="text-red-500">*</span>
              </span>
              <select
                required
                value={registeringSemester}
                onChange={(e) => setRegisteringSemester(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-500 mt-1 block">
                Recommendations filter to courses tagged <em>Offered In = Semester {registeringSemester}</em>.
              </span>
            </label>
            <label className="text-sm">
              <span className="block text-slate-300 font-medium mb-1">Credit-hour limit (this term)</span>
              <input
                type="number"
                min={3}
                max={24}
                required
                value={creditLimit === null ? '' : creditLimit}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === '') {
                    setCreditLimit(null);
                    return;
                  }
                  const n = parseInt(v, 10);
                  if (!Number.isNaN(n)) setCreditLimit(n);
                }}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500"
                placeholder="e.g. 18"
              />
              <span className="text-xs text-slate-500 mt-1 block">Typical load is 15–18; enter 9 for a lighter term.</span>
            </label>
          </div>

          {previousSemester !== null && (
            <div className="border border-slate-700 rounded-lg overflow-hidden">
              <div className="bg-edu-bg px-4 py-2 text-sm font-semibold text-slate-200 border-b">
                Step 1 — Semester {previousSemester} (just finished): mark each course you took
              </div>
              <p className="px-4 py-2 text-xs text-slate-400 bg-edu-surface border-b">
                These rows come from the catalog&apos;s <strong>Semester {previousSemester}</strong> offerings.
                Use <span className="text-emerald-700 font-medium">Passed</span> or{' '}
                <span className="text-red-300 font-medium">Failed</span>. If you did not take a listed course,
                leave it unmarked (it will not count as pass or fail).
              </p>
              {lastSemWithoutMark.length > 0 && (
                <div className="px-4 py-2 text-xs text-amber-800 bg-amber-50 border-b flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  <span>
                    {lastSemWithoutMark.length} course(s) from Semester {previousSemester} have no Pass/Fail yet.
                    Unmarked courses are treated as &quot;not taken&quot; — add them to &quot;earlier passed&quot;
                    below if you actually passed them in an earlier term.
                  </span>
                </div>
              )}
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-800">
                {loading && (
                  <div className="px-4 py-6 text-sm text-slate-500 text-center">Loading catalog…</div>
                )}
                {!loading && lastSemesterCourses.length === 0 && (
                  <div className="px-4 py-6 text-sm text-slate-400 text-center">
                    No courses in the catalog are tagged for Semester {previousSemester}. Use the section
                    below to record anything you already passed from earlier terms.
                  </div>
                )}
                {!loading &&
                  lastSemesterCourses.map((c) => {
                    const isPassed = lastSemPassed.has(c.code);
                    const isFailed = lastSemFailed.has(c.code);
                    return (
                      <div key={c.id} className="flex items-center justify-between px-4 py-2 hover:bg-slate-800/90">
                        <div className="min-w-0 mr-3">
                          <p className="text-sm font-medium text-slate-100 truncate">
                            <span className="font-mono text-teal-300 mr-2">{c.code}</span>
                            {c.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {c.credit_hours} cr
                            {c.difficulty != null && ` · Difficulty ${c.difficulty}/5`}
                          </p>
                        </div>
                        <div className="flex gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleLastSemPassed(c.code)}
                            className={`px-2 py-1 text-xs rounded font-medium border ${
                              isPassed
                                ? 'bg-emerald-500 text-white border-emerald-500'
                                : 'bg-edu-surface text-emerald-700 border-emerald-300 hover:bg-emerald-50'
                            }`}
                          >
                            Passed
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleLastSemFailed(c.code)}
                            className={`px-2 py-1 text-xs rounded font-medium border ${
                              isFailed
                                ? 'bg-red-950/350 text-white border-red-500'
                                : 'bg-edu-surface text-red-300 border-red-300 hover:bg-red-950/35'
                            }`}
                          >
                            Failed
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {registeringSemester === 1 && (
            <div className="rounded-lg border border-slate-700 bg-edu-bg p-4 text-sm text-slate-300">
              You are registering for <strong>Semester 1</strong>. There is no previous semester in sequence —
              use the following search to add any transfer credits or prior passes you already hold.
            </div>
          )}

          <div className="border border-slate-700 rounded-lg overflow-hidden">
            <div className="bg-edu-bg px-4 py-2 text-sm font-semibold text-slate-200 border-b">
              Step 2 — Courses passed in <em>earlier</em> semesters (prerequisites)
            </div>
            <p className="px-4 py-2 text-xs text-slate-400 border-b">
              Search and add every course you have <strong>already passed</strong> from before Semester{' '}
              {previousSemester ?? '—'} (or any prior credit if you are in Semester 1). This is what unlocks
              prerequisite chains for Semester {registeringSemester}.
            </p>
            <div className="p-4 space-y-3">
              <input
                type="text"
                value={earlierSearch}
                onChange={(e) => setEarlierSearch(e.target.value)}
                placeholder="Search by code or title…"
                className="w-full px-3 py-2 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 text-sm"
              />
              {earlierPassed.size > 0 && (
                <div className="flex flex-wrap gap-2">
                  {[...earlierPassed].sort().map((code) => (
                    <span
                      key={code}
                      className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-mono"
                    >
                      {code}
                      <button
                        type="button"
                        onClick={() => removeEarlierPassed(code)}
                        className="p-0.5 rounded-full hover:bg-emerald-200"
                        aria-label={`Remove ${code}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="max-h-40 overflow-y-auto border border-slate-800 rounded-md divide-y divide-slate-800">
                {earlierFiltered.map((c) => {
                  const already = earlierPassed.has(c.code);
                  return (
                    <div
                      key={c.id}
                      className="flex items-center justify-between px-3 py-1.5 text-sm hover:bg-slate-800/90"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-teal-300 mr-2">{c.code}</span>
                        <span className="text-slate-200">{c.title}</span>
                        <span className="text-xs text-slate-500 ml-2">
                          {c.offered_in_semester != null ? `Sem ${c.offered_in_semester}` : 'Elective / TBD'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={already || mergedPassed.has(c.code)}
                        onClick={() => addEarlierPassed(c.code)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded border border-emerald-300 text-emerald-800 hover:bg-emerald-50 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Plus className="h-3 w-3" />
                        Add pass
                      </button>
                    </div>
                  );
                })}
                {!loading && earlierFiltered.length === 0 && (
                  <div className="px-3 py-4 text-xs text-slate-500 text-center">No courses match your search.</div>
                )}
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-950/35 border border-red-800/45 rounded text-sm text-red-300">{error}</div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting || loading}
              className="px-5 py-2 text-sm bg-teal-500 hover:bg-teal-400 text-white font-semibold rounded-lg disabled:opacity-60"
            >
              {submitting ? 'Analyzing…' : `Show guidance for Semester ${registeringSemester}`}
            </button>
          </div>

          {result && (
            <GuidanceResultPanel
              result={result}
              registeringSemester={registeringSemester}
              catalog={courses}
              mergedPassedCodes={mergedPassed}
            />
          )}
        </form>
      </div>
    </div>
  );
}

function GuidanceResultPanel({
  result,
  registeringSemester,
  catalog,
  mergedPassedCodes,
}: {
  result: CourseGuidanceResponse;
  registeringSemester: number;
  catalog: Course[];
  mergedPassedCodes: Set<string>;
}) {
  const recCodes = new Set(result.recommended.map((r) => r.code));
  const defCodes = new Set(result.deferred.map((d) => d.code));
  const blockedByCode = new Map(result.blocked.map((b) => [b.code, b]));

  const offeringsThisSem = useMemo(
    () => catalog.filter((c) => c.offered_in_semester === registeringSemester),
    [catalog, registeringSemester],
  );

  const completedHere = offeringsThisSem.filter((c) => mergedPassedCodes.has(c.code));
  const toRegisterPool = offeringsThisSem.filter((c) => !mergedPassedCodes.has(c.code));

  return (
    <div className="space-y-5 pt-6 border-t border-slate-700">
      <div
        className={`p-4 rounded-lg border ${
          result.weak_student
            ? 'bg-amber-950/35 border-amber-700/50 text-amber-100'
            : 'bg-emerald-950/35 border-emerald-800/50 text-emerald-100'
        }`}
      >
        <p className="font-semibold text-slate-50">{result.summary}</p>
        <p className="text-sm mt-1 text-slate-300">
          Planning <span className="font-medium text-slate-100">Semester {registeringSemester}</span>{' '}
          registration using your pass/fail data and prerequisites.
        </p>
      </div>

      {result.notes.length > 0 && (
        <ul className="text-sm text-slate-200 space-y-2 list-disc list-inside bg-edu-bg border border-slate-700 rounded-lg p-4 leading-relaxed">
          {result.notes.map((n, idx) => (
            <li key={idx} className="text-slate-300">
              {n}
            </li>
          ))}
        </ul>
      )}

      <SemesterCoursesTable
        title={`All catalog courses offered in Semester ${registeringSemester}`}
        subtitle="Status for registration this term (you may still coordinate electives / instructor approval outside this list)."
        rows={toRegisterPool.map((c) => {
          const blocked = blockedByCode.get(c.code);
          if (blocked) {
            return {
              code: c.code,
              title: c.title,
              credits: c.credit_hours,
              status: 'cannot' as const,
              detail: blocked.reason,
            };
          }
          if (recCodes.has(c.code)) {
            return {
              code: c.code,
              title: c.title,
              credits: c.credit_hours,
              status: 'recommended' as const,
              detail: 'Passes prerequisite checks and fits within the suggested workload ordering.',
            };
          }
          if (defCodes.has(c.code)) {
            return {
              code: c.code,
              title: c.title,
              credits: c.credit_hours,
              status: 'deferred' as const,
              detail:
                'You can register if prerequisites allow, but it did not fit under your credit-hour cap alongside higher-priority picks — consider swapping or requesting an overload.',
            };
          }
          return {
            code: c.code,
            title: c.title,
            credits: c.credit_hours,
            status: 'other' as const,
            detail: 'Review manually with your advisor (e.g. catalog gap or permission-only course).',
          };
        })}
      />

      {completedHere.length > 0 && (
        <div className="rounded-lg border border-slate-700 bg-edu-surface overflow-hidden">
          <div className="px-4 py-2 bg-edu-bg text-sm font-semibold text-slate-200 border-b border-slate-700">
            Already marked as passed (same semester offerings — usually skip unless retaking)
          </div>
          <ul className="divide-y divide-slate-800 text-sm">
            {completedHere.map((c) => (
              <li key={c.code} className="px-4 py-2 text-slate-300">
                <span className="font-mono text-teal-300 mr-2">{c.code}</span>
                {c.title}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-edu-surface border border-emerald-800/50 rounded-lg">
        <div className="px-4 py-2 border-b border-emerald-800/40 bg-emerald-950/30 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-emerald-200">
            Suggested picks ({result.total_recommended_credits}/{result.credit_limit} credit hours)
          </h3>
        </div>
        {result.recommended.length === 0 ? (
          <div className="px-4 py-4 text-sm text-slate-500">
            No automated picks under your cap — review blocking reasons above or adjust earlier passes /
            prerequisites.
          </div>
        ) : (
          <ul className="divide-y divide-slate-800">
            {result.recommended.map((c) => (
              <li key={c.code} className="px-4 py-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-100">
                      <span className="font-mono text-teal-300 mr-2">{c.code}</span>
                      {c.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {c.credit_hours} cr · Sem {c.offered_in_semester ?? '—'}
                      {c.difficulty != null && ` · Difficulty ${c.difficulty}/5`}
                    </p>
                  </div>
                </div>
                {c.warning && (
                  <p className="mt-1 text-xs text-amber-300 flex items-start gap-1">
                    <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                    <span>{c.warning}</span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {result.deferred.length > 0 && (
        <div className="bg-edu-surface border border-slate-700 rounded-lg">
          <div className="px-4 py-2 border-b border-slate-700 bg-edu-bg flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-200">Eligible but left out of auto picks (credit cap)</h3>
          </div>
          <ul className="divide-y divide-slate-800">
            {result.deferred.map((c) => (
              <li key={c.code} className="px-4 py-2 text-sm text-slate-300">
                <span className="font-mono text-teal-300 mr-2">{c.code}</span>
                {c.title}
                <span className="text-xs text-slate-500 ml-2">
                  ({c.credit_hours} cr · Sem {c.offered_in_semester ?? '—'})
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.blocked.length > 0 && (
        <div className="bg-edu-surface border border-red-800/45 rounded-lg">
          <div className="px-4 py-2 border-b border-red-800/40 bg-red-950/35 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-red-400" />
            <h3 className="text-sm font-semibold text-red-200">
              Cannot register for these Semester {registeringSemester} courses ({result.blocked.length})
            </h3>
          </div>
          <ul className="divide-y divide-slate-800">
            {result.blocked.map((b) => (
              <li key={b.code} className="px-4 py-2">
                <p className="text-sm font-medium text-slate-100">
                  <span className="font-mono text-teal-300 mr-2">{b.code}</span>
                  {b.title}
                </p>
                <p className="text-xs text-red-300 mt-0.5">{b.reason}</p>
                {b.failed_prerequisites.length > 0 && (
                  <p className="text-[11px] text-red-300 mt-1">
                    Failed prerequisite(s): {b.failed_prerequisites.join(', ')} — clear these first.
                  </p>
                )}
                {b.missing_prerequisites.length > 0 && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Missing from your pass list: {b.missing_prerequisites.join(', ')}.
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function SemesterCoursesTable({
  title,
  subtitle,
  rows,
}: {
  title: string;
  subtitle: string;
  rows: Array<{
    code: string;
    title: string;
    credits: number;
    status: 'recommended' | 'deferred' | 'cannot' | 'other';
    detail: string;
  }>;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-slate-700 p-6 text-center text-sm text-slate-400">
        The catalog does not list any offerings for this semester — check with administration or widen your
        prior-pass selections.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-700 overflow-hidden bg-edu-surface">
      <div className="px-4 py-2 bg-edu-bg border-b border-slate-700">
        <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
        <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase text-slate-500 bg-edu-bg border-b border-slate-700">
              <th className="px-4 py-2">Course</th>
              <th className="px-4 py-2 w-28">Credits</th>
              <th className="px-4 py-2 w-44">Decision</th>
              <th className="px-4 py-2">Suggestion</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {rows.map((r) => (
              <tr key={r.code} className="hover:bg-slate-800/40">
                <td className="px-4 py-2">
                  <span className="font-mono text-teal-300">{r.code}</span>
                  <span className="text-slate-200 ml-2">{r.title}</span>
                </td>
                <td className="px-4 py-2 text-slate-300">{r.credits}</td>
                <td className="px-4 py-2">
                  {r.status === 'recommended' && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950/50 text-emerald-300 border border-emerald-800/50 font-medium">
                      Can pick
                    </span>
                  )}
                  {r.status === 'deferred' && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-950/50 text-amber-200 border border-amber-700/50 font-medium">
                      Optional / cap
                    </span>
                  )}
                  {r.status === 'cannot' && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-red-950/50 text-red-300 border border-red-800/50 font-medium">
                      Cannot pick
                    </span>
                  )}
                  {r.status === 'other' && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-600 font-medium">
                      Review
                    </span>
                  )}
                </td>
                <td className="px-4 py-2 text-xs text-slate-400 leading-snug">{r.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
