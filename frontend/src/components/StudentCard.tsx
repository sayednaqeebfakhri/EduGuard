import { useState } from 'react';
import { Mail, BookOpen, Calendar, TrendingUp, AlertCircle, FileDown, Pencil, Trash2, UserCheck, LineChart } from 'lucide-react';
import { Intervention, StudentWithPrediction } from '../types/database';
import { formatSemester } from '../lib/studentFormHelpers';

interface StudentCardProps {
  student: StudentWithPrediction;
  onEdit: (student: StudentWithPrediction) => void;
  onDelete: (student: StudentWithPrediction) => void;
  onExportReport: (studentId: number) => void;
  onTrack?: (student: StudentWithPrediction) => void;
  onAddIntervention: (studentId: number, payload: { counselor_name: string; note: string; action_plan: string; status?: string }) => Promise<void>;
  interventions: Intervention[];
}

const riskBorderColors: Record<string, string> = {
  on_track: 'border-teal-500/80',
  low: 'border-emerald-600/80',
  medium: 'border-amber-500/80',
  high: 'border-red-500/80',
  unknown: 'border-slate-600',
};

const riskBadgeStyles: Record<string, string> = {
  on_track: 'bg-teal-950/50 text-teal-200 border border-teal-600/50',
  low: 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/50',
  medium: 'bg-amber-950/50 text-amber-200 border border-amber-700/50',
  high: 'bg-red-950/50 text-red-300 border border-red-800/50',
  unknown: 'bg-slate-800 text-slate-300 border border-slate-600',
};

const riskDotColors: Record<string, string> = {
  on_track: 'bg-teal-400',
  low: 'bg-emerald-400',
  medium: 'bg-amber-400',
  high: 'bg-red-400',
  unknown: 'bg-slate-500',
};

