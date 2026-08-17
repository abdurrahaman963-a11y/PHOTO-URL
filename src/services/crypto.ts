/**
 * Cryptographic & Token Utilities
 */

// Compute SHA-256 hex digest using Web Crypto API
export async function sha256(text: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(text.trim());
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Generate short 8-character unique alphanumeric token (e.g. "P8K3X92A")
export function generatePhotoToken(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // exclude 0, 1, I, O to avoid visual confusion
  let token = 'P';
  for (let i = 0; i < 7; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

// Format safe filename e.g. "CLASS05_023_RAHIM_20260814_153025.jpg"
export function formatPhotoFileName(className: string, roll: string | number, studentName: string): string {
  const cleanClass = className.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const cleanRoll = String(roll).padStart(3, '0').replace(/[^a-zA-Z0-9]/g, '');
  const cleanName = studentName.trim().toUpperCase().replace(/[^a-zA-Z0-9]/g, '_').substring(0, 20);
  
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '');
  
  return `${cleanClass}_${cleanRoll}_${cleanName}_${dateStr}_${timeStr}.jpg`;
}

// Extract clean Drive Folder ID even if the user inputs a full Google Drive URL
export function extractDriveFolderId(input: string): string {
  const clean = String(input || '').trim();
  if (!clean) return '';
  const match = clean.match(/\/folders\/([a-zA-Z0-9_-]+)/i);
  if (match && match[1]) {
    return match[1];
  }
  return clean;
}
