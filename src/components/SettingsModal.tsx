import React, { useState } from 'react';
import { 
  X, 
  Settings, 
  Radio, 
  Check, 
  Copy, 
  ExternalLink, 
  Code, 
  FileSpreadsheet, 
  HardDrive, 
  Download, 
  AlertCircle, 
  CheckCircle2,
  RefreshCw,
  BookOpen
} from 'lucide-react';
import { AppConfig } from '../types';
import { saveStoredAppConfig } from '../services/api';
import { api } from '../services/api';

interface SettingsModalProps {
  config: AppConfig;
  isOpen: boolean;
  onClose: () => void;
  onConfigUpdated: (newConfig: AppConfig) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  config,
  isOpen,
  onClose,
  onConfigUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<'connection' | 'code' | 'guide'>('connection');
  const [scriptUrl, setScriptUrl] = useState<string>(config.scriptUrl || '');
  const [isLiveMode, setIsLiveMode] = useState<boolean>(config.isLiveMode);
  const [testingPing, setTestingPing] = useState<boolean>(false);
  const [pingResult, setPingResult] = useState<{ success: boolean; message: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleSaveConnection = () => {
    const updated: AppConfig = {
      ...config,
      scriptUrl: scriptUrl.trim(),
      isLiveMode: isLiveMode,
    };
    saveStoredAppConfig(updated);
    onConfigUpdated(updated);
  };

  const handleTestConnection = async () => {
    handleSaveConnection();
    setTestingPing(true);
    setPingResult(null);

    try {
      const res = await api.pingBackend();
      setPingResult({
        success: res.success,
        message: res.message || (res.success ? 'Backend is connected and responding.' : 'Connection test failed.'),
      });
    } catch (err: any) {
      setPingResult({
        success: false,
        message: err.message || 'Connection test failed.',
      });
    } finally {
      setTestingPing(false);
    }
  };

  const sampleAppsScriptCode = `/**
 * Student Photo Management System - Google Apps Script Backend (Production)
 * Paste this in Extensions > Apps Script of your Google Sheet.
 * (Full code is located in google-apps-script/Code.gs in the repository)
 */

function doGet(e) {
  var p = (e && e.parameter && e.parameter.p) ? e.parameter.p : null;
  if (p) {
    // Resolves short token to Drive image stream
    var file = getDriveFileByToken(p);
    if (file) {
      var blob = file.getBlob();
      return HtmlService.createHtmlOutput(
        '<img src="data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) + '" />'
      );
    }
  }
  if (e && e.parameter && e.parameter.action === 'ping') {
    return ContentService.createTextOutput(JSON.stringify({ success: true, message: 'Google Apps Script Backend Active' })).setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput('Student Photo API Running');
}

function doPost(e) {
  var payload = JSON.parse(e.postData.contents);
  // Full routing for login, uploadPhoto, getStudents, PIN updates, and LockService
  // See google-apps-script/Code.gs for full production code.
}`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(sampleAppsScriptCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleExportData = () => {
    const backup = {
      config: localStorage.getItem('gapp_config_v1'),
      students: localStorage.getItem('gapp_students_v1'),
      photos: localStorage.getItem('gapp_drive_photos_v1'),
      logs: localStorage.getItem('gapp_audit_logs_v1'),
      exportedAt: new Date().toISOString(),
    };
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backup, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `student_photo_app_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-sm animate-in fade-in">
      <div 
        id="settings-modal"
        className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh] text-white"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Settings & Google Apps Script Setup</h3>
              <p className="text-xs text-slate-400">Configure real Google Sheets & Drive API endpoint</p>
            </div>
          </div>

          <button
            type="button"
            id="btn-close-settings"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-1 px-6 pt-3 bg-slate-950 border-b border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('connection')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-t-xl text-xs font-bold border-b-2 transition ${
              activeTab === 'connection'
                ? 'border-blue-500 text-blue-400 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Connection & URL</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('code')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-t-xl text-xs font-bold border-b-2 transition ${
              activeTab === 'code'
                ? 'border-blue-500 text-blue-400 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code className="w-3.5 h-3.5" />
            <span>Apps Script Code</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('guide')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-t-xl text-xs font-bold border-b-2 transition ${
              activeTab === 'guide'
                ? 'border-blue-500 text-blue-400 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Deploy Guide</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {activeTab === 'connection' && (
            <div className="space-y-4">
              {/* Mode switch */}
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <span>Live Google Apps Script Mode</span>
                    {isLiveMode ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        LIVE ACTIVE
                      </span>
                    ) : (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        LOCAL SIMULATOR ACTIVE
                      </span>
                    )}
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {isLiveMode
                      ? 'App connects directly to your real Google Spreadsheet and Google Drive via Web App URL.'
                      : 'App runs in fast, zero-configuration local simulator with 10 sample classes.'}
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isLiveMode}
                    onChange={(e) => setIsLiveMode(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              {/* URL Input */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Google Apps Script Web App URL
                </label>
                <input
                  type="url"
                  value={scriptUrl}
                  onChange={(e) => setScriptUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-mono focus:ring-2 focus:ring-blue-500 outline-none"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Copy from Google Apps Script → Deploy → New deployment → Web app (Who has access: Anyone).
                </span>
              </div>

              {/* Ping Result message */}
              {pingResult && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                    pingResult.success
                      ? 'bg-emerald-950/60 border border-emerald-800/60 text-emerald-300'
                      : 'bg-rose-950/60 border border-rose-800/60 text-rose-300'
                  }`}
                >
                  {pingResult.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{pingResult.message}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  id="btn-test-connection"
                  onClick={handleTestConnection}
                  disabled={testingPing}
                  className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold border border-slate-700 transition flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${testingPing ? 'animate-spin text-blue-400' : ''}`} />
                  <span>Test Connection (Ping)</span>
                </button>

                <button
                  type="button"
                  id="btn-save-settings"
                  onClick={() => {
                    handleSaveConnection();
                    onClose();
                  }}
                  className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Apply & Save</span>
                </button>
              </div>

              {/* Backup & Export */}
              <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>Local Dataset Backup:</span>
                <button
                  type="button"
                  onClick={handleExportData}
                  className="text-blue-400 hover:underline flex items-center gap-1 text-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON Backup</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'code' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Full backend code is available in <code>google-apps-script/Code.gs</code>:</span>
                <button
                  type="button"
                  id="btn-copy-apps-script-code"
                  onClick={handleCopyCode}
                  className="flex items-center gap-1 text-xs px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg border border-slate-700 transition"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copied!' : 'Copy Code'}</span>
                </button>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 font-mono text-[11px] text-slate-300 overflow-x-auto max-h-60 leading-relaxed">
                <pre>{sampleAppsScriptCode}</pre>
              </div>

              <p className="text-[11px] text-slate-400">
                💡 Tip: Paste the entire <code>Code.gs</code> file into your Google Sheet's Apps Script editor and run <code>setupInitialSystem()</code> once.
              </p>
            </div>
          )}

          {activeTab === 'guide' && (
            <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
              <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
                <h4 className="font-bold text-white text-sm">বাংলা সেটআপ নির্দেশিকা:</h4>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                  <li>Google Spreadsheet তৈরি করুন এবং <strong>Extensions &gt; Apps Script</strong> এ যান।</li>
                  <li><code>google-apps-script/Code.gs</code> এর পুরো কোড পেস্ট করুন এবং Save করুন।</li>
                  <li><code>setupInitialSystem()</code> ফাংশন রান করে পারমিশন Allow দিন।</li>
                  <li><strong>Deploy &gt; New deployment &gt; Web app</strong> (Who has access: Anyone) সিলেক্ট করে Deploy করুন।</li>
                  <li>প্রাপ্ত URL টি এই Settings প্যানেলে পেস্ট করে Live Mode চালু করুন।</li>
                </ol>
              </div>

              <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
                <h4 className="font-bold text-white text-sm">English Setup Steps:</h4>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                  <li>Create a new Google Sheet and open <strong>Extensions &gt; Apps Script</strong>.</li>
                  <li>Paste the code from <code>google-apps-script/Code.gs</code> and click Save.</li>
                  <li>Run the function <code>setupInitialSystem()</code> and authorize Drive & Sheets scopes.</li>
                  <li>Click <strong>Deploy &gt; New deployment</strong>, select <strong>Web app</strong>, set <em>Who has access</em> to <strong>Anyone</strong>.</li>
                  <li>Copy your Web app URL and paste it into the Connection tab above.</li>
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