export function StudentCard({ student, onEdit, onDelete, onExportReport, onTrack, onAddIntervention, interventions }: StudentCardProps) {
  const riskLevel = student.prediction?.risk_level || 'unknown';
  const riskScore = student.prediction?.risk_score;
  const recommendations = student.prediction?.recommendations ?? [];
  const [counselorName, setCounselorName] = useState('');
  const [note, setNote] = useState('');
  const [actionPlan, setActionPlan] = useState('');
  const [submittingIntervention, setSubmittingIntervention] = useState(false);
  const assignmentRate = student.total_assignments > 0
    ? Math.round((student.assignments_completed / student.total_assignments) * 100)
    : 0;

  const handleAddIntervention = async () => {
    if (!counselorName || !note || !actionPlan) {
      alert('Please fill counselor name, note, and action plan.');
      return;
    }
    try {
      setSubmittingIntervention(true);
      await onAddIntervention(student.id, { counselor_name: counselorName, note, action_plan: actionPlan, status: 'open' });
      setCounselorName('');
      setNote('');
      setActionPlan('');
    } catch (error) {
      console.error(error);
      alert('Failed to create intervention.');
    } finally {
      setSubmittingIntervention(false);
    }
  };

  return (
    <div
      className={`bg-edu-surface rounded-lg border-2 p-5 hover:shadow-md transition-shadow ${riskBorderColors[riskLevel]}`}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center space-x-2 mb-1">
            <h3 className="text-lg font-semibold text-slate-50">{student.full_name}</h3>
            <span className={`inline-block w-2 h-2 rounded-full ${riskDotColors[riskLevel]}`}></span>
          </div>
          <p className="text-sm text-slate-400">ID: {student.student_id}</p>
        </div>
        <div className="text-right">
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${riskBadgeStyles[riskLevel]}`}
          >
            {riskLevel === 'unknown' ? 'NO PREDICTION' : `${riskLevel.toUpperCase()} RISK`}
          </span>
          <p className="text-xs text-slate-400 mt-1">
            Score: {riskScore !== undefined ? `${riskScore.toFixed(0)}%` : 'N/A'}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center space-x-2 text-sm">
          <Mail className="h-4 w-4 text-slate-500" />
          <span className="text-slate-300">{student.email}</span>
        </div>

        <div className="flex items-center space-x-2 text-sm">
          <BookOpen className="h-4 w-4 text-slate-500" />
          <span className="text-slate-300">{student.department}</span>
        </div>

        <div className="flex items-center space-x-2 text-sm">
          <Calendar className="h-4 w-4 text-slate-500" />
          <span className="text-slate-300">{formatSemester(student.year)}</span>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-700">
          <div>
            <p className="text-xs text-slate-400 mb-1">GPA</p>
            <div className="flex items-center space-x-1">
              <TrendingUp className="h-3 w-3 text-slate-500" />
              <p className="text-sm font-semibold text-slate-100">{student.gpa.toFixed(2)}</p>
            </div>
          </div>
          <div>
            <p className="text-xs text-slate-400 mb-1">Attendance</p>
            <div className="flex items-center space-x-1">
              <AlertCircle className="h-3 w-3 text-slate-500" />
              <p className="text-sm font-semibold text-slate-100">{student.attendance_rate.toFixed(0)}%</p>
            </div>
          </div>
          <div>
            <p className="text-xs text-slate-400 mb-1">Assignments</p>
            <div className="flex items-center space-x-1">
              <BookOpen className="h-3 w-3 text-slate-500" />
              <p className="text-sm font-semibold text-slate-100">{assignmentRate}%</p>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-700 flex flex-wrap gap-2">
          <button
            onClick={() => onEdit(student)}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-teal-950/25 text-teal-300 rounded hover:bg-slate-800"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
          <button
            onClick={() => onDelete(student)}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-red-950/35 text-red-300 rounded hover:bg-red-950/50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
          <button
            onClick={() => onExportReport(student.id)}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-slate-800 text-slate-300 rounded hover:bg-slate-700"
          >
            <FileDown className="h-3.5 w-3.5" />
            Report PDF
          </button>
          {onTrack && (
            <button
              onClick={() => onTrack(student)}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-emerald-950/35 text-emerald-300 rounded hover:bg-emerald-950/50"
            >
              <LineChart className="h-3.5 w-3.5" />
              Track
            </button>
          )}
        </div>

        {student.prediction?.factors && (
          <div className="pt-3 border-t border-slate-700">
            <p className="text-xs font-medium text-slate-400 mb-2">Risk Factors:</p>
            <div className="flex flex-wrap gap-1">
              {student.prediction.factors.low_gpa && (
                <span className="px-2 py-1 bg-red-950/35 text-red-300 text-xs rounded">Low GPA</span>
              )}
              {student.prediction.factors.low_attendance && (
                <span className="px-2 py-1 bg-red-950/35 text-red-300 text-xs rounded">Poor Attendance</span>
              )}
              {student.prediction.factors.low_assignments && (
                <span className="px-2 py-1 bg-red-950/35 text-red-300 text-xs rounded">Low Assignment Rate</span>
              )}
            </div>
          </div>
        )}

        {student.prediction?.explanation && (
          <div className="pt-3 border-t border-slate-700">
            <p className="text-xs font-medium text-slate-400 mb-1">Explanation:</p>
            <p className="text-xs text-slate-300">{student.prediction.explanation}</p>
          </div>
        )}

        {recommendations.length > 0 && (
          <div className="pt-3 border-t border-slate-700">
            <p className="text-xs font-medium text-slate-400 mb-2">Recommendations:</p>
            <ul className="space-y-1">
              {recommendations.slice(0, 2).map((item) => (
                <li key={item} className="text-xs text-slate-300">- {item}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="pt-3 border-t border-slate-700">
          <p className="text-xs font-medium text-slate-400 mb-2">Counselor Intervention</p>
          <div className="grid grid-cols-1 gap-2">
            <input
              value={counselorName}
              onChange={(e) => setCounselorName(e.target.value)}
              className="px-2 py-1 text-xs border border-slate-600 rounded bg-white text-slate-900 placeholder-slate-500"
              placeholder="Counselor name"
            />
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="px-2 py-1 text-xs border border-slate-600 rounded bg-white text-slate-900 placeholder-slate-500"
              placeholder="Intervention note"
            />
            <input
              value={actionPlan}
              onChange={(e) => setActionPlan(e.target.value)}
              className="px-2 py-1 text-xs border border-slate-600 rounded bg-white text-slate-900 placeholder-slate-500"
              placeholder="Action plan"
            />
            <button
              onClick={handleAddIntervention}
              disabled={submittingIntervention}
              className="inline-flex items-center justify-center gap-1 px-2 py-1 text-xs bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-60"
            >
              <UserCheck className="h-3.5 w-3.5" />
              {submittingIntervention ? 'Saving...' : 'Save Intervention'}
            </button>
          </div>
          {interventions.length > 0 && (
            <div className="mt-2 space-y-1">
              {interventions.slice(0, 2).map((item) => (
                <div key={item.id} className="text-xs bg-purple-950/35 text-purple-200 border border-purple-800/40 rounded p-2">
                  <p className="font-medium">{item.counselor_name} ({item.status})</p>
                  <p>{item.note}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
