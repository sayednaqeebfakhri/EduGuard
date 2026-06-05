import { useState, useEffect, lazy, Suspense } from 'react';
import {
  Users,
  AlertTriangle,
  TrendingUp,
  Activity,
  Plus,
  Search,
  Filter,
  Brain,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  createIntervention,
  createStudent,
  deleteStudent,
  downloadPdfReport,
  fetchStudents,
  listInterventions,
  trainModel,
  updateStudent,
} from '../lib/api';
import { Intervention, StudentWithPrediction, Student } from '../types/database';
import { StudentCard } from '../components/StudentCard';
import { AddStudentModal } from '../components/AddStudentModal';
import { StatsCard } from '../components/StatsCard';
import { useAuth } from '../contexts/AuthContext';

const StudentTrackingModal = lazy(() =>
  import('../components/StudentTrackingModal').then((m) => ({ default: m.StudentTrackingModal })),
);

const STUDENTS_PER_PAGE = 2;

export function Dashboard() {
  const { token } = useAuth();
  const [students, setStudents] = useState<StudentWithPrediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentWithPrediction | null>(null);
  const [interventionsByStudent, setInterventionsByStudent] = useState<Record<number, Intervention[]>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [riskFilter, setRiskFilter] = useState<'all' | 'on_track' | 'low' | 'medium' | 'high'>('all');
  const [page, setPage] = useState(1);
  const [trackingStudent, setTrackingStudent] = useState<StudentWithPrediction | null>(null);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, riskFilter]);

  useEffect(() => {
    if (token) {
      loadStudents();
    }
  }, [token]);

  const loadStudents = async () => {
    if (!token) return;
    try {
      const studentsWithPredictions = await fetchStudents(token);
      setStudents(studentsWithPredictions);
      const interventionEntries = await Promise.all(
        studentsWithPredictions.map(async (student) => [student.id, await listInterventions(token, student.id)] as const),
      );
      setInterventionsByStudent(Object.fromEntries(interventionEntries));
    } catch (error) {
      console.error('Error loading students:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddStudent = async (studentData: Partial<Student>) => {
    if (!token) return;
    try {
      await createStudent(token, studentData);
      await loadStudents();
      setShowAddModal(false);
    } catch (error) {
      console.error('Error adding student:', error);
      alert('Failed to add student. Please try again.');
    }
  };

  const handleEditStudent = async (studentData: Partial<Student>) => {
    if (!token || !editingStudent) return;
    try {
      await updateStudent(token, editingStudent.id, studentData);
      await loadStudents();
      setEditingStudent(null);
    } catch (error) {
      console.error('Error updating student:', error);
      alert('Failed to update student.');
    }
  };

  const handleDeleteStudent = async (student: StudentWithPrediction) => {
    if (!token) return;
    if (!window.confirm(`Delete ${student.full_name}? This action cannot be undone.`)) return;
    try {
      await deleteStudent(token, student.id);
      await loadStudents();
    } catch (error) {
      console.error('Error deleting student:', error);
      alert('Failed to delete student.');
    }
  };

  const handleExportReport = async (studentId: number) => {
    if (!token) return;
    try {
      await downloadPdfReport(token, studentId);
    } catch (error) {
      console.error('Error downloading report:', error);
      alert('Failed to export report.');
    }
  };

  const handleAddIntervention = async (
    studentId: number,
    payload: { counselor_name: string; note: string; action_plan: string; status?: string },
  ) => {
    if (!token) return;
    await createIntervention(token, studentId, payload);
    const updates = await listInterventions(token, studentId);
    setInterventionsByStudent((prev) => ({ ...prev, [studentId]: updates }));
  };

  const handleTrainModel = async () => {
    if (!token) return;
    try {
      const result = await trainModel(token, { use_synthetic_data: true, synthetic_size: 1000 });
      alert(`Model trained: ${result.model_name}\nAccuracy: ${(result.accuracy * 100).toFixed(2)}%`);
    } catch (error) {
      console.error('Training failed:', error);
      alert('Model training failed.');
    }
  };

  const filteredStudents = students.filter((student) => {
    const matchesSearch = student.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.student_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.department.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesRisk = riskFilter === 'all' || student.prediction?.risk_level === riskFilter;

    return matchesSearch && matchesRisk;
  });

  const stats = {
    total: students.length,
    highRisk: students.filter(s => s.prediction?.risk_level === 'high').length,
    mediumRisk: students.filter(s => s.prediction?.risk_level === 'medium').length,
    lowRisk: students.filter(s => s.prediction?.risk_level === 'low').length,
  };

  const averageGPA = students.length > 0
    ? (students.reduce((sum, s) => sum + s.gpa, 0) / students.length).toFixed(2)
    : '—';

  const averageAttendance = students.length > 0
    ? `${(students.reduce((sum, s) => sum + s.attendance_rate, 0) / students.length).toFixed(1)}%`
    : '—';

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / STUDENTS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const paginatedStudents = filteredStudents.slice(
    (currentPage - 1) * STUDENTS_PER_PAGE,
    currentPage * STUDENTS_PER_PAGE,
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-edu-bg flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-500 mx-auto"></div>
          <p className="mt-4 text-slate-400">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-edu-bg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-100 mb-2">Student Dashboard</h1>
          <p className="text-slate-400">Monitor student performance and dropout risk predictions</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatsCard
            title="Total Students"
            value={stats.total}
            icon={Users}
            color="blue"
          />
          <StatsCard
            title="High Risk"
            value={stats.highRisk}
            icon={AlertTriangle}
            color="red"
          />
          <StatsCard
            title="Average GPA"
            value={averageGPA}
            icon={TrendingUp}
            color="green"
          />
          <StatsCard
            title="Avg Attendance"
            value={averageAttendance}
            icon={Activity}
            color="yellow"
          />
        </div>

        <div className="bg-edu-surface rounded-lg shadow-sm border border-slate-700 p-6 mb-6">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-slate-100">Student List</h2>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center space-x-2 px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-400 transition-colors"
            >
              <Plus className="h-5 w-5" />
              <span>Add Student</span>
            </button>
            <button
              onClick={handleTrainModel}
              className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              <Brain className="h-5 w-5" />
              <span>Train Model</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-500" />
              <input
                type="text"
                placeholder="Search by name, ID, or department..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-slate-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-500" />
              <select
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value as any)}
                className="pl-10 pr-8 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none"
              >
                <option value="all">All Risk Levels</option>
                <option value="on_track">Graduation On Track</option>
                <option value="high">High Risk</option>
                <option value="medium">Medium Risk</option>
                <option value="low">Low Risk</option>
              </select>
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 text-slate-500 mx-auto mb-4" />
              <p className="text-slate-400">
                {students.length === 0 ? 'No students added yet. Click "Add Student" to get started.' : 'No students match your search criteria.'}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {paginatedStudents.map((student) => (
                  <StudentCard
                    key={student.id}
                    student={student}
                    onEdit={setEditingStudent}
                    onDelete={handleDeleteStudent}
                    onExportReport={handleExportReport}
                    onTrack={setTrackingStudent}
                    onAddIntervention={handleAddIntervention}
                    interventions={interventionsByStudent[student.id] || []}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between flex-wrap gap-3">
                  <p className="text-xs text-slate-400">
                    Showing{' '}
                    <span className="font-semibold">
                      {(currentPage - 1) * STUDENTS_PER_PAGE + 1}–
                      {Math.min(currentPage * STUDENTS_PER_PAGE, filteredStudents.length)}
                    </span>{' '}
                    of <span className="font-semibold">{filteredStudents.length}</span> students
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
                    {pageWindow(currentPage, totalPages).map((p) =>
                      p === '...' ? (
                        <span key={Math.random()} className="px-2 text-xs text-slate-500">...</span>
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
            </>
          )}
        </div>
      </div>

      {showAddModal && (
        <AddStudentModal
          onClose={() => setShowAddModal(false)}
          onSubmit={handleAddStudent}
        />
      )}

      {editingStudent && (
        <AddStudentModal
          mode="edit"
          initialData={editingStudent}
          onClose={() => setEditingStudent(null)}
          onSubmit={handleEditStudent}
        />
      )}

      {trackingStudent && (
        <Suspense fallback={null}>
          <StudentTrackingModal student={trackingStudent} onClose={() => setTrackingStudent(null)} />
        </Suspense>
      )}
    </div>
  );
}

function pageWindow(current: number, total: number): Array<number | '...'> {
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
