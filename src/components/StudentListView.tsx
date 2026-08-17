import React, { useState, useMemo } from 'react';
import { 
  Student, 
  AuthSession, 
  UploadProgressState 
} from '../types';
import { 
  Camera, 
  RefreshCw, 
  Search, 
  UserCheck, 
  UserX, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  Plus, 
  ExternalLink,
  ShieldCheck,
  ChevronRight,
  Filter,
  UserPlus
} from 'lucide-react';

interface StudentListViewProps {
  session: AuthSession;
  students: Student[];
  loading: boolean;
  onRefresh: () => void;
  onSelectStudentForCamera: (student: Student) => void;
  onViewPhotoLightbox: (student: Student) => void;
  onOpenAddStudent: () => void;
}

export const StudentListView: React.FC<StudentListViewProps> = ({
  session,
  students,
  loading,
  onRefresh,
  onSelectStudentForCamera,
  onViewPhotoLightbox,
  onOpenAddStudent,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterMode, setFilterMode] = useState<'all' | 'uploaded' | 'missing'>('all');

  // Filter and search computation
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchesSearch =
        String(s.roll).toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        s.name.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        (s.photo && s.photo.toLowerCase().includes(searchQuery.toLowerCase().trim()));

      const hasPhoto = Boolean(s.photo && s.photo.trim() !== '');

      if (!matchesSearch) return false;
      if (filterMode === 'uploaded') return hasPhoto;
      if (filterMode === 'missing') return !hasPhoto;
      return true;
    });
  }, [students, searchQuery, filterMode]);

  // Summary Metrics
  const totalCount = students.length;
  const uploadedCount = students.filter((s) => s.photo && s.photo.trim() !== '').length;
  const missingCount = totalCount - uploadedCount;
  const completionPercentage = totalCount > 0 ? Math.round((uploadedCount / totalCount) * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Banner & Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-60 h-60 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 font-mono font-bold text-xs border border-blue-500/30">
                {session.classTab || 'MANAGEMENT'}
              </span>
              <span className="text-xs text-slate-400">
                Drive & Sheets Realtime Sync
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              {session.classTab || 'ALL CLASSES'} PHOTO MANAGEMENT
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Direct mobile camera capture saves photos to Drive folder and short tokens to Sheet.
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-refresh-students"
              onClick={onRefresh}
              disabled={loading}
              title="Reload student list from sheet"
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition flex items-center gap-1.5 text-xs font-semibold"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-400' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              id="btn-add-student-trigger"
              onClick={onOpenAddStudent}
              className="py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-500/20 transition flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Student</span>
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-slate-800/80">
          {/* Total */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-3.5 flex flex-col">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Total Students
            </span>
            <span className="text-xl sm:text-2xl font-extrabold text-white mt-1">
              {totalCount}
            </span>
          </div>

          {/* Uploaded */}
          <div className="bg-emerald-950/30 border border-emerald-900/40 rounded-2xl p-3.5 flex flex-col">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
                Photo Uploaded
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-emerald-300 mt-1">
              {uploadedCount}
            </span>
          </div>

          {/* Missing */}
          <div className="bg-amber-950/30 border border-amber-900/40 rounded-2xl p-3.5 flex flex-col">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
                Photo Missing
              </span>
              <AlertCircle className="w-4 h-4 text-amber-400" />
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-amber-300 mt-1">
              {missingCount}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400">Class Photo Completion</span>
            <span className="font-bold text-blue-400">{completionPercentage}% Completed</span>
          </div>
          <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500 transition-all duration-500"
              style={{ width: `${completionPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            id="input-search-student"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Roll number, Student name, or Token..."
            className="w-full bg-slate-900 border border-slate-800 text-white rounded-2xl pl-10 pr-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none transition placeholder:text-slate-500 shadow-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-white text-xs"
            >
              Clear
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-2xl shadow-sm self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition ${
              filterMode === 'all'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({totalCount})
          </button>

          <button
            type="button"
            onClick={() => setFilterMode('uploaded')}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition ${
              filterMode === 'uploaded'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Uploaded ({uploadedCount})
          </button>

          <button
            type="button"
            onClick={() => setFilterMode('missing')}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition ${
              filterMode === 'missing'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Missing ({missingCount})
          </button>
        </div>
      </div>

      {/* Student List Grid / Table */}
      {loading ? (
        <div className="py-16 text-center text-slate-400 bg-slate-900/50 border border-slate-800 rounded-3xl">
          <div className="w-10 h-10 border-3 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium">Loading student list from Google Sheet...</p>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="py-16 text-center text-slate-400 bg-slate-900/50 border border-slate-800 rounded-3xl p-6">
          <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <Filter className="w-6 h-6" />
          </div>
          <h4 className="text-base font-bold text-white mb-1">No students found</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
            {searchQuery
              ? `No student matching "${searchQuery}" in ${filterMode} filter.`
              : `No students recorded for ${session.classTab || 'this class'} yet.`}
          </p>
          <button
            type="button"
            onClick={onOpenAddStudent}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add First Student</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredStudents.map((student) => {
            const hasPhoto = Boolean(student.photo && student.photo.trim() !== '');

            return (
              <div
                key={`${student.class}_${student.roll}`}
                id={`student-card-${student.roll}`}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 shadow-md transition flex flex-col justify-between gap-3 group relative"
              >
                <div className="flex items-start gap-3.5">
                  {/* Photo Thumbnail or Avatar */}
                  <div className="relative shrink-0">
                    {hasPhoto ? (
                      <button
                        type="button"
                        onClick={() => onViewPhotoLightbox(student)}
                        title="Click to view full photo"
                        className="w-16 h-20 rounded-xl overflow-hidden bg-slate-950 border-2 border-emerald-500/60 shadow-md relative group/thumb cursor-pointer block"
                      >
                        <img
                          src={student.photoUrl || ''}
                          alt={student.name}
                          className="w-full h-full object-cover group-hover/thumb:scale-105 transition"
                        />
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/thumb:opacity-100 transition flex items-center justify-center text-white">
                          <ExternalLink className="w-4 h-4" />
                        </div>
                      </button>
                    ) : (
                      <div className="w-16 h-20 rounded-xl bg-slate-950 border-2 border-dashed border-slate-700 flex flex-col items-center justify-center text-slate-500 p-2 text-center">
                        <UserX className="w-6 h-6 mb-1 text-slate-600" />
                        <span className="text-[10px] font-semibold leading-tight text-amber-400/80">
                          Missing
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Student Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/20">
                        Roll: {student.roll}
                      </span>
                      {hasPhoto ? (
                        <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/40">
                          ✓ Available
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800/40">
                          ● Needs Photo
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-white truncate group-hover:text-blue-300 transition">
                      {student.name}
                    </h3>

                    {/* Token pill in Sheet */}
                    {hasPhoto ? (
                      <div className="flex items-center gap-1.5 mt-2 text-[11px] text-slate-400 font-mono">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">Token: <strong className="text-slate-200">{student.photo}</strong></span>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500 mt-2 italic">
                        Tap camera below to capture.
                      </p>
                    )}
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="pt-2 border-t border-slate-800/70 flex items-center gap-2">
                  <button
                    type="button"
                    id={`btn-capture-student-${student.roll}`}
                    onClick={() => onSelectStudentForCamera(student)}
                    className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-md ${
                      hasPhoto
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-500/20'
                    }`}
                  >
                    {hasPhoto ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Retake Photo</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4" />
                        <span>Take Photo</span>
                      </>
                    )}
                  </button>

                  {hasPhoto && (
                    <button
                      type="button"
                      onClick={() => onViewPhotoLightbox(student)}
                      title="View & manage photo link"
                      className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
