import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  KeyRound, 
  FolderTree, 
  Users, 
  FileSpreadsheet, 
  History, 
  RefreshCw, 
  Check, 
  AlertTriangle, 
  CheckCircle2, 
  Lock, 
  ArrowRight,
  ExternalLink,
  Save,
  RotateCcw,
  Sparkles,
  PlusCircle,
  Eye,
  EyeOff,
  Search,
  Filter,
  X,
  AlertCircle,
  HardDrive,
  FolderSync,
  CloudCheck,
  Link,
  FolderPlus,
  Unlink
} from 'lucide-react';
import { ClassTabInfo, AuditLogEntry, AuthSession, DriveSettings, DriveTestResult } from '../types';
import { api } from '../services/api';
import { LocalStorageBackend } from '../services/localStorageBackend';
import { extractDriveFolderId } from '../services/crypto';

interface AdminPanelViewProps {
  session: AuthSession;
  onSelectClassToManage: (tabId: string) => void;
  onClose: () => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  session,
  onSelectClassToManage,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'passwords' | 'drive' | 'classes' | 'audit' | 'setup'>('passwords');
  const [classStats, setClassStats] = useState<ClassTabInfo[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Google Drive Integration State
  const [driveSettings, setDriveSettings] = useState<DriveSettings>({
    connected: false,
    rootFolderId: '',
    rootFolderName: 'Student_Photos_Archive',
    classFolders: {},
  });
  const [rootFolderInput, setRootFolderInput] = useState<string>('');
  const [driveTestResult, setDriveTestResult] = useState<DriveTestResult | null>(null);
  const [driveTesting, setDriveTesting] = useState<boolean>(false);
  const [driveSaving, setDriveSaving] = useState<boolean>(false);
  const [driveActionMsg, setDriveActionMsg] = useState<string | null>(null);
  const [classFolderEdits, setClassFolderEdits] = useState<Record<string, string>>({});

  // Password Setup Filters & Search
  const [passwordFilter, setPasswordFilter] = useState<'ALL' | 'NOT_CREATED' | 'CONFIGURED'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Password Create / Change Modal State
  const [modalMode, setModalMode] = useState<'create' | 'change' | null>(null);
  const [modalClassId, setModalClassId] = useState<string>('');
  const [modalClassName, setModalClassName] = useState<string>('');
  const [modalPassword, setModalPassword] = useState<string>('');
  const [modalConfirmPassword, setModalConfirmPassword] = useState<string>('');
  const [modalShowPassword, setModalShowPassword] = useState<boolean>(false);
  const [modalSubmitting, setModalSubmitting] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalSuccess, setModalSuccess] = useState<string | null>(null);

  // Reset Confirmation State
  const [resetConfirmClassId, setResetConfirmClassId] = useState<string | null>(null);
  const [resetSubmitting, setResetSubmitting] = useState<boolean>(false);

  // Master Admin PIN state
  const [newAdminPin, setNewAdminPin] = useState<string>('');
  const [adminPinMsg, setAdminPinMsg] = useState<string | null>(null);
  const [adminPinError, setAdminPinError] = useState<string | null>(null);

  // Initializer status
  const [setupRunning, setSetupRunning] = useState<boolean>(false);
  const [setupResult, setSetupResult] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [statsRes, logsRes, driveRes] = await Promise.all([
        api.getDashboardStats(session.token),
        api.getAuditLogs(session.token),
        api.getDriveSettings(session.token),
      ]);

