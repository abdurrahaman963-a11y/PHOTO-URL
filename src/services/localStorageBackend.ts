import { Student, ClassTabInfo, AuditLogEntry, ApiResponse, DriveSettings, DriveTestResult } from '../types';
import { sha256, generatePhotoToken } from './crypto';

const STORAGE_KEY_CONFIG = 'gapp_config_v1';
const STORAGE_KEY_STUDENTS = 'gapp_students_v1';
const STORAGE_KEY_PHOTOS = 'gapp_drive_photos_v1';
const STORAGE_KEY_LOGS = 'gapp_audit_logs_v1';
const STORAGE_KEY_SESSIONS = 'gapp_sessions_v1';

// Initial Classes 1 to 10 configuration
const DEFAULT_CLASSES = [
  { id: 'CLASS_01', name: 'Class 01' },
  { id: 'CLASS_02', name: 'Class 02' },
  { id: 'CLASS_03', name: 'Class 03' },
  { id: 'CLASS_04', name: 'Class 04' },
  { id: 'CLASS_05', name: 'Class 05' },
  { id: 'CLASS_06', name: 'Class 06' },
  { id: 'CLASS_07', name: 'Class 07' },
  { id: 'CLASS_08', name: 'Class 08' },
  { id: 'CLASS_09', name: 'Class 09' },
  { id: 'CLASS_10', name: 'Class 10' },
];

const SAMPLE_NAMES = [
  'Md. Rahim Ahmed', 'Fatima Begum', 'Tanvir Hasan', 'Nusrat Jahan', 'Aarif Hossain',
  'Sumaiya Akter', 'Sadman Sakib', 'Tasnima Rahman', 'Mahmudul Karim', 'Jannatul Ferdous',
  'Anik Sen', 'Priya Roy', 'Sabbir Hossain', 'Meherun Nesa', 'Zubair Al Mamun'
];

// Sample avatars for demo visual realism
const SAMPLE_AVATARS = [
  'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=400&q=80',
];

interface StoredConfig {
  driveRootFolderId?: string;
  driveRootFolderName?: string;
  driveConnected?: boolean;
  tabs: {
    [tabId: string]: {
      name: string;
      pinHash: string;
      driveFolderId: string;
      driveFolderName?: string;
      status: 'ACTIVE' | 'LOCKED';
      failedAttempts: number;
      lockUntil?: number;
    };
  };
  adminPinHash: string;
}

export class LocalStorageBackend {
  private static instance: LocalStorageBackend;

  private constructor() {
    this.ensureInitialized();
  }

  public static getInstance(): LocalStorageBackend {
    if (!LocalStorageBackend.instance) {
      LocalStorageBackend.instance = new LocalStorageBackend();
    }
    return LocalStorageBackend.instance;
  }

  private async ensureInitialized() {
    if (!localStorage.getItem(STORAGE_KEY_CONFIG)) {
      await this.resetToDefaults();
    }
  }

