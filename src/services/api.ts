import { Student, ClassTabInfo, AuditLogEntry, ApiResponse, AppConfig, DriveSettings, DriveTestResult } from '../types';
import { LocalStorageBackend } from './localStorageBackend';
import { formatPhotoFileName } from './crypto';

const CONFIG_KEY = 'gapp_user_config_v1';

export function getStoredAppConfig(): AppConfig {
  const saved = localStorage.getItem(CONFIG_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // ignore
    }
  }
  return {
    scriptUrl: '',
    spreadsheetId: '',
    driveRootFolderId: '',
    isLiveMode: false,
  };
}

export function saveStoredAppConfig(config: AppConfig) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

class ApiService {
  private localBackend = LocalStorageBackend.getInstance();

  private getConfig(): AppConfig {
    return getStoredAppConfig();
  }

  // Generic fetch wrapper for Google Apps Script Web App
  private async callGasApi<T>(action: string, payload: Record<string, any> = {}): Promise<ApiResponse<T>> {
    const config = this.getConfig();
    if (!config.scriptUrl || !config.isLiveMode) {
      throw new Error('Live mode is not configured.');
    }

    try {
      const response = await fetch(config.scriptUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8', // GAS handles text/plain without CORS preflight issues
        },
        body: JSON.stringify({
          action,
          ...payload,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}: ${response.statusText}`);
      }

      const jsonResult = await response.json();
      return jsonResult;
    } catch (err: any) {
      console.error(`[GAS API Error] action=${action}:`, err);
      // If network fails or Web App is invalid/inactive, provide clear action and fallback
      return {
        success: false,
        error: 'NETWORK_OR_SCRIPT_ERROR',
        message: 'Google Apps Script Web App-এ কানেক্ট করা যাচ্ছে না। দয়া করে নিশ্চিত করুন Web App Deploy-তে "Who has access: Anyone" দেওয়া আছে, অথবা Settings থেকে Local Simulator মোড চালু করুন।',
      };
    }
  }

  // --- Auth API ---
  public async login(tabId: string, pin: string): Promise<ApiResponse<{ token: string; classTab: string; displayName: string; expiresAt: number }>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('login', { tabId, pin });
    }
    return this.localBackend.login(tabId, pin);
  }

  public async adminLogin(pin: string): Promise<ApiResponse<{ token: string; role: 'admin'; expiresAt: number }>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('adminLogin', { pin });
    }
    return this.localBackend.adminLogin(pin);
  }

  public async logout(sessionToken: string): Promise<ApiResponse<boolean>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('logout', { sessionToken });
    }
    return this.localBackend.logout(sessionToken);
  }

  // --- Students API ---
  public async getStudents(tabId: string, sessionToken: string): Promise<ApiResponse<Student[]>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('getStudents', { tabId, sessionToken });
    }
    // Verify session
    const auth = this.localBackend.verifySession(sessionToken, tabId);
    if (!auth.valid) {
      return { success: false, error: auth.error, message: 'Session expired or unauthorized.' };
    }
    return this.localBackend.getStudents(tabId);
  }

  // --- Photo Upload API ---
  public async uploadPhoto(
    tabId: string,
    roll: string | number,
    studentName: string,
    imageBase64: string,
    sessionToken: string
  ): Promise<ApiResponse<{ photoToken: string; shortUrl: string; student: Student }>> {
    const config = this.getConfig();
    const fileName = formatPhotoFileName(tabId, roll, studentName);

    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('uploadPhoto', {
        tabId,
        roll,
        studentName,
        imageBase64,
        fileName,
        sessionToken,
      });
    }

    const auth = this.localBackend.verifySession(sessionToken, tabId);
    if (!auth.valid) {
      return { success: false, error: auth.error, message: 'Session expired or unauthorized.' };
    }

    return this.localBackend.uploadPhoto(tabId, roll, imageBase64, fileName);
  }

  // --- Delete Photo API ---
  public async deletePhoto(tabId: string, roll: string | number, sessionToken: string): Promise<ApiResponse<boolean>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('deletePhoto', { tabId, roll, sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken, tabId);
    if (!auth.valid) {
      return { success: false, error: auth.error, message: 'Session expired or unauthorized.' };
    }

    return this.localBackend.deletePhoto(tabId, roll);
  }

  // --- Add or Update Student API ---
  public async addOrUpdateStudent(
    tabId: string,
    studentData: { roll: string | number; name: string },
    sessionToken: string
  ): Promise<ApiResponse<Student>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('addOrUpdateStudent', { tabId, studentData, sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken, tabId);
    if (!auth.valid) {
      return { success: false, error: auth.error, message: 'Session expired or unauthorized.' };
    }

    return this.localBackend.addOrUpdateStudent(tabId, studentData);
  }

  // --- Admin Dashboard Stats API ---
  public async getDashboardStats(sessionToken: string): Promise<ApiResponse<ClassTabInfo[]>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('getDashboardStats', { sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid) {
      return { success: false, error: auth.error, message: 'Session expired or unauthorized.' };
    }

    return this.localBackend.getDashboardStats();
  }

  // --- Create Tab PIN / Password ---
  public async createTabPin(tabId: string, newPin: string, sessionToken: string): Promise<ApiResponse<boolean>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('createTabPin', { tabId, newPin, sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid || auth.role !== 'admin') {
      return { success: false, error: 'UNAUTHORIZED', message: 'Only admin can create school password.' };
    }

    return this.localBackend.createTabPin(tabId, newPin);
  }

  // --- Change Tab PIN ---
  public async changeTabPin(tabId: string, newPin: string, sessionToken: string): Promise<ApiResponse<boolean>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('changeTabPin', { tabId, newPin, sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid || auth.role !== 'admin') {
      return { success: false, error: 'UNAUTHORIZED', message: 'Only admin can change school password.' };
    }

    return this.localBackend.changeTabPin(tabId, newPin);
  }

  // --- Reset Tab PIN / Password ---
  public async resetTabPin(tabId: string, sessionToken: string): Promise<ApiResponse<boolean>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('resetTabPin', { tabId, sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid || auth.role !== 'admin') {
      return { success: false, error: 'UNAUTHORIZED', message: 'Only admin can reset school password.' };
    }

    return this.localBackend.resetTabPin(tabId);
  }

  // --- Change Admin PIN ---
  public async changeAdminPin(newPin: string, sessionToken: string): Promise<ApiResponse<boolean>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('changeAdminPin', { newPin, sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid || auth.role !== 'admin') {
      return { success: false, error: 'UNAUTHORIZED', message: 'Only admin can change master PIN.' };
    }

    return this.localBackend.changeAdminPin(newPin);
  }

  // --- Google Drive Setup & Test APIs ---
  public async testDriveConnection(folderId: string, sessionToken: string): Promise<ApiResponse<DriveTestResult>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('testDriveConnection', { folderId, sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid || auth.role !== 'admin') {
      return { success: false, error: 'UNAUTHORIZED', message: 'Admin access required.' };
    }

    return this.localBackend.testDriveConnection(folderId);
  }

  public async saveDriveSettings(rootFolderId: string, rootFolderName: string, sessionToken: string): Promise<ApiResponse<boolean>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('saveDriveSettings', { rootFolderId, rootFolderName, sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid || auth.role !== 'admin') {
      return { success: false, error: 'UNAUTHORIZED', message: 'Admin access required.' };
    }

    return this.localBackend.saveDriveSettings(rootFolderId, rootFolderName);
  }

  public async createDriveFolder(folderName: string, sessionToken: string): Promise<ApiResponse<{ folderId: string; folderName: string }>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('createDriveFolder', { folderName, sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid || auth.role !== 'admin') {
      return { success: false, error: 'UNAUTHORIZED', message: 'Admin access required.' };
    }

    return this.localBackend.createDriveFolder(folderName);
  }

  public async createSchoolFolders(rootFolderId: string, sessionToken: string): Promise<ApiResponse<Record<string, string>>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('createSchoolFolders', { rootFolderId, sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid || auth.role !== 'admin') {
      return { success: false, error: 'UNAUTHORIZED', message: 'Admin access required.' };
    }

    return this.localBackend.createSchoolFolders(rootFolderId);
  }

  public async saveDriveMapping(classMappings: Record<string, string>, sessionToken: string): Promise<ApiResponse<boolean>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('saveDriveMapping', { classMappings, sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid || auth.role !== 'admin') {
      return { success: false, error: 'UNAUTHORIZED', message: 'Admin access required.' };
    }

    return this.localBackend.saveDriveMapping(classMappings);
  }

  public async getDriveSettings(sessionToken: string): Promise<ApiResponse<DriveSettings>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('getDriveSettings', { sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid || auth.role !== 'admin') {
      return { success: false, error: 'UNAUTHORIZED', message: 'Admin access required.' };
    }

    return this.localBackend.getDriveSettings();
  }

  public async setupSpreadsheet(sessionToken: string): Promise<ApiResponse<boolean>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('setupSpreadsheet', { sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid || auth.role !== 'admin') {
      return { success: false, error: 'UNAUTHORIZED', message: 'Admin access required.' };
    }

    await this.localBackend.resetToDefaults(false);
    return { success: true, message: 'Simulation database setup complete.' };
  }

  // --- Audit Logs ---
  public async getAuditLogs(sessionToken: string): Promise<ApiResponse<AuditLogEntry[]>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return this.callGasApi('getAuditLogs', { sessionToken });
    }

    const auth = this.localBackend.verifySession(sessionToken);
    if (!auth.valid) {
      return { success: false, error: auth.error, message: 'Session expired or unauthorized.' };
    }

    return this.localBackend.getAuditLogs();
  }

  // --- Resolve Photo Token ---
  public getPhotoShortUrl(token: string): string {
    if (!token) return '';
    const clean = token.trim();
    if (clean.startsWith('http://') || clean.startsWith('https://')) {
      return clean;
    }
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      return `${config.scriptUrl}?p=${encodeURIComponent(clean)}`;
    }
    if (typeof window !== 'undefined' && window.location) {
      const origin = window.location.origin;
      const pathname = window.location.pathname || '';
      return `${origin}${pathname}?p=${encodeURIComponent(clean)}`;
    }
    return `?p=${encodeURIComponent(clean)}`;
  }

  public async resolvePhotoToken(token: string): Promise<ApiResponse<{ token: string; dataUrl: string; fileName: string; tab: string; roll: string }>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      try {
        const res = await fetch(`${config.scriptUrl}?action=resolvePhoto&token=${encodeURIComponent(token)}`);
        return await res.json();
      } catch (err: any) {
        return { success: false, error: 'RESOLVE_FAILED', message: err.message };
      }
    }

    return this.localBackend.resolvePhotoToken(token);
  }

  // --- Ping / Healthcheck ---
  public async pingBackend(): Promise<ApiResponse<{ status: string; timestamp: string; spreadsheetId?: string }>> {
    const config = this.getConfig();
    if (config.isLiveMode && config.scriptUrl) {
      try {
        const res = await fetch(`${config.scriptUrl}?action=ping`);
        return await res.json();
      } catch (err: any) {
        return { success: false, error: 'PING_FAILED', message: err.message };
      }
    }

    return {
      success: true,
      message: 'Local simulation backend is active and responsive.',
      data: {
        status: 'READY (LOCAL SIMULATOR)',
        timestamp: new Date().toISOString(),
      },
    };
  }
}

export const api = new ApiService();
