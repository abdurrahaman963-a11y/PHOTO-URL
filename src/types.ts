export interface Student {
  class: string;
  roll: string | number;
  name: string;
  photo: string; // Compact token or short URL (e.g., "P8K3X92A" or "https://...")
  photoUrl?: string; // Resolved direct display URL or thumbnail
  updatedAt?: string;
}

export interface ClassTabInfo {
  tabId: string; // e.g. "CLASS_01"
  displayName: string; // e.g. "Class 1"
  totalStudents: number;
  uploadedPhotos: number;
  missingPhotos: number;
  driveFolderId?: string;
  driveFolderName?: string;
  hasPin: boolean;
  passwordStatus?: 'CONFIGURED' | 'NOT_CREATED';
  driveStatus?: 'CONFIGURED' | 'NOT_MAPPED';
}

export interface DriveSettings {
  connected: boolean;
  rootFolderId: string;
  rootFolderName: string;
  classFolders: Record<string, string>; // tabId -> folderId
  lastTestedAt?: string;
}

export interface AuthSession {
  token: string;
  role: 'teacher' | 'admin';
  classTab?: string; // e.g. "CLASS_05" (undefined if admin)
  displayName?: string;
  expiresAt: number; // timestamp
}

export interface AppConfig {
  scriptUrl: string; // Google Apps Script Web App URL
  spreadsheetId: string;
  driveRootFolderId: string;
  isLiveMode: boolean; // true if connecting to real Google Apps Script, false if local simulation
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  tab: string;
  roll: string;
  studentName: string;
  action: 
    | 'UPLOAD_PHOTO' 
    | 'RETAKE_PHOTO' 
    | 'DELETE_PHOTO' 
    | 'PIN_CHANGED' 
    | 'PASSWORD_CREATED' 
    | 'PASSWORD_CHANGED' 
    | 'PASSWORD_RESET' 
    | 'LOGIN' 
    | 'LOGIN_SUCCESS'
    | 'LOGIN_FAILED'
    | 'LOGOUT'
    | 'STUDENT_ADDED'
    | 'DRIVE_CONNECTED'
    | 'DRIVE_SETTINGS_CHANGED'
    | 'DRIVE_FOLDER_CREATED'
    | 'DRIVE_MAPPING_CHANGED'
    | 'SYSTEM_SETUP';
  photoToken?: string;
  status: 'SUCCESS' | 'FAILURE';
  details?: string;
}

export interface UploadProgressState {
  stage: 'idle' | 'preparing' | 'optimizing' | 'uploading_drive' | 'generating_token' | 'updating_sheet' | 'completed' | 'error';
  progressPercent: number;
  message: string;
  error?: string;
  photoToken?: string;
  photoUrl?: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  code?: string;
}

export interface DriveTestResult {
  connected: boolean;
  folderId?: string;
  folderName?: string;
  message?: string;
  testedAt?: string;
}

export interface CompressedImageResult {
  dataUrl: string;
  blob: Blob;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}
