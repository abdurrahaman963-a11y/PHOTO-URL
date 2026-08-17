import React, { useState } from 'react';
import { 
  X, 
  Copy, 
  Check, 
  ExternalLink, 
  Camera, 
  Trash2, 
  Download, 
  ShieldCheck, 
  Sparkles,
  User
} from 'lucide-react';
import { Student } from '../types';
import { api } from '../services/api';

interface PhotoLightboxModalProps {
  student: Student | null;
  isOpen: boolean;
  onClose: () => void;
  onRetake: (student: Student) => void;
  onDelete: (student: Student) => void;
}

export const PhotoLightboxModal: React.FC<PhotoLightboxModalProps> = ({
  student,
  isOpen,
  onClose,
  onRetake,
  onDelete,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  if (!isOpen || !student) return null;

  const shortUrl = student?.photo ? api.getPhotoShortUrl(student.photo) : '';

  const handleCopyLink = () => {
    if (shortUrl) {
      navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    if (!student.photoUrl) return;
    const a = document.createElement('a');
    a.href = student.photoUrl;
    a.download = `${student.class}_Roll${student.roll}_${student.name.replace(/\s+/g, '_')}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/90 backdrop-blur-md animate-in fade-in">
      <div 
        id="photo-lightbox-modal"
        className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-xs">
              {student.roll}
            </div>
            <div>
              <h3 className="text-sm font-bold text-white truncate max-w-[200px] sm:max-w-xs">
                {student.name}
              </h3>
              <p className="text-xs text-slate-400">
                {student.class}
              </p>
            </div>
          </div>

          <button
            type="button"
            id="btn-close-lightbox"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Photo Display */}
        <div className="relative flex-1 bg-black/80 flex items-center justify-center p-4 min-h-[300px] sm:min-h-[360px] overflow-hidden">
          {student.photoUrl ? (
            <img
              src={student.photoUrl}
              alt={`${student.name}'s photo`}
              className="max-h-[380px] w-auto object-contain rounded-2xl shadow-2xl border border-slate-800"
            />
          ) : (
            <div className="text-center text-slate-500">
              <User className="w-16 h-16 mx-auto mb-2 opacity-40" />
              <p className="text-xs">No photo available for this student.</p>
            </div>
          )}
        </div>

        {/* Token & Short URL Footer */}
        <div className="p-5 bg-slate-950 border-t border-slate-800 space-y-3">
          {/* Token Card */}
          <div className="p-3 bg-slate-900/90 border border-slate-800 rounded-2xl">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                Google Sheet Short Token:
              </span>
              <span className="font-mono bg-blue-950/80 text-blue-300 px-2.5 py-0.5 rounded-md font-bold text-xs border border-blue-800/40">
                {student.photo || 'NONE'}
              </span>
            </div>

            {shortUrl && (
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="text"
                  readOnly
                  value={shortUrl}
                  className="flex-1 bg-slate-950 border border-slate-700 text-slate-300 text-xs px-3 py-2 rounded-xl font-mono truncate"
                />
                <button
                  type="button"
                  id="btn-copy-photo-url"
                  onClick={handleCopyLink}
                  title="Copy Short URL"
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 transition shrink-0"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              id="btn-lightbox-retake"
              onClick={() => {
                onClose();
                onRetake(student);
              }}
              className="flex-1 py-2.5 px-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-500/20 transition flex items-center justify-center gap-1.5"
            >
              <Camera className="w-4 h-4" />
              <span>Retake Photo</span>
            </button>

            {student.photoUrl && (
              <button
                type="button"
                id="btn-lightbox-download"
                onClick={handleDownload}
                title="Download Photo"
                className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-medium border border-slate-700 transition flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Download</span>
              </button>
            )}

            {confirmDelete ? (
              <button
                type="button"
                id="btn-confirm-delete-photo"
                onClick={() => {
                  setConfirmDelete(false);
                  onClose();
                  onDelete(student);
                }}
                className="py-2.5 px-3 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1"
              >
                Confirm Delete
              </button>
            ) : (
              <button
                type="button"
                id="btn-trigger-delete-photo"
                onClick={() => setConfirmDelete(true)}
                title="Remove photo"
                className="p-2.5 bg-slate-800 hover:bg-rose-950/80 hover:text-rose-300 text-slate-400 rounded-xl text-xs border border-slate-700 transition"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
