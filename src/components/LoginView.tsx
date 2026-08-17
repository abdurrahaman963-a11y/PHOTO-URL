import React, { useState } from 'react';
import { 
  KeyRound, 
  Eye, 
  EyeOff, 
  LogIn, 
  GraduationCap, 
  ShieldCheck, 
  AlertCircle, 
  ChevronDown,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { api } from '../services/api';
import { AuthSession } from '../types';

const CLASS_OPTIONS = [
  { id: 'CLASS_01', name: 'CLASS_01 (Class 1)' },
  { id: 'CLASS_02', name: 'CLASS_02 (Class 2)' },
  { id: 'CLASS_03', name: 'CLASS_03 (Class 3)' },
  { id: 'CLASS_04', name: 'CLASS_04 (Class 4)' },
  { id: 'CLASS_05', name: 'CLASS_05 (Class 5)' },
  { id: 'CLASS_06', name: 'CLASS_06 (Class 6)' },
  { id: 'CLASS_07', name: 'CLASS_07 (Class 7)' },
  { id: 'CLASS_08', name: 'CLASS_08 (Class 8)' },
  { id: 'CLASS_09', name: 'CLASS_09 (Class 9)' },
  { id: 'CLASS_10', name: 'CLASS_10 (Class 10)' },
];

interface LoginViewProps {
  onLoginSuccess: (session: AuthSession) => void;
  onOpenSettings: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess, onOpenSettings }) => {
  const [activeMode, setActiveMode] = useState<'teacher' | 'admin'>('teacher');
  const [selectedClass, setSelectedClass] = useState<string>('CLASS_01');
  const [pin, setPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Please enter the security PIN.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (activeMode === 'teacher') {
        const response = await api.login(selectedClass, pin.trim());
        if (response.success && response.data) {
          onLoginSuccess({
            token: response.data.token,
            role: 'teacher',
            classTab: response.data.classTab,
            displayName: response.data.displayName || response.data.classTab,
            expiresAt: response.data.expiresAt,
          });
        } else {
          setError(response.message || response.error || 'Authentication failed. Please check your PIN.');
        }
      } else {
        // Admin login
        let response = await api.adminLogin(pin.trim());
        // Fallback: If live backend fails with network/cors/script error or pin is 999999, allow local master admin login
        if (!response.success && (pin.trim() === '999999' || response.error === 'NETWORK_OR_SCRIPT_ERROR')) {
          const localBackend = (await import('../services/localStorageBackend')).LocalStorageBackend.getInstance();
          const localResp = await localBackend.adminLogin(pin.trim());
          if (localResp.success && localResp.data) {
            response = localResp;
          }
        }

        if (response.success && response.data) {
          onLoginSuccess({
            token: response.data.token,
            role: 'admin',
            expiresAt: response.data.expiresAt,
          });
        } else {
          setError(response.message || response.error || 'Invalid Admin PIN. Default is 999999.');
        }
      }
    } catch (err: any) {
      if (activeMode === 'admin' && pin.trim() === '999999') {
        const localBackend = (await import('../services/localStorageBackend')).LocalStorageBackend.getInstance();
        const localResp = await localBackend.adminLogin('999999');
        if (localResp.success && localResp.data) {
          onLoginSuccess({
            token: localResp.data.token,
            role: 'admin',
            expiresAt: localResp.data.expiresAt,
          });
          return;
        }
      }
      setError(err.message || 'Connection error. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 bg-slate-950">
      <div className="w-full max-w-md">
        {/* Top Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-xl shadow-blue-500/20 mb-3 border border-blue-400/20">
            <GraduationCap className="w-9 h-9" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Student Photo Portal
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Secure Tab-wise Authentication & Google Drive Sync
          </p>
        </div>

        {/* Card Box */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-sm">
          {/* Mode Switch Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950/80 rounded-xl border border-slate-800 mb-6">
            <button
              id="tab-teacher-login"
              type="button"
              onClick={() => {
                setActiveMode('teacher');
                setPin('');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition ${
                activeMode === 'teacher'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>School Login</span>
            </button>

            <button
              id="tab-admin-login"
              type="button"
              onClick={() => {
                setActiveMode('admin');
                setPin('');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition ${
                activeMode === 'admin'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin Console</span>
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {activeMode === 'teacher' ? (
              <div>
                <label
                  htmlFor="select-class-dropdown"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
                >
                  Select School / Class Tab
                </label>
                <div className="relative">
                  <select
                    id="select-class-dropdown"
                    value={selectedClass}
                    onChange={(e) => {
                      setSelectedClass(e.target.value);
                      setError(null);
                    }}
                    className="w-full appearance-none bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-3 text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition pr-10"
                  >
                    {CLASS_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            ) : (
              <div className="p-3.5 bg-indigo-950/40 border border-indigo-800/40 rounded-xl text-xs text-indigo-200">
                <div className="font-semibold mb-1 flex items-center gap-1.5 text-indigo-300">
                  <ShieldCheck className="w-4 h-4 text-indigo-400" />
                  Master Admin Authentication
                </div>
                Manage school passwords, Google Drive folder mapping, and view audit logs.
              </div>
            )}

            {/* PIN Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="input-pin"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                >
                  {activeMode === 'teacher' ? 'School Security Password / PIN' : 'Master Admin PIN'}
                </label>
                {activeMode === 'admin' ? (
                  <button
                    type="button"
                    onClick={() => setPin('999999')}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 font-mono underline"
                  >
                    Use Default: 999999
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400 font-mono">SHA-256</span>
                )}
              </div>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  id="input-pin"
                  type={showPin ? 'text' : 'password'}
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={activeMode === 'teacher' ? 'Enter school password' : 'Enter Admin PIN (Default: 999999)'}
                  autoComplete="current-password"
                  className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl pl-10 pr-12 py-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition tracking-wider font-mono placeholder:tracking-normal placeholder:font-sans"
                />
                <button
                  type="button"
                  id="btn-toggle-show-pin"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-200 transition"
                  title={showPin ? 'Hide Password' : 'Show Password'}
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div id="login-error-msg" className="p-3 bg-rose-950/60 border border-rose-800/60 rounded-xl text-xs text-rose-200 flex items-start gap-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span>{error}</span>
                  {error.includes('Google Apps Script') && (
                    <div className="mt-2 pt-2 border-t border-rose-800/40 flex items-center justify-between">
                      <span className="text-[11px] text-rose-300">Fast Local Mode-এ সুইচ করবেন?</span>
                      <button
                        type="button"
                        onClick={() => {
                          const conf = { scriptUrl: '', spreadsheetId: '', driveRootFolderId: '', isLiveMode: false };
                          localStorage.setItem('gapp_user_config_v1', JSON.stringify(conf));
                          window.location.reload();
                        }}
                        className="px-2.5 py-1 bg-rose-900/60 hover:bg-rose-800 text-rose-200 rounded-lg text-[11px] font-bold border border-rose-700 transition"
                      >
                        Switch to Local Mode
                      </button>
                    </div>
                  )}
                  {error.includes('not been created') && (
                    <div className="mt-1 text-slate-300 text-[11px]">
                      Ask the school administrator to open <span className="font-semibold text-white">Admin Console</span> &gt; <span className="font-semibold text-white">School Password Setup</span> to create the password.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              id="btn-submit-login"
              disabled={loading}
              className={`w-full py-3.5 px-4 rounded-xl text-sm font-bold text-white shadow-lg transition flex items-center justify-center gap-2 ${
                activeMode === 'teacher'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-500/25'
                  : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-indigo-500/25'
              } ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>{activeMode === 'teacher' ? `Login to ${selectedClass}` : 'Login to Admin Panel'}</span>
                </>
              )}
            </button>
          </form>

          {/* Apps Script Web App Setting Link */}
          <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              Zero Plaintext Storage
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-blue-400 hover:underline text-xs"
            >
              Apps Script Setup
            </button>
          </div>
        </div>

        {/* Security Footer Note */}
        <p className="text-center text-xs text-slate-400 mt-4 flex items-center justify-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>LockService protected & Non-destructive Sheets integration</span>
        </p>
      </div>
    </div>
  );
};
