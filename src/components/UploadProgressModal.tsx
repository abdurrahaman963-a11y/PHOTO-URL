import React, { useEffect } from 'react';
import { 
  CheckCircle2, 
  AlertCircle, 
  HardDrive, 
  FileSpreadsheet, 
  Link2, 
  Cpu, 
  Copy, 
  Check, 
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { UploadProgressState } from '../types';
import { api } from '../services/api';

interface UploadProgressModalProps {
  state: UploadProgressState;
  onClose: () => void;
  onViewPhoto?: () => void;
}

export const UploadProgressModal: React.FC<UploadProgressModalProps> = ({
  state,
  onClose,
  onViewPhoto,
}) => {
  const [copied, setCopied] = React.useState(false);

  useEffect(() => {
    if (state.stage === 'completed') {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 },
          colors: ['#3b82f6', '#10b981', '#6366f1'],
        });
      } catch (e) {
        // ignore confetti errors
      }
    }
  }, [state.stage]);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const steps = [
    {
      key: 'optimizing',
      label: 'Client-Side Optimization',
      desc: 'JPEG resize & compression for student ID',
      icon: Cpu,
    },
    {
      key: 'uploading_drive',
      label: 'Google Drive Storage',
      desc: 'Uploading to designated Class sub-folder',
      icon: HardDrive,
    },
    {
      key: 'generating_token',
      label: 'Compact Short URL Token',
      desc: 'Generating unique token (e.g. P8K3X92A)',
      icon: Link2,
    },
    {
      key: 'updating_sheet',
      label: 'Google Sheet Non-Destructive Update',
      desc: 'Safely updating PHOTO column with LockService',
      icon: FileSpreadsheet,
    },
  ];

  const getStepStatus = (stepKey: string) => {
    const stageOrder = ['preparing', 'optimizing', 'uploading_drive', 'generating_token', 'updating_sheet', 'completed'];
    const currentIdx = stageOrder.indexOf(state.stage);
    const stepIdx = stageOrder.indexOf(stepKey);

    if (state.stage === 'error') {
      return 'pending';
    }
    if (currentIdx > stepIdx || state.stage === 'completed') {
      return 'done';
    }
    if (currentIdx === stepIdx) {
      return 'active';
    }
    return 'pending';
  };

  if (state.stage === 'idle') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div 
        id="upload-progress-modal"
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-white"
      >
        {/* Top Status */}
        <div className="text-center mb-6">
          {state.stage === 'completed' ? (
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto mb-3 animate-in zoom-in">
              <CheckCircle2 className="w-9 h-9" />
            </div>
          ) : state.stage === 'error' ? (
            <div className="w-16 h-16 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto mb-3 animate-in zoom-in">
              <AlertCircle className="w-9 h-9" />
            </div>
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center mx-auto mb-3">
              <div className="w-8 h-8 border-3 border-blue-400/30 border-t-blue-400 rounded-full animate-spin" />
            </div>
          )}

          <h3 className="text-lg font-bold">
            {state.stage === 'completed'
              ? 'Photo Saved Successfully!'
              : state.stage === 'error'
              ? 'Upload Failed'
              : 'Processing Photo...'}
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            {state.message}
          </p>
        </div>

        {/* Stepper Checklist */}
        <div className="space-y-3 mb-6 bg-slate-950/70 p-4 rounded-2xl border border-slate-800/80">
          {steps.map((s) => {
            const status = getStepStatus(s.key);
            const Icon = s.icon;

            return (
              <div key={s.key} className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0">
                  {status === 'done' ? (
                    <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  ) : status === 'active' ? (
                    <div className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center">
                      <div className="w-2.5 h-2.5 bg-blue-400 rounded-full animate-ping" />
                    </div>
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-slate-800 text-slate-500 flex items-center justify-center">
                      <div className="w-1.5 h-1.5 bg-slate-600 rounded-full" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p
                      className={`text-xs font-semibold ${
                        status === 'done'
                          ? 'text-slate-200'
                          : status === 'active'
                          ? 'text-blue-300 font-bold'
                          : 'text-slate-500'
                      }`}
                    >
                      {s.label}
                    </p>
                    <Icon className={`w-3.5 h-3.5 ${status === 'done' ? 'text-emerald-400' : 'text-slate-600'}`} />
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">{s.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Completed Details (Short Token & Photo preview) */}
        {state.stage === 'completed' && state.photoToken && (() => {
          const cleanShortUrl = api.getPhotoShortUrl(state.photoToken);
          return (
            <div className="mb-6 p-4 bg-emerald-950/40 border border-emerald-800/40 rounded-2xl">
              <div className="flex items-center justify-between text-xs text-emerald-300 mb-2">
                <span className="font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Compact Token in Google Sheet:
                </span>
                <span className="font-mono bg-emerald-900/60 px-2 py-0.5 rounded text-emerald-200 font-bold">
                  {state.photoToken}
                </span>
              </div>

              {cleanShortUrl && (
                <div className="flex items-center gap-2 mt-2">
                  <input
                    type="text"
                    readOnly
                    value={cleanShortUrl}
                    className="flex-1 bg-slate-950 border border-slate-700 text-slate-300 text-xs px-3 py-2 rounded-xl font-mono truncate"
                  />
                  <button
                    type="button"
                    id="btn-copy-short-url"
                    onClick={() => handleCopy(cleanShortUrl)}
                    title="Copy Short URL"
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 transition shrink-0"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* Error Detail */}
        {state.stage === 'error' && state.error && (
          <div className="mb-6 p-3 bg-rose-950/60 border border-rose-800/60 rounded-xl text-xs text-rose-200">
            <strong>Error details:</strong> {state.error}
          </div>
        )}

        {/* Action Button */}
        {(state.stage === 'completed' || state.stage === 'error') && (
          <div className="flex items-center gap-3">
            {state.stage === 'completed' && onViewPhoto && (
              <button
                type="button"
                id="btn-view-uploaded-photo"
                onClick={() => {
                  onClose();
                  onViewPhoto();
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-4 h-4" />
                <span>View Full Photo</span>
              </button>
            )}

            <button
              type="button"
              id="btn-close-progress-modal"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg shadow-blue-500/25 transition flex items-center justify-center gap-1.5"
            >
              <span>{state.stage === 'completed' ? 'Done ✓' : 'Close'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
