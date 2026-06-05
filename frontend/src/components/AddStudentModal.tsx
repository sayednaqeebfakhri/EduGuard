import { useState, FormEvent } from 'react';
import { X } from 'lucide-react';
import { Student } from '../types/database';
import {
  formatSemester,
  PREREQUISITE_GAPS_HELP,
  SEMESTER_OPTIONS,
} from '../lib/studentFormHelpers';

interface AddStudentModalProps {
  onClose: () => void;
  onSubmit: (student: Partial<Student>) => void;
  initialData?: Partial<Student>;
  mode?: 'create' | 'edit';
}

export function AddStudentModal({ onClose, onSubmit, initialData, mode = 'create' }: AddStudentModalProps) {
  const [formData, setFormData] = useState({
    student_id: initialData?.student_id || '',
    full_name: initialData?.full_name || '',
    email: initialData?.email || '',
    department: initialData?.department || '',
    year: initialData?.year || 1,
    gpa: initialData?.gpa || 0,
    attendance_rate: initialData?.attendance_rate || 0,
    assignments_completed: initialData?.assignments_completed || 0,
    total_assignments: initialData?.total_assignments || 0,
    failed_courses: initialData?.failed_courses || 0,
    prerequisite_gaps: initialData?.prerequisite_gaps || 0,
    study_hours_per_week: initialData?.study_hours_per_week || 0,
    financial_stress_level: initialData?.financial_stress_level || 0,
    family_support_level: initialData?.family_support_level || 0,
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-edu-surface rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-edu-surface border-b border-slate-700 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-slate-100">
            {mode === 'edit' ? 'Edit Student' : 'Add New Student'}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-400 transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Student ID
              </label>
              <input
                type="text"
                required
                disabled={mode === 'edit'}
                value={formData.student_id}
                onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent disabled:bg-slate-100 disabled:text-slate-500"
                placeholder="e.g., STU001"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Full Name
              </label>
              <input
                type="text"
                required
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                placeholder="John Doe"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Email
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                placeholder="student@university.edu"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Department
              </label>
              <input
                type="text"
                required
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                placeholder="Computer Science"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Current Semester
              </label>
              <p className="text-xs text-slate-500 mb-1.5">
                Which semester the student is in now (1 = first semester).
              </p>
              <select
                value={formData.year}
                onChange={(e) => setFormData({ ...formData, year: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                {SEMESTER_OPTIONS.map((sem) => (
                  <option key={sem} value={sem}>
                    {formatSemester(sem)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                GPA (0.00 - 4.00)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="4"
                required
                value={formData.gpa}
                onChange={(e) => setFormData({ ...formData, gpa: parseFloat(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                placeholder="3.50"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Attendance Rate (%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                required
                value={formData.attendance_rate}
                onChange={(e) => setFormData({ ...formData, attendance_rate: parseFloat(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                placeholder="85.5"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Assignments Completed
              </label>
              <input
                type="number"
                min="0"
                required
                value={formData.assignments_completed}
                onChange={(e) => setFormData({ ...formData, assignments_completed: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                placeholder="15"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Total Assignments
              </label>
              <input
                type="number"
                min="0"
                required
                value={formData.total_assignments}
                onChange={(e) => setFormData({ ...formData, total_assignments: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                placeholder="20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Failed Courses
              </label>
              <input
                type="number"
                min="0"
                required
                value={formData.failed_courses}
                onChange={(e) => setFormData({ ...formData, failed_courses: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Prerequisite Gaps
              </label>
              <p className="text-xs text-slate-500 mb-1.5">{PREREQUISITE_GAPS_HELP}</p>
              <input
                type="number"
                min="0"
                required
                value={formData.prerequisite_gaps}
                onChange={(e) => setFormData({ ...formData, prerequisite_gaps: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                placeholder="0 if none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Study Hours / Week
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                required
                value={formData.study_hours_per_week}
                onChange={(e) => setFormData({ ...formData, study_hours_per_week: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Financial Stress (0-10)
              </label>
              <input
                type="number"
                min="0"
                max="10"
                required
                value={formData.financial_stress_level}
                onChange={(e) => setFormData({ ...formData, financial_stress_level: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Family Support (0-10)
              </label>
              <input
                type="number"
                min="0"
                max="10"
                required
                value={formData.family_support_level}
                onChange={(e) => setFormData({ ...formData, family_support_level: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-slate-600 rounded-lg bg-white text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-300 hover:text-slate-100 hover:bg-slate-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-400 transition-colors"
            >
              {mode === 'edit' ? 'Update Student' : 'Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