      if (statsRes.success && statsRes.data) {
        setClassStats(statsRes.data);
      }
      if (logsRes.success && logsRes.data) {
        setAuditLogs(logsRes.data);
      }
      if (driveRes.success && driveRes.data) {
        setDriveSettings(driveRes.data);
        setRootFolderInput(driveRes.data.rootFolderId);
        setClassFolderEdits(driveRes.data.classFolders || {});
      }
    } catch (e) {
      console.error('Failed to load admin data:', e);
    } finally {
      setLoading(false);
    }
  };

  // --- Google Drive Actions ---
  const handleTestDriveConnection = async () => {
    const cleanFolderId = extractDriveFolderId(rootFolderInput);
    if (!cleanFolderId) {
      setDriveTestResult({
        connected: false,
        message: 'Please enter a valid Google Drive Root Folder ID or URL to test.',
      });
      return;
    }

    // Auto-clean input in UI
    setRootFolderInput(cleanFolderId);
    setDriveTesting(true);
    setDriveTestResult(null);
    setDriveActionMsg(null);

    try {
      const res = await api.testDriveConnection(cleanFolderId, session.token);
      if (res.success && res.data) {
        setDriveTestResult(res.data);
      } else {
        setDriveTestResult({
          connected: false,
          folderId: cleanFolderId,
          message: res.message || res.error || 'Connection test failed. Verify Folder ID.',
        });
      }
    } catch (err: any) {
      setDriveTestResult({
        connected: false,
        message: err.message || 'Network error testing Drive connection.',
      });
    } finally {
      setDriveTesting(false);
    }
  };

  const handleSaveRootDriveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFolderId = extractDriveFolderId(rootFolderInput);
    if (!cleanFolderId) {
      alert('Please enter a valid Google Drive Root Folder ID or URL.');
      return;
    }

    setRootFolderInput(cleanFolderId);
    setDriveSaving(true);
    setDriveActionMsg(null);

    try {
      const res = await api.saveDriveSettings(
        cleanFolderId,
        driveSettings.rootFolderName || 'Student_Photos_Archive',
        session.token
      );
      if (res.success) {
        setDriveActionMsg('✓ Google Drive Root Folder configuration saved.');
        await loadData();
      } else {
        alert(res.message || 'Failed to save Drive settings.');
      }
    } catch (err: any) {
      alert(err.message || 'An error occurred.');
    } finally {
      setDriveSaving(false);
    }
  };

  const handleCreateRootFolder = async () => {
    setDriveSaving(true);
    setDriveActionMsg(null);
    try {
      const res = await api.createDriveFolder('Student_Photos_Archive', session.token);
      if (res.success && res.data) {
        setRootFolderInput(res.data.folderId);
        setDriveActionMsg(`✓ Photo Root Folder created in Google Drive (ID: ${res.data.folderId}).`);
        await loadData();
      } else {
        alert(res.message || 'Failed to create root folder.');
      }
    } catch (err: any) {
      alert(err.message || 'An error occurred creating root folder.');
    } finally {
      setDriveSaving(false);
    }
  };

  const handleAutoCreateSchoolFolders = async () => {
    setDriveSaving(true);
    setDriveActionMsg(null);
    try {
      const res = await api.createSchoolFolders(rootFolderInput.trim(), session.token);
      if (res.success && res.data) {
        setClassFolderEdits(res.data);
        setDriveActionMsg('✓ All 10 School subfolders verified and mapped under Photo Root Folder.');
        await loadData();
      } else {
        alert(res.message || 'Failed to generate school folders.');
      }
    } catch (err: any) {
      alert(err.message || 'An error occurred.');
    } finally {
      setDriveSaving(false);
    }
  };

  const handleSaveClassFolderMapping = async () => {
    setDriveSaving(true);
    setDriveActionMsg(null);
    try {
      const res = await api.saveDriveMapping(classFolderEdits, session.token);
      if (res.success) {
        setDriveActionMsg('✓ Saved school-to-folder mapping to configuration.');
        await loadData();
      } else {
        alert(res.message || 'Failed to save mapping.');
      }
    } catch (err: any) {
      alert(err.message || 'An error occurred saving mapping.');
    } finally {
      setDriveSaving(false);
    }
  };

  // Open Modal for Create or Change
  const openPasswordModal = (tabId: string, mode: 'create' | 'change', displayName?: string) => {
    const cl = classStats.find((c) => c.tabId === tabId);
    setModalMode(mode);
    setModalClassId(tabId);
    setModalClassName(displayName || cl?.displayName || tabId);
    setModalPassword('');
    setModalConfirmPassword('');
    setModalShowPassword(false);
    setModalError(null);
    setModalSuccess(null);
  };

  const closePasswordModal = () => {
    setModalMode(null);
    setModalClassId('');
    setModalClassName('');
    setModalPassword('');
    setModalConfirmPassword('');
    setModalError(null);
    setModalSuccess(null);
  };

  // Handle Create or Change Submit
  const handleModalPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setModalSuccess(null);

    if (!modalPassword || modalPassword.length < 4) {
      setModalError('Password must be at least 4 characters or digits.');
      return;
    }

    if (modalPassword !== modalConfirmPassword) {
      setModalError('Passwords do not match. Please enter the same password in both fields.');
      return;
    }

    setModalSubmitting(true);
    try {
      if (modalMode === 'create') {
        const res = await api.createTabPin(modalClassId, modalPassword.trim(), session.token);
        if (res.success) {
          setModalSuccess(`✓ Password created successfully for ${modalClassId}`);
          setTimeout(async () => {
            closePasswordModal();
            await loadData();
          }, 1200);
        } else {
          setModalError(res.message || res.error || 'Failed to create password.');
        }
      } else {
        // Change password
        const res = await api.changeTabPin(modalClassId, modalPassword.trim(), session.token);
        if (res.success) {
          setModalSuccess(`✓ Password updated successfully for ${modalClassId}`);
          setTimeout(async () => {
            closePasswordModal();
            await loadData();
          }, 1200);
        } else {
          setModalError(res.message || res.error || 'Failed to update password.');
        }
      }
    } catch (err: any) {
      setModalError(err.message || 'An error occurred.');
    } finally {
      setModalSubmitting(false);
    }
  };

  // Handle Reset Password
  const handleResetPassword = async (tabId: string) => {
    setResetSubmitting(true);
    try {
      const res = await api.resetTabPin(tabId, session.token);
      if (res.success) {
        setResetConfirmClassId(null);
        await loadData();
      } else {
        alert(res.message || 'Failed to reset password.');
      }
    } catch (err: any) {
      alert(err.message || 'Failed to reset password.');
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleUpdateAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPinMsg(null);
    setAdminPinError(null);

    if (!newAdminPin || newAdminPin.length < 6) {
      setAdminPinError('Admin Master PIN must be at least 6 digits/characters.');
      return;
    }

    try {
      const res = await api.changeAdminPin(newAdminPin.trim(), session.token);
      if (res.success) {
        setAdminPinMsg('✓ Master Admin PIN updated successfully.');
        setNewAdminPin('');
      } else {
        setAdminPinError(res.message || 'Failed to update admin PIN.');
      }
    } catch (err: any) {
      setAdminPinError(err.message || 'Failed to update admin PIN.');
    }
  };

  const handleResetDemoData = async (seedWithPins: boolean = false) => {
    const msg = seedWithPins
      ? 'Reset local demo database to 10 classes with pre-filled test passwords?'
      : 'Reset local demo database to factory defaults where all 10 classes have PASSWORD NOT CREATED?';

    if (confirm(msg)) {
      await LocalStorageBackend.getInstance().resetToDefaults(seedWithPins);
      setSetupResult(
        seedWithPins
          ? '✓ Database reset with 10 classes and test sample passwords.'
          : '✓ Database reset. All 10 classes are now in "PASSWORD NOT CREATED" state ready for Admin password creation.'
      );
      loadData();
    }
  };

  // Calculations
  const grandTotalStudents = classStats.reduce((acc, c) => acc + c.totalStudents, 0);
  const grandTotalUploaded = classStats.reduce((acc, c) => acc + c.uploadedPhotos, 0);
  const grandTotalMissing = grandTotalStudents - grandTotalUploaded;
  const overallPercentage = grandTotalStudents > 0 ? Math.round((grandTotalUploaded / grandTotalStudents) * 100) : 0;

  const totalClassesCount = classStats.length;
  const configuredCount = classStats.filter((c) => c.hasPin).length;
  const notCreatedCount = totalClassesCount - configuredCount;

  // Filtered classes for School Password Setup
  const filteredClasses = classStats.filter((c) => {
    const matchesSearch = 
      c.tabId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.displayName.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (passwordFilter === 'NOT_CREATED') return !c.hasPin;
    if (passwordFilter === 'CONFIGURED') return c.hasPin;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                  Admin Management Console
                </h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono font-bold border border-indigo-500/30">
                  Master Control
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Configure School Passwords, Google Drive Folder Mapping, and Realtime Audit Logs.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-admin-refresh"
              onClick={loadData}
              disabled={loading}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition flex items-center gap-1.5 text-xs font-semibold"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-400' : ''}`} />
              <span>Refresh Stats</span>
            </button>
          </div>
        </div>

        {/* Global Summary Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-800">
          <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-3">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Total Classes
            </span>
            <p className="text-xl font-bold text-white mt-1">10 Classes</p>
          </div>

          <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-3">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Total Students
            </span>
            <p className="text-xl font-bold text-white mt-1">{grandTotalStudents}</p>
          </div>

          <div className="bg-emerald-950/30 border border-emerald-900/40 rounded-2xl p-3">
            <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
              Photos Collected
            </span>
            <p className="text-xl font-bold text-emerald-300 mt-1">{grandTotalUploaded} ({overallPercentage}%)</p>
          </div>

          <div className="bg-amber-950/30 border border-amber-900/40 rounded-2xl p-3">
            <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
              Photos Pending
            </span>
            <p className="text-xl font-bold text-amber-300 mt-1">{grandTotalMissing}</p>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-900 border border-slate-800 rounded-2xl">
        <button
          type="button"
          id="btn-admin-tab-passwords"
          onClick={() => setActiveTab('passwords')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === 'passwords'
              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <KeyRound className="w-4 h-4 text-amber-300" />
          <span>School Password Setup</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
            notCreatedCount > 0 
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' 
              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
          }`}>
            {notCreatedCount > 0 ? `${notCreatedCount} Pending` : 'All Configured'}
          </span>
        </button>

        <button
          type="button"
          id="btn-admin-tab-drive"
          onClick={() => setActiveTab('drive')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === 'drive'
              ? 'bg-gradient-to-r from-blue-600 to-teal-600 text-white shadow-md shadow-blue-500/25'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <HardDrive className="w-4 h-4 text-teal-300" />
          <span>Google Drive Setup</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
            Connected
          </span>
        </button>

        <button
          type="button"
          id="btn-admin-tab-classes"
          onClick={() => setActiveTab('classes')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === 'classes'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <FolderTree className="w-4 h-4" />
          <span>Class Overview</span>
        </button>

        <button
          type="button"
          id="btn-admin-tab-audit"
          onClick={() => setActiveTab('audit')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === 'audit'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Audit Log History</span>
        </button>

        <button
          type="button"
          id="btn-admin-tab-setup"
          onClick={() => setActiveTab('setup')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === 'setup'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>System Setup Wizard</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* Tab Content 1: School Password Setup (Dedicated 10 Class Password Setup)   */}
      {/* ========================================================================= */}
      {activeTab === 'passwords' && (
        <div className="space-y-6">
          {/* Section Header & Counters */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <KeyRound className="w-6 h-6 text-amber-400" />
                  <h3 className="text-lg sm:text-xl font-bold text-white">
                    School-wise Password Management
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  Create individual passwords for each of the 10 schools/classes. Passwords are saved as SHA-256 hashes and protected against plain text exposure.
                </p>
              </div>

              {/* Password Status Stats Pills */}
              <div className="flex items-center gap-3">
                <div className="px-3.5 py-2 rounded-xl bg-emerald-950/40 border border-emerald-800/40 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <div>
                    <span className="text-[10px] text-emerald-400 font-semibold uppercase">Configured</span>
                    <p className="text-sm font-bold text-emerald-300">{configuredCount} / 10</p>
                  </div>
                </div>

                <div className="px-3.5 py-2 rounded-xl bg-amber-950/40 border border-amber-800/40 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <div>
                    <span className="text-[10px] text-amber-400 font-semibold uppercase">Not Created</span>
                    <p className="text-sm font-bold text-amber-300">{notCreatedCount} / 10</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4">
              {/* Filter Tabs */}
              <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setPasswordFilter('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    passwordFilter === 'ALL'
                      ? 'bg-slate-800 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  All ({totalClassesCount})
                </button>
                <button
                  type="button"
                  onClick={() => setPasswordFilter('NOT_CREATED')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
                    passwordFilter === 'NOT_CREATED'
                      ? 'bg-amber-950/80 text-amber-300 border border-amber-800/60 shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>Not Created</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300">
                    {notCreatedCount}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPasswordFilter('CONFIGURED')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
                    passwordFilter === 'CONFIGURED'
                      ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>Configured</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300">
                    {configuredCount}
                  </span>
                </button>
              </div>

              {/* Search */}
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search class..."
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl pl-9 pr-4 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-600"
                />
              </div>
            </div>

            {/* School Password Setup Cards List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-5">
              {filteredClasses.map((c) => {
                const isConfigured = c.hasPin;

                return (
                  <div
                    key={c.tabId}
                    className={`rounded-2xl p-4 border transition flex flex-col justify-between ${
                      isConfigured
                        ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        : 'bg-amber-950/10 border-amber-900/30 hover:border-amber-700/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-500/30">
                            {c.tabId}
                          </span>
                          <div>
                            <h4 className="font-bold text-white text-sm">{c.displayName}</h4>
                            <span className="text-[11px] text-slate-500 font-mono">
                              {c.driveFolderId ? `Folder: ${c.driveFolderId.slice(0, 14)}...` : 'Folder: Connected'}
                            </span>
                          </div>
                        </div>

                        {/* Status Badge */}
                        {isConfigured ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-800/40">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            <span>✓ Configured</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-950/80 text-amber-400 border border-amber-800/40 animate-pulse">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                            <span>⚠ Not Created</span>
                          </span>
                        )}
                      </div>

                      <div className="mt-3 p-2 rounded-xl bg-slate-900/80 border border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                        <span>Students Enrolled: <strong className="text-slate-200">{c.totalStudents}</strong></span>
                        <span>Photos: <strong className="text-emerald-400">{c.uploadedPhotos}</strong></span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-4 pt-3 border-t border-slate-800/70 flex items-center justify-end gap-2">
                      {!isConfigured ? (
                        <button
                          type="button"
                          id={`btn-create-password-${c.tabId}`}
                          onClick={() => openPasswordModal(c.tabId, 'create', c.displayName)}
                          className="w-full sm:w-auto px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition flex items-center justify-center gap-1.5"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>CREATE PASSWORD</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            id={`btn-reset-password-${c.tabId}`}
                            onClick={() => setResetConfirmClassId(c.tabId)}
                            className="px-3 py-1.5 bg-slate-800 hover:bg-rose-950/60 hover:text-rose-300 text-slate-400 hover:border-rose-800/60 border border-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>RESET</span>
                          </button>

                          <button
                            type="button"
                            id={`btn-change-password-${c.tabId}`}
                            onClick={() => openPasswordModal(c.tabId, 'change', c.displayName)}
                            className="px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/30 rounded-xl text-xs font-semibold transition flex items-center gap-1"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>CHANGE PASSWORD</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {filteredClasses.length === 0 && (
                <div className="col-span-2 text-center py-10 bg-slate-950/40 rounded-2xl border border-slate-800 text-slate-500 text-sm">
                  No classes matching filter '{passwordFilter}'
                </div>
              )}
            </div>
          </div>

          {/* Master Admin PIN Management Box */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Master Admin PIN</h3>
                <p className="text-xs text-slate-400">Manage credentials for the master Admin Panel</p>
              </div>
            </div>

            <form onSubmit={handleUpdateAdminPin} className="max-w-md space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  New Admin Master PIN (Min 6 chars)
                </label>
                <input
                  type="password"
                  value={newAdminPin}
                  onChange={(e) => setNewAdminPin(e.target.value)}
                  placeholder="Enter new Master PIN"
                  className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-2 text-sm font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              {adminPinMsg && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-800/60 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{adminPinMsg}</span>
                </div>
              )}

              {adminPinError && (
                <div className="p-3 bg-rose-950/60 border border-rose-800/60 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{adminPinError}</span>
                </div>
              )}

              <button
                type="submit"
                className="py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-500/20 transition flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>Save New Admin PIN</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Tab Content 2: Google Drive Integration & School Folder Mapping            */}
      {/* ========================================================================= */}
      {activeTab === 'drive' && (
        <div className="space-y-6">
          {/* Drive Root Configuration Box */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-teal-500/20 text-teal-400 border border-teal-500/30 flex items-center justify-center">
                  <HardDrive className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <span>Google Drive Root Folder Integration</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 font-bold border border-teal-500/30">
                      DriveApp Sync
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Configure the main Google Drive Root folder where all school photos and class subfolders are organized.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  id="btn-create-root-folder"
                  onClick={handleCreateRootFolder}
                  disabled={driveSaving}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow"
                >
                  <FolderPlus className="w-4 h-4 text-teal-400" />
                  <span>Create Photo Root Folder</span>
                </button>
              </div>
            </div>

            {/* Root Folder Input & Test */}
            <form onSubmit={handleSaveRootDriveFolder} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  Google Drive Root Folder ID
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={rootFolderInput}
                    onChange={(e) => setRootFolderInput(e.target.value)}
                    placeholder="Enter Drive Folder ID (e.g. 1DrV_Root_Archive_Photos)"
                    className="flex-1 bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs sm:text-sm font-mono focus:ring-2 focus:ring-teal-500 outline-none"
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      id="btn-test-drive-connection"
                      onClick={handleTestDriveConnection}
                      disabled={driveTesting}
                      className="px-4 py-2.5 bg-teal-600/20 hover:bg-teal-600 text-teal-300 hover:text-white border border-teal-500/30 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                    >
                      <FolderSync className={`w-4 h-4 ${driveTesting ? 'animate-spin' : ''}`} />
                      <span>{driveTesting ? 'Testing...' : 'Test Connection'}</span>
                    </button>

                    <button
                      type="submit"
                      disabled={driveSaving}
                      className="px-4 py-2.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-teal-500/20"
                    >
                      <Save className="w-4 h-4" />
                      <span>Save Folder</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Test Connection Result */}
              {driveTestResult && (
                <div className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 animate-in fade-in ${
                  driveTestResult.connected
                    ? 'bg-emerald-950/70 border-emerald-800/60 text-emerald-200'
                    : 'bg-rose-950/70 border-rose-800/60 text-rose-200'
                }`}>
                  {driveTestResult.connected ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold">
                      {driveTestResult.connected ? 'Drive Connection Verified' : 'Connection Failed'}
                    </div>
                    <div>{driveTestResult.message}</div>
                    {driveTestResult.folderName && (
                      <div className="mt-1 font-mono text-[11px] text-teal-300">
                        Folder Name: {driveTestResult.folderName} (ID: {driveTestResult.folderId})
                      </div>
                    )}
                  </div>
                </div>
              )}

              {driveActionMsg && (
                <div className="p-3 bg-teal-950/60 border border-teal-800/60 rounded-xl text-xs text-teal-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                  <span>{driveActionMsg}</span>
                </div>
              )}
            </form>
          </div>

          {/* School-wise Folder Mapping List */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <FolderTree className="w-5 h-5 text-indigo-400" />
                  <span>School-wise Google Drive Folder Mapping</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Each school or class has a dedicated subfolder ID. Photos taken for a school are automatically saved into that school's folder.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  id="btn-auto-create-school-folders"
                  onClick={handleAutoCreateSchoolFolders}
                  disabled={driveSaving}
                  className="px-3.5 py-2 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-xl text-xs font-semibold transition flex items-center gap-1.5"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Auto-Create 10 Class Folders</span>
                </button>

                <button
                  type="button"
                  id="btn-save-class-mappings"
                  onClick={handleSaveClassFolderMapping}
                  disabled={driveSaving}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-blue-500/20"
                >
                  <Save className="w-4 h-4" />
                  <span>Save All Mappings</span>
                </button>
              </div>
            </div>

            {/* School Folders Mapping Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono text-[11px] border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-3">School / Tab</th>
                    <th className="py-3 px-3">Class Name</th>
                    <th className="py-3 px-3">Google Drive Folder ID</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {classStats.map((c) => {
                    const currentVal = classFolderEdits[c.tabId] ?? (c.driveFolderId || '');
                    const isMapped = !!(currentVal && currentVal.trim() !== '');

                    return (
                      <tr key={c.tabId} className="hover:bg-slate-950/40 transition">
                        <td className="py-3 px-3 font-mono font-bold text-blue-300">
                          <span className="px-2 py-0.5 rounded bg-blue-500/20 border border-blue-500/30">
                            {c.tabId}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-200 font-semibold">
                          {c.displayName}
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="text"
                            value={currentVal}
                            onChange={(e) => {
                              setClassFolderEdits({
                                ...classFolderEdits,
                                [c.tabId]: e.target.value,
                              });
                            }}
                            placeholder={`e.g. 1DrV_Fldr_${c.tabId}`}
                            className="w-full bg-slate-950 border border-slate-700 text-white rounded-lg px-3 py-1.5 font-mono text-xs focus:ring-1 focus:ring-teal-500 outline-none"
                          />
                        </td>
                        <td className="py-3 px-3">
                          {isMapped ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-800/40">
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                              <span>Mapped</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-950/80 text-amber-400 border border-amber-800/40">
                              <Unlink className="w-3 h-3 text-amber-400" />
                              <span>Not Mapped</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setClassFolderEdits({
                                ...classFolderEdits,
                                [c.tabId]: `1DrV_Fldr_${c.tabId}_${Math.random().toString(36).substring(2, 6)}`,
                              });
                            }}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] transition border border-slate-700"
                          >
                            Gen ID
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Tab Content 3: Class Overview (10 Tabs with Password Status)              */}
      {/* ========================================================================= */}
      {activeTab === 'classes' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {classStats.map((c) => {
              const pct = c.totalStudents > 0 ? Math.round((c.uploadedPhotos / c.totalStudents) * 100) : 0;
              const isConfigured = c.hasPin;

              return (
                <div
                  key={c.tabId}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-md flex flex-col justify-between hover:border-slate-700 transition"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm px-2.5 py-0.5 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/30">
                          {c.tabId}
                        </span>
                        <h3 className="font-bold text-white text-sm">{c.displayName}</h3>
                      </div>

                      <div className="flex items-center gap-2">
                        {isConfigured ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-800/40">
                            ✓ Password Configured
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-950/80 text-amber-400 border border-amber-800/40">
                            ⚠ Password Not Created
                          </span>
                        )}
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                          {pct}% Ready
                        </span>
                      </div>
                    </div>

                    {/* Counts */}
                    <div className="grid grid-cols-3 gap-2 mt-3 p-2.5 bg-slate-950 rounded-xl border border-slate-800/80 text-center">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase">Total</span>
                        <p className="text-sm font-bold text-slate-200">{c.totalStudents}</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-emerald-500 uppercase">Uploaded</span>
                        <p className="text-sm font-bold text-emerald-400">{c.uploadedPhotos}</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-amber-500 uppercase">Missing</span>
                        <p className="text-sm font-bold text-amber-400">{c.missingPhotos}</p>
                      </div>
                    </div>

                    {/* Progress */}
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-3">
                      <div
                        className="h-full bg-blue-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 pt-3 border-t border-slate-800/70 flex items-center justify-between gap-2">
                    {!isConfigured ? (
                      <button
                        type="button"
                        onClick={() => openPasswordModal(c.tabId, 'create', c.displayName)}
                        className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-black rounded-lg text-xs font-bold transition flex items-center gap-1 border border-amber-500/30"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>CREATE PASSWORD</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPasswordModal(c.tabId, 'change', c.displayName)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium transition flex items-center gap-1 border border-slate-700"
                        >
                          <KeyRound className="w-3 h-3 text-indigo-400" />
                          <span>Change</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setResetConfirmClassId(c.tabId)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-rose-950/50 hover:text-rose-300 text-slate-400 rounded-lg text-xs font-medium transition flex items-center gap-1 border border-slate-700"
                        >
                          <RotateCcw className="w-3 h-3 text-rose-400" />
                          <span>Reset</span>
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectClassToManage(c.tabId)}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1 shadow-md shadow-blue-500/20"
                    >
                      <span>Open Photos</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Tab Content 4: Audit Log History                                          */}
      {/* ========================================================================= */}
      {activeTab === 'audit' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <History className="w-5 h-5 text-indigo-400" />
                <span>Audit & Security Event Log</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Immutable logs of password creation, changes, resets, logins, Google Drive mapping, and photo uploads.
              </p>
            </div>
            <span className="text-xs text-slate-500 font-mono">
              Showing {auditLogs.length} events
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 uppercase font-mono text-[11px] border-b border-slate-800">
                <tr>
                  <th className="py-3 px-3">Timestamp</th>
                  <th className="py-3 px-3">Tab / Class</th>
                  <th className="py-3 px-3">Actor / Roll</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-950/40 transition">
                    <td className="py-3 px-3 text-slate-400 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}{' '}
                      <span className="text-[10px] text-slate-500 block">
                        {new Date(log.timestamp).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-blue-300 font-bold border border-slate-700">
                        {log.tab}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-300">
                      {log.studentName || log.roll}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        log.action === 'PASSWORD_CREATED'
                          ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                          : log.action === 'PASSWORD_CHANGED' || log.action === 'PIN_CHANGED'
                          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                          : log.action === 'PASSWORD_RESET'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          : log.action === 'DRIVE_SETTINGS_CHANGED' || log.action === 'DRIVE_MAPPING_CHANGED'
                          ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                          : log.action === 'LOGIN'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-800 text-slate-300'
                      }`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        log.status === 'SUCCESS'
                          ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/40'
                          : 'bg-rose-950/80 text-rose-400 border border-rose-800/40'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-400 max-w-xs truncate">
                      {log.details || '-'}
                    </td>
                  </tr>
                ))}

                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No audit log records found yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Tab Content 5: System Setup & Reset Wizard                                */}
      {/* ========================================================================= */}
      {activeTab === 'setup' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-6">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-indigo-400" />
              <span>System Initializer & Database Reset</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Utilities for local testing, factory reset, and Google Apps Script schema validation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Factory Reset: All Passwords Not Created */}
            <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 flex flex-col justify-between">
              <div>
                <h4 className="font-bold text-white text-sm flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-amber-400" />
                  <span>Factory Reset (Passwords Not Created)</span>
                </h4>
                <p className="text-xs text-slate-400 mt-2">
                  Resets the database so that all 10 schools are initialized in <strong>"PASSWORD NOT CREATED"</strong> state, exactly matching production initial state.
                </p>
              </div>
              <button
                type="button"
                id="btn-factory-reset"
                onClick={() => handleResetDemoData(false)}
                className="mt-4 w-full py-2.5 px-4 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold shadow transition flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset to Factory (Passwords Not Created)</span>
              </button>
            </div>

            {/* Test Reset: Seed with Demo PINs */}
            <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 flex flex-col justify-between">
              <div>
                <h4 className="font-bold text-white text-sm flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-400" />
                  <span>Seed Demo Passwords (Testing)</span>
                </h4>
                <p className="text-xs text-slate-400 mt-2">
                  Populates the 10 classes with pre-configured demo test passwords (1234) for quick interactive testing.
                </p>
              </div>
              <button
                type="button"
                id="btn-demo-seed-reset"
                onClick={() => handleResetDemoData(true)}
                className="mt-4 w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold shadow transition flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-blue-400" />
                <span>Seed Demo Test Passwords</span>
              </button>
            </div>
          </div>

          {setupResult && (
            <div className="p-4 bg-emerald-950/60 border border-emerald-800/60 rounded-2xl text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{setupResult}</span>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: Create or Change Password Modal                                    */}
      {/* ========================================================================= */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl relative">
            <button
              type="button"
              onClick={closePasswordModal}
              className="absolute top-5 right-5 p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="flex items-center gap-3 mb-5">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border shadow-lg ${
                modalMode === 'create'
                  ? 'bg-blue-500/20 text-blue-400 border-blue-500/30 shadow-blue-500/20'
                  : 'bg-purple-500/20 text-purple-400 border-purple-500/30 shadow-purple-500/20'
              }`}>
                <KeyRound className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  {modalMode === 'create' ? 'Create School Password' : 'Change School Password'}
                </h3>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold border border-blue-500/30">
                    {modalClassId}
                  </span>
                  <span className="text-xs text-slate-400">{modalClassName}</span>
                </div>
              </div>
            </div>

            {/* Password Form */}
            <form onSubmit={handleModalPasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  {modalMode === 'create' ? 'Enter New Password' : 'New Password'} (Min 4 chars)
                </label>
                <div className="relative">
                  <input
                    type={modalShowPassword ? 'text' : 'password'}
                    value={modalPassword}
                    onChange={(e) => setModalPassword(e.target.value)}
                    placeholder="Enter password (e.g. 5555)"
                    autoFocus
                    required
                    className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm font-mono tracking-wider focus:ring-2 focus:ring-blue-500 outline-none pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setModalShowPassword(!modalShowPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1"
                  >
                    {modalShowPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type={modalShowPassword ? 'text' : 'password'}
                  value={modalConfirmPassword}
                  onChange={(e) => setModalConfirmPassword(e.target.value)}
                  placeholder="Re-enter password to confirm"
                  required
                  className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm font-mono tracking-wider focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              {/* Password Hints */}
              <div className="text-[11px] text-slate-500 space-y-1 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <div className="flex items-center gap-1.5">
                  <Check className={`w-3.5 h-3.5 ${modalPassword.length >= 4 ? 'text-emerald-400' : 'text-slate-600'}`} />
                  <span>Minimum 4 characters/digits</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check className={`w-3.5 h-3.5 ${modalPassword && modalPassword === modalConfirmPassword ? 'text-emerald-400' : 'text-slate-600'}`} />
                  <span>Passwords match</span>
                </div>
              </div>

              {modalSuccess && (
                <div className="p-3 bg-emerald-950/80 border border-emerald-800/80 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{modalSuccess}</span>
                </div>
              )}

              {modalError && (
                <div className="p-3 bg-rose-950/80 border border-rose-800/80 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closePasswordModal}
                  disabled={modalSubmitting}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  id="btn-modal-submit-password"
                  disabled={modalSubmitting}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/25 transition flex items-center gap-2 disabled:opacity-50"
                >
                  {modalSubmitting ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>{modalMode === 'create' ? 'Create Password' : 'Save New Password'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: Reset Password Confirmation                                       */}
      {/* ========================================================================= */}
      {resetConfirmClassId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl relative">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center shadow-lg shadow-rose-500/20">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  Reset School Password?
                </h3>
                <span className="font-mono text-xs text-rose-300 font-bold">
                  Target: {resetConfirmClassId}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              Are you sure you want to reset the password for <strong className="text-white font-mono">{resetConfirmClassId}</strong>?
              <br /><br />
              This will clear the current password hash. The status will return to <strong className="text-amber-400">"⚠ Not Created"</strong>, and staff will not be able to log in until a new password is created.
            </p>

            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setResetConfirmClassId(null)}
                disabled={resetSubmitting}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
              >
                Cancel
              </button>

              <button
                type="button"
                id="btn-confirm-reset-password"
                onClick={() => handleResetPassword(resetConfirmClassId)}
                disabled={resetSubmitting}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-500/25 transition flex items-center gap-2 disabled:opacity-50"
              >
                {resetSubmitting ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    <span>Yes, Reset Password</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
