import React from 'react';
import { AuthSession, AppConfig } from '../types';
import { 
  Camera, 
  LogOut, 
  ShieldCheck, 
  Settings, 
  Link as LinkIcon, 
  Radio, 
  Database,
  UserCheck
} from 'lucide-react';

interface NavbarProps {
  session: AuthSession | null;
  config: AppConfig;
  onLogout: () => void;
  onOpenAdmin: () => void;
  onOpenSettings: () => void;
  onOpenResolver: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  session,
  config,
  onLogout,
  onOpenAdmin,
  onOpenSettings,
  onOpenResolver,
}) => {
  return (
    <header id="app-header" className="sticky top-0 z-30 bg-slate-900 border-b border-slate-800 text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand / Logo */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-blue-500/20 text-white">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white flex items-center gap-1.5">
                PhotoSync
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-mono border border-blue-500/30">
                  Drive & Sheets
                </span>
              </h1>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              Direct Camera → Google Drive → Short Token → Google Sheets
            </p>
          </div>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Connection Status Pill */}
          <button
            id="btn-connection-status"
            onClick={onOpenSettings}
            title={config.isLiveMode ? 'Live Google Apps Script connected' : 'Local Test Mode active'}
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border transition ${
              config.isLiveMode
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/60'
                : 'bg-amber-950/60 border-amber-500/40 text-amber-300 hover:bg-amber-900/60'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${config.isLiveMode ? 'animate-pulse text-emerald-400' : 'text-amber-400'}`} />
            <span className="hidden md:inline font-medium">
              {config.isLiveMode ? 'Live Sheets/Drive' : 'Test Simulation'}
            </span>
          </button>

          {/* Token Resolver shortcut */}
          <button
            id="btn-nav-token-resolver"
            onClick={onOpenResolver}
            title="Test Short URL / Photo Token Resolver"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition border border-slate-700/60"
          >
            <LinkIcon className="w-4 h-4" />
          </button>

          {/* Settings button */}
          <button
            id="btn-nav-settings"
            onClick={onOpenSettings}
            title="Configuration & Apps Script Code"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition border border-slate-700/60"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Active user badge & session actions */}
          {session ? (
            <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
              {session.role === 'admin' ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  <UserCheck className="w-3.5 h-3.5" />
                  {session.displayName || session.classTab}
                </span>
              )}

              {session.role !== 'admin' && (
                <button
                  id="btn-nav-admin-panel"
                  onClick={onOpenAdmin}
                  title="Open Admin Console"
                  className="hidden sm:inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin
                </button>
              )}

              <button
                id="btn-nav-logout"
                onClick={onLogout}
                title="Logout session"
                className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border border-rose-800/50 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <button
              id="btn-nav-admin-login"
              onClick={onOpenAdmin}
              className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
              <span>Admin</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