  public async resetToDefaults(seedPins: boolean = false) {
    const config: StoredConfig = {
      driveRootFolderId: '1DrV_Root_Archive_Photos',
      driveRootFolderName: 'Student_Photos_Archive',
      driveConnected: true,
      tabs: {},
      adminPinHash: await sha256('999999'), // Default Master Admin PIN: 999999
    };

    for (const c of DEFAULT_CLASSES) {
      config.tabs[c.id] = {
        name: c.name,
        pinHash: seedPins ? await sha256('1234') : '', // Initial state: PASSWORD NOT CREATED
        driveFolderId: `1DrV_Fldr_${c.id}`,
        driveFolderName: c.id,
        status: 'ACTIVE',
        failedAttempts: 0,
      };
    }

    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));

    // Seed students for each class
    const allStudents: { [tabId: string]: Student[] } = {};
    const photos: { [token: string]: { dataUrl: string; fileName: string; timestamp: string; tab: string; roll: string } } = {};

    for (let cIdx = 0; cIdx < DEFAULT_CLASSES.length; cIdx++) {
      const classId = DEFAULT_CLASSES[cIdx].id;
      const studentsList: Student[] = [];
      const studentCount = 10 + (cIdx % 4); // 10 to 13 students per class

      for (let roll = 1; roll <= studentCount; roll++) {
        const name = SAMPLE_NAMES[(roll + cIdx * 3) % SAMPLE_NAMES.length];
        const hasPhoto = roll <= 4; // First 4 have photos initially
        let photoToken = '';
        let photoUrl = '';

        if (hasPhoto) {
          photoToken = generatePhotoToken();
          const avatarUrl = SAMPLE_AVATARS[(roll + cIdx) % SAMPLE_AVATARS.length];
          photos[photoToken] = {
            dataUrl: avatarUrl,
            fileName: `${classId}_${String(roll).padStart(3, '0')}_${name.replace(/\s+/g, '_')}.jpg`,
            timestamp: new Date().toISOString(),
            tab: classId,
            roll: String(roll),
          };
          photoUrl = avatarUrl;
        }

        studentsList.push({
          class: classId,
          roll: roll,
          name: name,
          photo: photoToken,
          photoUrl: photoUrl,
        });
      }

      allStudents[classId] = studentsList;
    }

    localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(allStudents));
    localStorage.setItem(STORAGE_KEY_PHOTOS, JSON.stringify(photos));

    // Initial audit log
    const initialLogs: AuditLogEntry[] = [
      {
        id: 'log_init_01',
        timestamp: new Date().toISOString(),
        tab: 'SYSTEM',
        roll: '-',
        studentName: 'System Setup',
        action: 'SYSTEM_SETUP',
        status: 'SUCCESS',
        details: 'System initialized. 10 school tabs configured (Passwords: NOT CREATED). Google Drive root connected.',
      },
    ];
    localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(initialLogs));
  }

  // --- Auth & PIN Verification ---
  public async login(tabId: string, enteredPin: string): Promise<ApiResponse<{ token: string; classTab: string; displayName: string; expiresAt: number }>> {
    const configStr = localStorage.getItem(STORAGE_KEY_CONFIG);
    if (!configStr) {
      await this.resetToDefaults();
    }
    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');

    const tabConfig = config.tabs[tabId];
    if (!tabConfig) {
      return { success: false, error: 'INVALID_TAB', message: `Class tab '${tabId}' not found.` };
    }

    // Check if password has been created for this class
    if (!tabConfig.pinHash || tabConfig.pinHash.trim() === '') {
      return {
        success: false,
        error: 'PASSWORD_NOT_CONFIGURED',
        message: `Password has not been created for ${tabId} yet. Please ask the Administrator to create the password first in Admin Panel.`,
      };
    }

    // Check lock
    const now = Date.now();
    if (tabConfig.lockUntil && tabConfig.lockUntil > now) {
      const waitSeconds = Math.ceil((tabConfig.lockUntil - now) / 1000);
      return {
        success: false,
        error: 'RATE_LIMITED',
        message: `Too many failed attempts. Class tab is locked for ${waitSeconds} seconds.`,
      };
    }

    const hashedPin = await sha256(enteredPin);
    if (hashedPin !== tabConfig.pinHash) {
      tabConfig.failedAttempts = (tabConfig.failedAttempts || 0) + 1;
      if (tabConfig.failedAttempts >= 5) {
        tabConfig.lockUntil = now + 60000; // lock for 1 minute
        tabConfig.failedAttempts = 0;
      }
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));

      this.logAudit({
        tab: tabId,
        roll: '-',
        studentName: 'Teacher / Staff',
        action: 'LOGIN',
        status: 'FAILURE',
        details: 'Incorrect password attempt for ' + tabId,
      });

      return { success: false, error: 'INVALID_PIN', message: 'Invalid password entered. Access rejected.' };
    }

    // Reset failed attempts on success
    tabConfig.failedAttempts = 0;
    tabConfig.lockUntil = undefined;
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));

    // Create session token (expires in 4 hours)
    const sessionToken = 'ses_' + Math.random().toString(36).substring(2) + Date.now().toString(36);
    const expiresAt = Date.now() + 4 * 60 * 60 * 1000;

    const sessions = JSON.parse(localStorage.getItem(STORAGE_KEY_SESSIONS) || '{}');
    sessions[sessionToken] = {
      role: 'teacher',
      classTab: tabId,
      expiresAt,
    };
    localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions));

    this.logAudit({
      tab: tabId,
      roll: '-',
      studentName: 'Teacher / Staff',
      action: 'LOGIN',
      status: 'SUCCESS',
      details: 'Successfully authenticated to ' + tabId,
    });

    return {
      success: true,
      message: 'LOGIN_SUCCESS',
      data: {
        token: sessionToken,
        classTab: tabId,
        displayName: tabConfig.name,
        expiresAt,
      },
    };
  }

  public async adminLogin(enteredPin: string): Promise<ApiResponse<{ token: string; role: 'admin'; expiresAt: number }>> {
    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');
    const hashed = await sha256(enteredPin);

    if (hashed !== config.adminPinHash) {
      return { success: false, error: 'INVALID_ADMIN_PIN', message: 'Invalid Admin PIN.' };
    }

    const sessionToken = 'adm_' + Math.random().toString(36).substring(2) + Date.now().toString(36);
    const expiresAt = Date.now() + 8 * 60 * 60 * 1000;

    const sessions = JSON.parse(localStorage.getItem(STORAGE_KEY_SESSIONS) || '{}');
    sessions[sessionToken] = {
      role: 'admin',
      expiresAt,
    };
    localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions));

    this.logAudit({
      tab: 'ADMIN',
      roll: '-',
      studentName: 'Administrator',
      action: 'LOGIN',
      status: 'SUCCESS',
      details: 'Admin logged into Management Console',
    });

    return {
      success: true,
      data: {
        token: sessionToken,
        role: 'admin',
        expiresAt,
      },
    };
  }

  public verifySession(token: string, requestedTab?: string): { valid: boolean; role?: string; classTab?: string; error?: string } {
    const sessions = JSON.parse(localStorage.getItem(STORAGE_KEY_SESSIONS) || '{}');
    const session = sessions[token];

    if (!session) {
      return { valid: false, error: 'SESSION_EXPIRED' };
    }
    if (session.expiresAt < Date.now()) {
      delete sessions[token];
      localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions));
      return { valid: false, error: 'SESSION_EXPIRED' };
    }

    if (session.role === 'admin') {
      return { valid: true, role: 'admin' };
    }

    if (requestedTab && session.classTab !== requestedTab) {
      return { valid: false, error: 'UNAUTHORIZED_TAB_ACCESS' };
    }

    return { valid: true, role: 'teacher', classTab: session.classTab };
  }

  // --- Student Management ---
  public getStudents(tabId: string): ApiResponse<Student[]> {
    const allStudents = JSON.parse(localStorage.getItem(STORAGE_KEY_STUDENTS) || '{}');
    const students: Student[] = allStudents[tabId] || [];
    const photos = JSON.parse(localStorage.getItem(STORAGE_KEY_PHOTOS) || '{}');

    // Attach resolved photo preview if available
    const enriched = students.map((s) => {
      let photoUrl = s.photoUrl;
      if (s.photo && photos[s.photo]) {
        photoUrl = photos[s.photo].dataUrl;
      }
      return {
        ...s,
        photoUrl,
      };
    });

    return {
      success: true,
      data: enriched,
    };
  }

  // Non-destructive photo upload with transactional old photo deletion
  public async uploadPhoto(
    tabId: string,
    roll: string | number,
    imageBase64: string,
    fileName: string
  ): Promise<ApiResponse<{ photoToken: string; shortUrl: string; student: Student }>> {
    const allStudents = JSON.parse(localStorage.getItem(STORAGE_KEY_STUDENTS) || '{}');
    const students: Student[] = allStudents[tabId] || [];
    const rollStr = String(roll);

    const studentIdx = students.findIndex((s) => String(s.roll) === rollStr);
    if (studentIdx === -1) {
      return { success: false, error: 'STUDENT_NOT_FOUND', message: `Student with roll ${roll} not found in ${tabId}.` };
    }

    const targetStudent = students[studentIdx];
    const oldPhotoToken = targetStudent.photo;

    // 1. Generate unique 8-character token (e.g. P8K3X92A)
    const newToken = generatePhotoToken();

    // 2. Save new photo into simulated Google Drive storage
    const photos = JSON.parse(localStorage.getItem(STORAGE_KEY_PHOTOS) || '{}');
    photos[newToken] = {
      dataUrl: imageBase64,
      fileName: fileName,
      timestamp: new Date().toISOString(),
      tab: tabId,
      roll: rollStr,
    };

    const origin = (typeof window !== 'undefined' && window.location)
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://script.google.com/macros/s/DEMO_ID/exec';
    const shortUrl = `${origin}?p=${newToken}`;

    // 3. Atomically update ONLY the student's PHOTO column with full clickable URL
    targetStudent.photo = shortUrl;
    targetStudent.photoUrl = imageBase64;
    targetStudent.updatedAt = new Date().toISOString();
    students[studentIdx] = targetStudent;

    allStudents[tabId] = students;
    localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(allStudents));
    localStorage.setItem(STORAGE_KEY_PHOTOS, JSON.stringify(photos));

    // 4. Safe cleanup: Only delete old photo after new photo is safely saved
    if (oldPhotoToken && oldPhotoToken !== newToken && oldPhotoToken !== shortUrl && photos[oldPhotoToken]) {
      delete photos[oldPhotoToken];
      localStorage.setItem(STORAGE_KEY_PHOTOS, JSON.stringify(photos));
    }

    // 5. Audit Log
    this.logAudit({
      tab: tabId,
      roll: rollStr,
      studentName: targetStudent.name,
      action: oldPhotoToken ? 'RETAKE_PHOTO' : 'UPLOAD_PHOTO',
      photoToken: newToken,
      status: 'SUCCESS',
      details: `Photo uploaded successfully to Drive folder for ${tabId}. Full URL: ${shortUrl}`,
    });

    return {
      success: true,
      message: 'Photo uploaded and Google Sheet updated successfully.',
      data: {
        photoToken: newToken,
        shortUrl: shortUrl,
        student: targetStudent,
      },
    };
  }

  public async deletePhoto(tabId: string, roll: string | number): Promise<ApiResponse<boolean>> {
    const allStudents = JSON.parse(localStorage.getItem(STORAGE_KEY_STUDENTS) || '{}');
    const students: Student[] = allStudents[tabId] || [];
    const rollStr = String(roll);

    const studentIdx = students.findIndex((s) => String(s.roll) === rollStr);
    if (studentIdx === -1) {
      return { success: false, error: 'STUDENT_NOT_FOUND', message: 'Student not found.' };
    }

    const student = students[studentIdx];
    const oldToken = student.photo;

    // Reset only photo cell
    student.photo = '';
    student.photoUrl = '';
    student.updatedAt = new Date().toISOString();
    students[studentIdx] = student;

    allStudents[tabId] = students;
    localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(allStudents));

    if (oldToken) {
      const photos = JSON.parse(localStorage.getItem(STORAGE_KEY_PHOTOS) || '{}');
      if (photos[oldToken]) {
        delete photos[oldToken];
        localStorage.setItem(STORAGE_KEY_PHOTOS, JSON.stringify(photos));
      }
    }

    this.logAudit({
      tab: tabId,
      roll: rollStr,
      studentName: student.name,
      action: 'DELETE_PHOTO',
      photoToken: oldToken,
      status: 'SUCCESS',
      details: 'Photo deleted and Sheet cell cleared.',
    });

    return { success: true, message: 'Photo removed successfully.' };
  }

  public addOrUpdateStudent(tabId: string, studentData: { roll: string | number; name: string }): ApiResponse<Student> {
    const allStudents = JSON.parse(localStorage.getItem(STORAGE_KEY_STUDENTS) || '{}');
    const students: Student[] = allStudents[tabId] || [];
    const rollStr = String(studentData.roll);

    const existingIdx = students.findIndex((s) => String(s.roll) === rollStr);
    let updatedStudent: Student;

    if (existingIdx >= 0) {
      students[existingIdx].name = studentData.name.trim();
      updatedStudent = students[existingIdx];
    } else {
      updatedStudent = {
        class: tabId,
        roll: studentData.roll,
        name: studentData.name.trim(),
        photo: '',
        photoUrl: '',
      };
      students.push(updatedStudent);
      // Sort by roll
      students.sort((a, b) => Number(a.roll) - Number(b.roll));
    }

    allStudents[tabId] = students;
    localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(allStudents));

    this.logAudit({
      tab: tabId,
      roll: rollStr,
      studentName: updatedStudent.name,
      action: 'STUDENT_ADDED',
      status: 'SUCCESS',
      details: `Student ${updatedStudent.name} (Roll ${rollStr}) saved to ${tabId}.`,
    });

    return { success: true, data: updatedStudent };
  }

  // --- Admin Stats & PIN Management ---
  public getDashboardStats(): ApiResponse<ClassTabInfo[]> {
    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');
    const allStudents = JSON.parse(localStorage.getItem(STORAGE_KEY_STUDENTS) || '{}');

    const result: ClassTabInfo[] = [];

    for (const c of DEFAULT_CLASSES) {
      const tabConfig = config.tabs?.[c.id];
      const students: Student[] = allStudents[c.id] || [];

      const total = students.length;
      const uploaded = students.filter((s) => s.photo && s.photo.trim() !== '').length;
      const missing = total - uploaded;
      const hasPin = !!(tabConfig?.pinHash && tabConfig.pinHash.trim() !== '');
      const hasFolder = !!(tabConfig?.driveFolderId && tabConfig.driveFolderId.trim() !== '');

      result.push({
        tabId: c.id,
        displayName: tabConfig?.name || c.name,
        totalStudents: total,
        uploadedPhotos: uploaded,
        missingPhotos: missing,
        driveFolderId: tabConfig?.driveFolderId,
        driveFolderName: tabConfig?.driveFolderName || c.id,
        hasPin: hasPin,
        passwordStatus: hasPin ? 'CONFIGURED' : 'NOT_CREATED',
        driveStatus: hasFolder ? 'CONFIGURED' : 'NOT_MAPPED',
      });
    }

    return { success: true, data: result };
  }

  // --- Google Drive Setup & School Drive Mapping ---
  public testDriveConnection(folderId: string): ApiResponse<DriveTestResult> {
    const cleanId = String(folderId || '').trim();
    if (!cleanId) {
      return {
        success: false,
        error: 'INVALID_FOLDER_ID',
        message: 'Google Drive Folder ID cannot be empty.',
        data: { connected: false, message: 'Invalid Folder ID' }
      };
    }

    // In local simulation, validate format
    const isValidFormat = cleanId.length >= 5;
    if (!isValidFormat) {
      return {
        success: false,
        error: 'DRIVE_CONNECTION_FAILED',
        message: `Failed to access Drive folder '${cleanId}'. Check permissions.`,
        data: { connected: false, folderId: cleanId, message: 'Drive connection failed.' }
      };
    }

    return {
      success: true,
      message: `✓ Successfully verified Google Drive folder (${cleanId}). Access permission OK.`,
      data: {
        connected: true,
        folderId: cleanId,
        folderName: cleanId.startsWith('1DrV') ? 'Student_Photos_Archive' : `Folder_${cleanId.substring(0, 8)}`,
        testedAt: new Date().toISOString(),
      }
    };
  }

  public saveDriveSettings(rootFolderId: string, rootFolderName?: string): ApiResponse<boolean> {
    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');
    config.driveRootFolderId = String(rootFolderId || '').trim();
    config.driveRootFolderName = rootFolderName || 'Student_Photos_Archive';
    config.driveConnected = true;
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));

    this.logAudit({
      tab: 'ADMIN',
      roll: '-',
      studentName: 'Administrator',
      action: 'DRIVE_SETTINGS_CHANGED',
      status: 'SUCCESS',
      details: `Google Drive root folder updated: ${config.driveRootFolderId} (${config.driveRootFolderName})`,
    });

    return {
      success: true,
      message: '✓ Google Drive settings saved successfully.',
    };
  }

  public createDriveFolder(folderName: string = 'Student_Photos_Archive'): ApiResponse<{ folderId: string; folderName: string }> {
    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');
    const folderId = '1DrV_Root_' + Math.random().toString(36).substring(2, 10);
    
    config.driveRootFolderId = folderId;
    config.driveRootFolderName = folderName;
    config.driveConnected = true;
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));

    this.logAudit({
      tab: 'ADMIN',
      roll: '-',
      studentName: 'Administrator',
      action: 'DRIVE_FOLDER_CREATED',
      status: 'SUCCESS',
      details: `Photo Root Folder created in Google Drive: ${folderName} (ID: ${folderId})`,
    });

    return {
      success: true,
      message: `✓ Photo Root Folder '${folderName}' created in Google Drive!`,
      data: {
        folderId,
        folderName,
      }
    };
  }

  public createSchoolFolders(rootFolderId?: string): ApiResponse<Record<string, string>> {
    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');
    const mapping: Record<string, string> = {};

    for (const c of DEFAULT_CLASSES) {
      if (!config.tabs[c.id]) {
        config.tabs[c.id] = {
          name: c.name,
          pinHash: '',
          driveFolderId: '',
          driveFolderName: c.id,
          status: 'ACTIVE',
          failedAttempts: 0,
        };
      }

      // If already has a valid folder, keep it; otherwise generate
      if (!config.tabs[c.id].driveFolderId) {
        config.tabs[c.id].driveFolderId = `1DrV_Fldr_${c.id}_${Math.random().toString(36).substring(2, 6)}`;
      }
      config.tabs[c.id].driveFolderName = c.id;
      mapping[c.id] = config.tabs[c.id].driveFolderId;
    }

    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));

    this.logAudit({
      tab: 'ADMIN',
      roll: '-',
      studentName: 'Administrator',
      action: 'DRIVE_MAPPING_CHANGED',
      status: 'SUCCESS',
      details: 'All 10 School Google Drive subfolders verified and linked under Photo Root.',
    });

    return {
      success: true,
      message: '✓ All 10 School Drive folders verified and mapped successfully.',
      data: mapping,
    };
  }

  public saveDriveMapping(classMappings: Record<string, string>): ApiResponse<boolean> {
    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');
    let count = 0;

    for (const [tabId, folderId] of Object.entries(classMappings)) {
      if (!config.tabs[tabId]) {
        config.tabs[tabId] = {
          name: tabId,
          pinHash: '',
          driveFolderId: '',
          driveFolderName: tabId,
          status: 'ACTIVE',
          failedAttempts: 0,
        };
      }
      config.tabs[tabId].driveFolderId = String(folderId || '').trim();
      count++;
    }

    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));

    this.logAudit({
      tab: 'ADMIN',
      roll: '-',
      studentName: 'Administrator',
      action: 'DRIVE_MAPPING_CHANGED',
      status: 'SUCCESS',
      details: `Updated Google Drive folder mapping for ${count} school class(es).`,
    });

    return {
      success: true,
      message: `✓ Saved Drive folder mappings for ${count} school classes.`,
    };
  }

  public getDriveSettings(): ApiResponse<DriveSettings> {
    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');
    const classFolders: Record<string, string> = {};

    for (const c of DEFAULT_CLASSES) {
      classFolders[c.id] = config.tabs?.[c.id]?.driveFolderId || '';
    }

    return {
      success: true,
      data: {
        connected: !!config.driveConnected,
        rootFolderId: config.driveRootFolderId || '1DrV_Root_Archive_Photos',
        rootFolderName: config.driveRootFolderName || 'Student_Photos_Archive',
        classFolders,
      }
    };
  }

  public logout(token: string): ApiResponse<boolean> {
    const sessions = JSON.parse(localStorage.getItem(STORAGE_KEY_SESSIONS) || '{}');
    if (sessions[token]) {
      const role = sessions[token].role;
      const classTab = sessions[token].classTab || 'ADMIN';
      delete sessions[token];
      localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions));

      this.logAudit({
        tab: classTab,
        roll: '-',
        studentName: role === 'admin' ? 'Administrator' : 'Teacher / Staff',
        action: 'LOGOUT',
        status: 'SUCCESS',
        details: 'User logged out and session revoked.',
      });
    }

    return {
      success: true,
      message: 'Logged out successfully.',
    };
  }

  // --- Create School Password (First-time creation) ---
  public async createTabPin(tabId: string, newPin: string): Promise<ApiResponse<boolean>> {
    if (!newPin || newPin.trim().length < 4) {
      return { success: false, error: 'INVALID_PIN_LENGTH', message: 'Password must be at least 4 characters/digits.' };
    }

    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');
    if (!config.tabs[tabId]) {
      config.tabs[tabId] = {
        name: tabId,
        pinHash: '',
        driveFolderId: `1DrV_Fldr_${tabId}`,
        status: 'ACTIVE',
        failedAttempts: 0,
      };
    }

    // Requirement: Check existing PIN_HASH. If PIN already exists, reject with PASSWORD_ALREADY_EXISTS
    const existingHash = config.tabs[tabId].pinHash;
    if (existingHash && existingHash.trim() !== '') {
      return {
        success: false,
        error: 'PASSWORD_ALREADY_EXISTS',
        message: `Password already exists for ${tabId}. Please use 'Change Password' or 'Reset Password'.`,
      };
    }

    // Save hashed password
    config.tabs[tabId].pinHash = await sha256(newPin.trim());
    config.tabs[tabId].failedAttempts = 0;
    config.tabs[tabId].lockUntil = undefined;
    config.tabs[tabId].status = 'ACTIVE';
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));

    this.logAudit({
      tab: tabId,
      roll: '-',
      studentName: 'Administrator',
      action: 'PASSWORD_CREATED',
      status: 'SUCCESS',
      details: `New School password created and SHA-256 hashed for ${tabId}.`,
    });

    return {
      success: true,
      message: `✓ Password created successfully for ${tabId}`,
    };
  }

  // --- Change School Password ---
  public async changeTabPin(tabId: string, newPin: string): Promise<ApiResponse<boolean>> {
    if (!newPin || newPin.trim().length < 4) {
      return { success: false, error: 'INVALID_PIN_LENGTH', message: 'Password must be at least 4 characters/digits.' };
    }

    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');
    if (!config.tabs[tabId]) {
      config.tabs[tabId] = {
        name: tabId,
        pinHash: '',
        driveFolderId: `1DrV_Fldr_${tabId}`,
        status: 'ACTIVE',
        failedAttempts: 0,
      };
    }

    config.tabs[tabId].pinHash = await sha256(newPin.trim());
    config.tabs[tabId].failedAttempts = 0;
    config.tabs[tabId].lockUntil = undefined;
    config.tabs[tabId].status = 'ACTIVE';
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));

    this.logAudit({
      tab: tabId,
      roll: '-',
      studentName: 'Administrator',
      action: 'PASSWORD_CHANGED',
      status: 'SUCCESS',
      details: `Password changed and updated for ${tabId}.`,
    });

    return { success: true, message: `Password for ${tabId} updated successfully.` };
  }

  // --- Reset School Password ---
  public async resetTabPin(tabId: string): Promise<ApiResponse<boolean>> {
    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');
    if (!config.tabs[tabId]) {
      return { success: false, error: 'INVALID_TAB', message: `Class tab '${tabId}' not found.` };
    }

    // Clear PIN_HASH to empty
    config.tabs[tabId].pinHash = '';
    config.tabs[tabId].failedAttempts = 0;
    config.tabs[tabId].lockUntil = undefined;
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));

    this.logAudit({
      tab: tabId,
      roll: '-',
      studentName: 'Administrator',
      action: 'PASSWORD_RESET',
      status: 'SUCCESS',
      details: `Password reset to empty for ${tabId}. Status is now Not Created.`,
    });

    return {
      success: true,
      message: `Password for ${tabId} has been reset. Status is now Not Created.`,
    };
  }

  public async changeAdminPin(newAdminPin: string): Promise<ApiResponse<boolean>> {
    const config: StoredConfig = JSON.parse(localStorage.getItem(STORAGE_KEY_CONFIG) || '{}');
    config.adminPinHash = await sha256(newAdminPin);
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));

    this.logAudit({
      tab: 'ADMIN',
      roll: '-',
      studentName: 'Administrator',
      action: 'PIN_CHANGED',
      status: 'SUCCESS',
      details: 'Master Admin PIN changed.',
    });

    return { success: true, message: 'Admin PIN updated successfully.' };
  }

  // --- Photo Token Resolver ---
  public resolvePhotoToken(token: string): ApiResponse<{ token: string; dataUrl: string; fileName: string; tab: string; roll: string }> {
    let cleanToken = String(token || '').trim();
    const urlMatch = cleanToken.match(/[?&](?:p|token)=([^&#]+)/i);
    if (urlMatch && urlMatch[1]) {
      cleanToken = decodeURIComponent(urlMatch[1]).trim();
    }

    const photos = JSON.parse(localStorage.getItem(STORAGE_KEY_PHOTOS) || '{}');
    const photoData = photos[cleanToken] || photos[cleanToken.toUpperCase()];

    if (!photoData) {
      return { success: false, error: 'TOKEN_NOT_FOUND', message: `No photo found matching token '${token}'.` };
    }

    return {
      success: true,
      data: {
        token: cleanToken,
        ...photoData,
      },
    };
  }

  // --- Audit Log ---
  public getAuditLogs(limit = 50): ApiResponse<AuditLogEntry[]> {
    const logs: AuditLogEntry[] = JSON.parse(localStorage.getItem(STORAGE_KEY_LOGS) || '[]');
    return {
      success: true,
      data: logs.slice(0, limit),
    };
  }

  private logAudit(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) {
    const logs: AuditLogEntry[] = JSON.parse(localStorage.getItem(STORAGE_KEY_LOGS) || '[]');
    const newEntry: AuditLogEntry = {
      id: 'log_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
      timestamp: new Date().toISOString(),
      ...entry,
    };
    logs.unshift(newEntry);
    localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(logs.slice(0, 150))); // Keep last 150
  }
}
