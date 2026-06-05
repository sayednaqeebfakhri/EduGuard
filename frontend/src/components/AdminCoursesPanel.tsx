import { useEffect, useMemo, useState, FormEvent } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  CoursePayload,
  createCourse,
  deleteCourse,
  fetchCourses,
  importCoursesFromExcel,
  updateCourse,
} from '../lib/api';
import { Course } from '../types/database';

const COURSES_PER_PAGE = 10;

const emptyForm: CoursePayload = {
  code: '',
  title: '',
  credit_hours: 3,
  credit_hours_text: '',
  prerequisite_text: '',
  prerequisite_codes: [],
  offered_in_semester: null,
  difficulty: null,
  instructor_permission: false,
};

function parsePrereqCodes(text: string): string[] {
  const matches = text.toUpperCase().match(/\b[A-Z]{1,3}-\d{3}\b/g) || [];
  return Array.from(new Set(matches));
}

export function AdminCoursesPanel() {
  const { token } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [semesterFilter, setSemesterFilter] = useState<'all' | number>('all');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [form, setForm] = useState<CoursePayload>(emptyForm);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [search, semesterFilter]);

  const load = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await fetchCourses(token);
      setCourses(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [token]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (c: Course) => {
    setEditing(c);
    setForm({
      code: c.code,
      title: c.title,
      credit_hours: c.credit_hours,
      credit_hours_text: c.credit_hours_text ?? '',
      prerequisite_text: c.prerequisite_text ?? '',
      prerequisite_codes: c.prerequisite_codes,
      offered_in_semester: c.offered_in_semester,
      difficulty: c.difficulty,
      instructor_permission: c.instructor_permission,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setMessage(null);
    setSubmitting(true);
    try {
      const codes = form.prerequisite_codes && form.prerequisite_codes.length > 0
        ? form.prerequisite_codes
        : parsePrereqCodes(form.prerequisite_text || '');
      const payload: CoursePayload = {
        ...form,
        prerequisite_codes: codes,
        prerequisite_text: form.prerequisite_text || null,
        credit_hours_text: form.credit_hours_text || null,
      };
      if (editing) {
        await updateCourse(token, editing.id, payload);
      } else {
        await createCourse(token, payload);
      }
      setShowForm(false);
      setEditing(null);
      await load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to save course');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (c: Course) => {
    if (!token) return;
    if (!window.confirm(`Delete course ${c.code} — ${c.title}?`)) return;
    try {
      await deleteCourse(token, c.id);
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete course');
    }
  };

  const handleImport = async (overwrite: boolean) => {
    if (!token) return;
    setImporting(true);
    setMessage(null);
    try {
      const stats = await importCoursesFromExcel(token, overwrite);
      setMessage(
        `Import done — inserted ${stats.inserted}, updated ${stats.updated}, skipped ${stats.skipped}.`,
      );
      await load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const filtered = useMemo(() => {
    return courses.filter((c) => {
      const matchesSearch =
        !search ||
        c.code.toLowerCase().includes(search.toLowerCase()) ||
        c.title.toLowerCase().includes(search.toLowerCase());
      const matchesSem = semesterFilter === 'all' || c.offered_in_semester === semesterFilter;
      return matchesSearch && matchesSem;
    });
  }, [courses, search, semesterFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / COURSES_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (currentPage - 1) * COURSES_PER_PAGE,
    currentPage * COURSES_PER_PAGE,
  );

  return (
    <div className="p-6 lg:p-8 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-teal-400" />
            Course Catalog
          </h1>
          <p className="text-slate-400 text-sm">Manage the BSIT course list, prerequisites, and difficulty ratings.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleImport(false)}
            disabled={importing}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-edu-surface border border-slate-700 rounded-lg hover:bg-slate-800/90 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {importing ? 'Importing...' : 'Import from Excel'}
          </button>
          <button
            onClick={() => handleImport(true)}
            disabled={importing}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-edu-surface border border-slate-700 rounded-lg hover:bg-slate-800/90 disabled:opacity-50"
            title="Re-import and overwrite existing rows"
          >
            <RefreshCw className="h-4 w-4" />
            Re-sync
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-teal-500 hover:bg-teal-400 text-white font-semibold rounded-lg shadow-sm"
          >
            <Plus className="h-4 w-4" />
            New Course
          </button>
        </div>
      </div>

      {message && (
        <div className="p-3 bg-slate-800 border border-slate-700 rounded text-sm text-slate-300">{message}</div>
      )}

      <div className="bg-edu-surface rounded-lg shadow-sm border border-slate-700 p-4">
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by code or title..."
              className="w-full pl-9 pr-3 py-2 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
          <select
            value={semesterFilter === 'all' ? 'all' : String(semesterFilter)}
            onChange={(e) =>
              setSemesterFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="px-3 py-2 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500"
          >
            <option value="all">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-500">Loading courses...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-slate-500">No courses match your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-700">
              <thead className="bg-edu-bg">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Code</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Title</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Credits</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Sem.</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Difficulty</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Pre-requisites</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {paginated.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-800/90">
                    <td className="px-3 py-2 text-sm font-semibold text-slate-100">{c.code}</td>
                    <td className="px-3 py-2 text-sm text-slate-300">{c.title}</td>
                    <td className="px-3 py-2 text-sm text-slate-300">
                      {c.credit_hours}
                      {c.credit_hours_text ? <span className="text-slate-500 ml-1">({c.credit_hours_text})</span> : null}
                    </td>
                    <td className="px-3 py-2 text-sm text-slate-300">{c.offered_in_semester ?? '—'}</td>
                    <td className="px-3 py-2 text-sm text-slate-300">
                      {c.difficulty != null ? `${c.difficulty}/5` : '—'}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-300 max-w-sm">
                      {c.prerequisite_codes.length > 0 ? (
                        <span className="font-mono">{c.prerequisite_codes.join(', ')}</span>
                      ) : (
                        <span className="text-slate-500">None</span>
                      )}
                      {c.instructor_permission && (
                        <span className="ml-2 inline-block px-1.5 py-0.5 bg-teal-950/35 text-teal-200 rounded text-[10px]">
                          permission
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEdit(c)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-300 hover:bg-slate-700 rounded"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(c)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs text-red-600 hover:bg-red-950/35 rounded ml-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="mt-3 flex items-center justify-between flex-wrap gap-3">
                <p className="text-xs text-slate-400">
                  Showing{' '}
                  <span className="font-semibold">
                    {(currentPage - 1) * COURSES_PER_PAGE + 1}–
                    {Math.min(currentPage * COURSES_PER_PAGE, filtered.length)}
                  </span>{' '}
                  of <span className="font-semibold">{filtered.length}</span> courses
                </p>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-edu-surface border border-slate-600 rounded hover:bg-slate-800/90 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  {coursePageWindow(currentPage, totalPages).map((p, idx) =>
                    p === '...' ? (
                      <span key={`gap-${idx}`} className="px-2 text-xs text-slate-500">...</span>
                    ) : (
                      <button
                        key={p}
                        onClick={() => setPage(p as number)}
                        className={`px-2.5 py-1 text-xs rounded border ${
                          p === currentPage
                            ? 'bg-teal-500 text-white border-teal-500'
                            : 'bg-edu-surface text-slate-300 border-slate-600 hover:bg-slate-800/90'
                        }`}
                      >
                        {p}
                      </button>
                    ),
                  )}
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-edu-surface border border-slate-600 rounded hover:bg-slate-800/90 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-40 flex items-center justify-center p-4">
          <div className="bg-edu-surface w-full max-w-2xl rounded-lg shadow-xl border border-slate-700 max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-100">
                {editing ? `Edit ${editing.code}` : 'New Course'}
              </h2>
              <button onClick={() => setShowForm(false)} className="text-slate-500 hover:text-slate-200">
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Course Code" required>
                <input
                  type="text"
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  className="form-input"
                  placeholder="IT-203"
                />
              </Field>
              <Field label="Title" required>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="form-input"
                  placeholder="Data Structures"
                />
              </Field>
              <Field label="Credit Hours (total)" required>
                <input
                  type="number"
                  min={0}
                  max={12}
                  required
                  value={form.credit_hours}
                  onChange={(e) => setForm({ ...form, credit_hours: parseInt(e.target.value) || 0 })}
                  className="form-input"
                />
              </Field>
              <Field label="Credit Hours Text (optional)">
                <input
                  type="text"
                  value={form.credit_hours_text ?? ''}
                  onChange={(e) => setForm({ ...form, credit_hours_text: e.target.value })}
                  className="form-input"
                  placeholder="e.g. 2+1"
                />
              </Field>
              <Field label="Offered In (semester)">
                <select
                  value={form.offered_in_semester ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      offered_in_semester: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className="form-input"
                >
                  <option value="">Not scheduled / Elective</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Difficulty (0-5)">
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={0.5}
                  value={form.difficulty ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      difficulty: e.target.value === '' ? null : parseFloat(e.target.value),
                    })
                  }
                  className="form-input"
                />
              </Field>
              <Field label="Prerequisite Text" className="md:col-span-2">
                <textarea
                  value={form.prerequisite_text ?? ''}
                  onChange={(e) => {
                    const text = e.target.value;
                    setForm({
                      ...form,
                      prerequisite_text: text,
                      prerequisite_codes: parsePrereqCodes(text),
                    });
                  }}
                  rows={2}
                  className="form-input"
                  placeholder="IT-102: Computer Programming"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Parsed codes: <span className="font-mono">{(form.prerequisite_codes || []).join(', ') || '—'}</span>
                </p>
              </Field>
              <Field label="Requires Instructor Permission" className="md:col-span-2">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!!form.instructor_permission}
                    onChange={(e) => setForm({ ...form, instructor_permission: e.target.checked })}
                  />
                  <span className="text-sm text-slate-300">Yes</span>
                </label>
              </Field>

              <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm bg-teal-500 hover:bg-teal-400 text-white font-semibold rounded-lg disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Create Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        .form-input {
          width: 100%;
          padding: 0.5rem 0.75rem;
          border: 1px solid rgb(71 85 105);
          border-radius: 0.5rem;
          font-size: 0.875rem;
          background-color: #ffffff;
          color: #0f172a;
        }
        .form-input::placeholder {
          color: #64748b;
        }
        .form-input:focus { outline: none; box-shadow: 0 0 0 2px rgb(45 212 191 / 0.5); }
      `}</style>
    </div>
  );
}

function Field({
  label,
  children,
  required,
  className,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="block text-xs font-medium text-slate-400 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function coursePageWindow(current: number, total: number): Array<number | '...'> {
  const out: Array<number | '...'> = [];
  const window = 1;
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - current) <= window) {
      out.push(i);
    } else if (out[out.length - 1] !== '...') {
      out.push('...');
    }
  }
  return out;
}
