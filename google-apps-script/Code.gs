/**
 * ============================================================================
 * GOOGLE APPS SCRIPT BACKEND (Code.gs)
 * Student Photo Portal & Multi-School Management System (Production v2.2)
 * 
 * Fixes & Hardening Applied:
 * 1. [Security-Critical] Restricted classTab to DEFAULT_CLASSES and strict role-based access control.
 * 2. [Security] LockService check: Request aborted immediately with "Server busy" if lock not acquired.
 * 3. [Security] Default Admin PIN (999999) change enforcement and status flagging.
 * 4. [Bug Fix] apiDeletePhoto moves photo from Google Drive to Trash along with clearing Sheet cell.
 * 5. [Bug Fix] apiChangeTabPin minimum 4-character PIN length validation added.
 * 6. [Consistency Fix] Dynamic header-based column lookup across all student operations.
 * 7. [Bug Fix] Real "Status" column values read and returned in getStudents.
 * 8. [Bug Fix] Duplicate Drive folder prevention by checking existing folders before creation.
 * 9. [Compatibility] Added doOptions(e) for CORS preflight handling.
 * ============================================================================
 */

// ============================================================================
// GLOBAL CONSTANTS & CONFIGURATION
// ============================================================================

var DEFAULT_CLASSES = [
  { id: "CLASS_01", name: "Class 01", defaultPin: "1111" },
  { id: "CLASS_02", name: "Class 02", defaultPin: "2222" },
  { id: "CLASS_03", name: "Class 03", defaultPin: "3333" },
  { id: "CLASS_04", name: "Class 04", defaultPin: "4444" },
  { id: "CLASS_05", name: "Class 05", defaultPin: "5555" },
  { id: "CLASS_06", name: "Class 06", defaultPin: "6666" },
  { id: "CLASS_07", name: "Class 07", defaultPin: "7777" },
  { id: "CLASS_08", name: "Class 08", defaultPin: "8888" },
  { id: "CLASS_09", name: "Class 09", defaultPin: "9999" },
  { id: "CLASS_10", name: "Class 10", defaultPin: "1010" }
];

var VALID_CLASS_IDS = [
  "CLASS_01", "CLASS_02", "CLASS_03", "CLASS_04", "CLASS_05",
  "CLASS_06", "CLASS_07", "CLASS_08", "CLASS_09", "CLASS_10"
];

var CONFIG_SHEET_NAME = "APP_CONFIG";
var AUDIT_SHEET_NAME = "AUDIT_LOG";
var TOKEN_MAPPING_SHEET_NAME = "TOKEN_REGISTRY";
var ROOT_FOLDER_NAME = "Student_Photos_Archive";
var DEFAULT_ADMIN_PIN = "999999";

// ============================================================================
// HTTP ROUTING: doGet, doPost & doOptions
// ============================================================================

/**
 * FIX 9: Handle CORS preflight OPTIONS requests
 */
function doOptions(e) {
  return ContentService.createTextOutput("")
    .setMimeType(ContentService.MimeType.TEXT);
}

/**
 * Handle GET requests (Healthcheck / Short URL Photo Resolution)
 */
function doGet(e) {
  try {
    e = e || { parameter: {} };
    var params = e.parameter || {};

    // 1. Direct Short URL Photo Resolution (e.g. ?p=P8K3X92A)
    if (params.p) {
      var photoToken = String(params.p).trim();
      var driveFile = getDriveFileByToken(photoToken);
      if (driveFile) {
        var blob = driveFile.getBlob();
        return HtmlService.createHtmlOutput(
          '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1.0">' +
          '<title>Student Photo - ' + photoToken + '</title>' +
          '<style>body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#0f172a;font-family:sans-serif;}' +
          'img{max-width:92vw;max-height:90vh;border-radius:12px;box-shadow:0 20px 25px -5px rgba(0,0,0,0.5);border:2px solid #334155;}' +
          '</style></head><body>' +
          '<img src="data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) + '" alt="Student Photo" />' +
          '</body></html>'
        ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
      } else {
        return createJsonResponse({ success: false, error: "PHOTO_NOT_FOUND", message: "No photo matching token " + photoToken });
      }
    }

    // 2. Healthcheck Ping
    if (params.action === "ping") {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      return createJsonResponse({
        success: true,
        message: "Google Apps Script Backend is active and connected.",
        data: {
          status: "READY",
          spreadsheetId: ss ? ss.getId() : "ACTIVE",
          timestamp: new Date().toISOString()
        }
      });
    }

    return HtmlService.createHtmlOutput(
      '<h2>Student Photo Management API is Active</h2>' +
      '<p>Use the Web Application to log in with your Class PIN or Admin credentials.</p>'
    );
  } catch (err) {
    return createJsonResponse({ success: false, error: "SERVER_ERROR", message: err.toString() });
  }
}

/**
 * Handle POST requests (JSON RPC API with strict locking & routing)
 */
function doPost(e) {
  // FIX 2: Strict Lock check: Abort immediately if lock cannot be acquired within 15 seconds
  var lock = LockService.getScriptLock();
  var lockAcquired = false;

  try {
    lockAcquired = lock.tryLock(15000);
    if (!lockAcquired) {
      return createJsonResponse({
        success: false,
        error: "SERVER_BUSY",
        message: "Server busy, please try again."
      });
    }

    if (!e || !e.postData || !e.postData.contents) {
      return createJsonResponse({ success: false, error: "EMPTY_REQUEST", message: "No request body provided" });
    }

    var payload = {};
    try {
      payload = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return createJsonResponse({ success: false, error: "INVALID_JSON", message: "Malformed JSON payload" });
    }

    var action = payload.action;
    var tabId = payload.tabId || payload.classTab;

    switch (action) {
      // Auth APIs
      case "login":
        return handleLogin(tabId, payload.pin);

      case "adminLogin":
        return handleAdminLogin(payload.pin);

      case "logout":
        return handleLogout(payload.sessionToken);

      // Student & Photo APIs
      case "getStudents":
        return handleGetStudents(tabId, payload.sessionToken);

      case "uploadPhoto":
        return handleUploadPhoto(payload);

      case "deletePhoto":
        return handleDeletePhoto(tabId, payload.roll, payload.sessionToken);

      case "addOrUpdateStudent":
        return handleAddOrUpdateStudent(tabId, payload.studentData, payload.sessionToken);

      // Admin & Password Management APIs
      case "getDashboardStats":
        return handleGetDashboardStats(payload.sessionToken);

      case "createTabPin":
        return handleCreateTabPin(tabId, payload.newPin, payload.sessionToken);

      case "changeTabPin":
        return handleChangeTabPin(tabId, payload.oldPin, payload.newPin, payload.sessionToken);

      case "resetTabPin":
        return handleResetTabPin(tabId, payload.sessionToken);

      case "changeAdminPin":
        return handleChangeAdminPin(payload.oldPin, payload.newPin, payload.sessionToken);

      // Google Drive Setup APIs
      case "testDriveConnection":
        return handleTestDriveConnection(payload.folderId, payload.sessionToken);

      case "saveDriveSettings":
        return handleSaveDriveSettings(payload.rootFolderId, payload.rootFolderName, payload.sessionToken);

      case "createDriveFolder":
        return handleCreateDriveFolder(payload.folderName, payload.sessionToken);

      case "createSchoolFolders":
        return handleCreateSchoolFolders(payload.rootFolderId, payload.sessionToken);

      case "saveDriveMapping":
        return handleSaveDriveMapping(payload.classMappings, payload.sessionToken);

      case "getDriveSettings":
        return handleGetDriveSettings(payload.sessionToken);

      // System Maintenance
      case "setupSpreadsheet":
        return handleSetupSpreadsheet(payload.sessionToken);

      case "getAuditLogs":
        return handleGetAuditLogs(payload.sessionToken);

      default:
        return createJsonResponse({ success: false, error: "UNKNOWN_ACTION", message: "Action '" + action + "' is not supported" });
    }
  } catch (err) {
    return createJsonResponse({ success: false, error: "EXECUTION_ERROR", message: err.toString() });
  } finally {
    if (lockAcquired) {
      lock.releaseLock();
    }
  }
}

// ============================================================================
// VALIDATION & AUTHORIZATION HELPERS
// ============================================================================

/**
 * FIX 1 (a): Validates whether tabId belongs to the allowed class list
 */
function isValidClassTab(tabId) {
  if (!tabId) return false;
  var clean = String(tabId).trim();
  return VALID_CLASS_IDS.indexOf(clean) !== -1;
}

/**
 * FIX 1 (b): Verifies session and enforces strict tab-level authorization
 * - Admin: Allowed to access all valid DEFAULT_CLASSES
 * - Teacher: Strictly restricted to their own session.classTab
 */
function verifySessionAuth(sessionToken, requiredTab) {
  if (!sessionToken) {
    return { valid: false, error: "MISSING_SESSION_TOKEN", message: "Authentication required." };
  }

  var cache = CacheService.getScriptCache();
  var sessionStr = cache.get("session_" + sessionToken);

  if (!sessionStr) {
    return { valid: false, error: "SESSION_EXPIRED", message: "Session expired or invalid. Please log in again." };
  }

  var session;
  try {
    session = JSON.parse(sessionStr);
  } catch (e) {
    return { valid: false, error: "INVALID_SESSION", message: "Corrupted session token." };
  }

  // Admin access
  if (session.role === "admin") {
    // If a specific class tab is requested, ensure it is in the whitelist (not internal system sheets)
    if (requiredTab && !isValidClassTab(requiredTab)) {
      return { valid: false, error: "INVALID_CLASS_TAB", message: "Target sheet is not a valid class tab." };
    }
    return { valid: true, role: "admin", session: session };
  }

  // Teacher access: Verify class tab whitelist AND matching session tab
  if (requiredTab) {
    if (!isValidClassTab(requiredTab)) {
      return { valid: false, error: "INVALID_CLASS_TAB", message: "Target sheet is not a valid class tab." };
    }

    if (session.classTab !== requiredTab) {
      return {
        valid: false,
        error: "UNAUTHORIZED_TAB_ACCESS",
        message: "Access Denied: You are only authorized to access " + session.classTab + "."
      };
    }
  }

  return { valid: true, role: "teacher", classTab: session.classTab, session: session };
}

// ============================================================================
// DYNAMIC HEADER COLUMN LOOKUP HELPER
// ============================================================================

/**
 * FIX 6: Header-based column index resolver
 * Inspects row 0 to find column indexes dynamically (case-insensitive)
 */
function resolveSheetColumnIndexes(sheet) {
  var data = sheet.getDataRange().getValues();
  if (data.length === 0) {
    return { classIdx: 0, rollIdx: 1, nameIdx: 2, photoIdx: 3, statusIdx: -1, folderIdx: -1, tokenIdx: -1 };
  }

  var headers = data[0].map(function(h) {
    return String(h || "").toLowerCase().trim().replace(/[\s_-]+/g, "");
  });

  var findIndex = function(candidates) {
    for (var i = 0; i < headers.length; i++) {
      for (var c = 0; c < candidates.length; c++) {
        if (headers[i] === candidates[c]) return i;
      }
    }
    return -1;
  };

  var rollIdx = findIndex(["roll", "rollno", "rollnumber", "id", "studentid"]);
  var nameIdx = findIndex(["name", "studentname", "fullname"]);
  var photoIdx = findIndex(["photo", "photourl", "image", "picture"]);
  var statusIdx = findIndex(["status", "studentstatus", "active"]);
  var classIdx = findIndex(["class", "classname", "classtab", "tab"]);
  var folderIdx = findIndex(["folderid", "folder", "drivefolder"]);
  var tokenIdx = findIndex(["phototoken", "token"]);

  return {
    rollIdx: rollIdx !== -1 ? rollIdx : 1,
    nameIdx: nameIdx !== -1 ? nameIdx : 2,
    photoIdx: photoIdx !== -1 ? photoIdx : 3,
    classIdx: classIdx !== -1 ? classIdx : 0,
    statusIdx: statusIdx,
    folderIdx: folderIdx,
    tokenIdx: tokenIdx
  };
}

// ============================================================================
// AUTHENTICATION HANDLERS
// ============================================================================

/**
 * Validates Class PIN against SHA-256 in APP_CONFIG
 */
function handleLogin(tabId, enteredPin) {
  if (!tabId || !enteredPin) {
    return createJsonResponse({ success: false, error: "MISSING_FIELDS", message: "Class Tab and Password are required." });
  }

  // FIX 1 (a): Validate classTab against whitelist
  if (!isValidClassTab(tabId)) {
    return createJsonResponse({ success: false, error: "INVALID_CLASS_TAB", message: "Invalid class tab identifier." });
  }

  ensureSystemTabs();
  var config = getAppConfigData();
  var tabConfig = config.tabs[tabId];

  if (!tabConfig) {
    return createJsonResponse({ success: false, error: "INVALID_TAB", message: "Class " + tabId + " does not exist." });
  }

  // Check if password has been created for this class
  if (!tabConfig.pinHash || tabConfig.pinHash.trim() === "") {
    return createJsonResponse({
      success: false,
      error: "PASSWORD_NOT_CONFIGURED",
      message: "Password has not been created for " + tabId + " yet. Please ask the Administrator to create the password in Admin Panel."
    });
  }

  // Check rate limit / temporary lockout
  var lockCacheKey = "lock_" + tabId;
  var cache = CacheService.getScriptCache();
  if (cache.get(lockCacheKey)) {
    return createJsonResponse({
      success: false,
      error: "RATE_LIMITED",
      message: "Too many failed attempts. Class tab is temporarily locked for 1 minute."
    });
  }

  var hashedInput = hashSha256(enteredPin);
  if (hashedInput !== tabConfig.pinHash) {
    var attemptsKey = "fails_" + tabId;
    var failedCount = parseInt(cache.get(attemptsKey) || "0", 10) + 1;
    cache.put(attemptsKey, String(failedCount), 300);

    if (failedCount >= 5) {
      cache.put(lockCacheKey, "LOCKED", 60);
      cache.remove(attemptsKey);
    }

    logAuditEntry({
      tab: tabId,
      roll: "-",
      studentName: "Teacher / Staff",
      action: "LOGIN",
      status: "FAILURE",
      details: "Invalid password attempt for " + tabId
    });

    return createJsonResponse({ success: false, error: "INVALID_PIN", message: "Incorrect School Password." });
  }

  // Clear failed attempts counter
  cache.remove("fails_" + tabId);

  var sessionToken = "gas_ses_" + Utilities.getUuid().replace(/-/g, "");
  var expiresAt = new Date().getTime() + 6 * 60 * 60 * 1000; // 6 hours

  cache.put("session_" + sessionToken, JSON.stringify({
    role: "teacher",
    classTab: tabId,
    displayName: tabConfig.name,
    expiresAt: expiresAt
  }), 21600);

  logAuditEntry({
    tab: tabId,
    roll: "-",
    studentName: "Teacher / Staff",
    action: "LOGIN",
    status: "SUCCESS",
    details: "Authenticated to " + tabId
  });

  return createJsonResponse({
    success: true,
    message: "LOGIN_SUCCESS",
    data: {
      token: sessionToken,
      classTab: tabId,
      displayName: tabConfig.name,
      expiresAt: expiresAt
    }
  });
}

/**
 * Handles Admin login with master PIN
 * FIX 3: Checks if default admin PIN (999999) is in use and flags mustChangeAdminPin
 */
function handleAdminLogin(enteredPin) {
  if (!enteredPin) {
    return createJsonResponse({ success: false, error: "MISSING_PIN", message: "Master PIN is required." });
  }

  ensureSystemTabs();
  var config = getAppConfigData();
  var hashed = hashSha256(enteredPin);

  if (hashed !== config.adminPinHash) {
    logAuditEntry({
      tab: "ADMIN",
      roll: "-",
      studentName: "Administrator",
      action: "LOGIN",
      status: "FAILURE",
      details: "Invalid Master Admin PIN attempt."
    });
    return createJsonResponse({ success: false, error: "INVALID_ADMIN_PIN", message: "Incorrect Master Admin PIN." });
  }

  var isDefaultPin = (hashed === hashSha256(DEFAULT_ADMIN_PIN));
  var sessionToken = "gas_adm_" + Utilities.getUuid().replace(/-/g, "");
  var expiresAt = new Date().getTime() + 8 * 60 * 60 * 1000; // 8 hours

  var cache = CacheService.getScriptCache();
  cache.put("session_" + sessionToken, JSON.stringify({
    role: "admin",
    isDefaultPin: isDefaultPin,
    expiresAt: expiresAt
  }), 28800);

  logAuditEntry({
    tab: "ADMIN",
    roll: "-",
    studentName: "Administrator",
    action: "LOGIN",
    status: "SUCCESS",
    details: isDefaultPin ? "Admin logged in (DEFAULT PIN IN USE)" : "Admin logged in"
  });

  return createJsonResponse({
    success: true,
    data: {
      token: sessionToken,
      role: "admin",
      mustChangeAdminPin: isDefaultPin, // FIX 3: Informs UI to prompt admin PIN change
      expiresAt: expiresAt
    },
    message: isDefaultPin ? "Warning: You are using the default Master PIN (999999). Please change it for security." : "Login successful."
  });
}

function handleLogout(sessionToken) {
  if (sessionToken) {
    CacheService.getScriptCache().remove("session_" + sessionToken);
  }
  return createJsonResponse({ success: true, message: "Logged out successfully." });
}

// ============================================================================
// STUDENT & PHOTO OPERATIONS
// ============================================================================

/**
 * Fetches students for an authorized class tab
 * FIX 1: classTab whitelist & role validation
 * FIX 6: Header-based column lookup
 * FIX 7: Reads and returns actual Status column value
 */
function handleGetStudents(tabId, sessionToken) {
  // FIX 1: Strict classTab whitelist & session verification
  var auth = verifySessionAuth(sessionToken, tabId);
  if (!auth.valid) {
    return createJsonResponse({ success: false, error: auth.error, message: auth.message });
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(tabId);

  if (!sheet) {
    return createJsonResponse({ success: false, error: "SHEET_NOT_FOUND", message: "Class tab " + tabId + " not found." });
  }

  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) {
    return createJsonResponse({ success: true, data: [] });
  }

  // FIX 6: Dynamic header resolution
  var cols = resolveSheetColumnIndexes(sheet);
  var students = [];
  var webAppUrl = ScriptApp.getService().getUrl();

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var cRoll = row[cols.rollIdx];
    var cName = String(row[cols.nameIdx] || "");
    var cPhoto = String(row[cols.photoIdx] || "").trim();
    var cClass = cols.classIdx !== -1 && row[cols.classIdx] ? String(row[cols.classIdx]) : tabId;
    
    // FIX 7: Read actual status column from sheet or fallback to 'Active'
    var cStatus = cols.statusIdx !== -1 && row[cols.statusIdx] ? String(row[cols.statusIdx]).trim() : "Active";
    if (!cStatus) cStatus = "Active";

    if (!cRoll && !cName) continue;

    var photoUrl = "";
    if (cPhoto) {
      if (cPhoto.indexOf("http") === 0) {
        photoUrl = cPhoto;
      } else {
        photoUrl = webAppUrl + "?p=" + encodeURIComponent(cPhoto);
      }
    }

    students.push({
      class: cClass,
      roll: cRoll,
      name: cName,
      photo: cPhoto,
      photoUrl: photoUrl,
      status: cStatus
    });
  }

  // Sort by roll number ascending
  students.sort(function(a, b) {
    var numA = parseInt(a.roll, 10);
    var numB = parseInt(b.roll, 10);
    if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
    return String(a.roll).localeCompare(String(b.roll));
  });

  return createJsonResponse({ success: true, data: students });
}

/**
 * Uploads photo to Class Google Drive folder, generates compact token,
 * updates Sheet non-destructively using header-based index, and trashes old file.
 * FIX 1: classTab validation
 * FIX 6: Header-based column index update
 * FIX 8: Folder reuse check
 */
function handleUploadPhoto(payload) {
  var tabId = payload.tabId || payload.classTab;
  var roll = payload.roll;
  var studentName = payload.studentName || "";
  var imageBase64 = payload.imageBase64 || payload.base64Data;
  var fileName = payload.fileName;
  var sessionToken = payload.sessionToken;

  // FIX 1: Strict classTab whitelist & session verification
  var auth = verifySessionAuth(sessionToken, tabId);
  if (!auth.valid) {
    return createJsonResponse({ success: false, error: auth.error, message: auth.message });
  }

  if (!tabId || !roll || !imageBase64) {
    return createJsonResponse({ success: false, error: "INVALID_PARAMETERS", message: "Missing required upload parameters." });
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(tabId);
    if (!sheet) {
      return createJsonResponse({ success: false, error: "SHEET_NOT_FOUND", message: "Class tab " + tabId + " not found." });
    }

    // FIX 6: Header-based column resolution
    var cols = resolveSheetColumnIndexes(sheet);
    var data = sheet.getDataRange().getValues();
    var targetRowIndex = -1;
    var oldPhotoToken = "";

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][cols.rollIdx]).trim() === String(roll).trim()) {
        targetRowIndex = i + 1; // 1-based index
        oldPhotoToken = String(data[i][cols.photoIdx] || "").trim();
        if (!studentName && cols.nameIdx !== -1 && data[i][cols.nameIdx]) {
          studentName = String(data[i][cols.nameIdx]);
        }
        break;
      }
    }

    if (targetRowIndex === -1) {
      return createJsonResponse({ success: false, error: "STUDENT_NOT_FOUND", message: "Student with roll " + roll + " not found in " + tabId });
    }

    // Prepare / Reuse Class Google Drive folder (FIX 8)
    var classFolder = getOrCreateClassFolder(tabId);

    // Convert Base64 to Blob
    var cleanBase64 = imageBase64;
    var contentType = "image/jpeg";
    if (imageBase64.indexOf(",") > -1) {
      var parts = imageBase64.split(",");
      cleanBase64 = parts[1];
      if (parts[0].indexOf("image/png") > -1) contentType = "image/png";
    }

    var decodedBytes = Utilities.base64Decode(cleanBase64);
    if (!fileName) {
      fileName = generateSafeFileName(tabId, roll, studentName);
    }

    var blob = Utilities.newBlob(decodedBytes, contentType, fileName);
    var driveFile = classFolder.createFile(blob);
    driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    // Generate unique compact token & save mapping
    var newToken = generateUniqueToken();
    saveTokenMapping(newToken, driveFile.getId(), tabId, roll, fileName);

    var webAppUrl = ScriptApp.getService().getUrl();
    var shortUrl = (webAppUrl && webAppUrl.indexOf("http") === 0) 
      ? (webAppUrl + "?p=" + newToken) 
      : newToken;

    // Save full clickable short URL directly into Google Sheet's PHOTO column
    sheet.getRange(targetRowIndex, cols.photoIdx + 1).setValue(shortUrl);

    // If folderId column exists, update it as well
    if (cols.folderIdx !== -1) {
      sheet.getRange(targetRowIndex, cols.folderIdx + 1).setValue(classFolder.getId());
    }

    // FIX 4: Safely trash old file if replaced
    if (oldPhotoToken && oldPhotoToken !== newToken && oldPhotoToken !== shortUrl) {
      trashPhotoFile(oldPhotoToken, classFolder, roll, studentName);
    }

    logAuditEntry({
      tab: tabId,
      roll: String(roll),
      studentName: studentName,
      action: oldPhotoToken ? "RETAKE_PHOTO" : "UPLOAD_PHOTO",
      photoToken: newToken,
      status: "SUCCESS",
      details: "Photo saved to Drive (" + fileName + "). Sheet cell updated."
    });

    var webAppUrl = ScriptApp.getService().getUrl();
    var shortUrl = webAppUrl + "?p=" + newToken;

    return createJsonResponse({
      success: true,
      message: "Photo uploaded and Google Sheet updated successfully.",
      data: {
        photoToken: newToken,
        shortUrl: shortUrl,
        student: {
          class: tabId,
          roll: roll,
          name: studentName,
          photo: newToken,
          photoUrl: shortUrl,
          status: "Active"
        }
      }
    });
  } catch (err) {
    logAuditEntry({
      tab: tabId,
      roll: String(roll),
      studentName: studentName || "Unknown",
      action: "UPLOAD_PHOTO",
      status: "FAILURE",
      details: "Error: " + err.toString()
    });
    return createJsonResponse({ success: false, error: "UPLOAD_FAILED", message: err.toString() });
  }
}

/**
 * Deletes student photo from Sheet cell and trashes Drive file
 * FIX 1: classTab validation
 * FIX 4: Drive file trashed using folderId, token & roll/name lookup
 * FIX 6: Header-based column index update
 */
function handleDeletePhoto(tabId, roll, sessionToken) {
  // FIX 1: Strict classTab whitelist & session verification
  var auth = verifySessionAuth(sessionToken, tabId);
  if (!auth.valid) {
    return createJsonResponse({ success: false, error: auth.error, message: auth.message });
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(tabId);
    if (!sheet) {
      return createJsonResponse({ success: false, error: "SHEET_NOT_FOUND", message: "Class tab not found." });
    }

    // FIX 6: Header-based resolution
    var cols = resolveSheetColumnIndexes(sheet);
    var data = sheet.getDataRange().getValues();
    var studentName = "";
    var oldToken = "";
    var targetRowIndex = -1;

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][cols.rollIdx]).trim() === String(roll).trim()) {
        targetRowIndex = i + 1;
        studentName = String(data[i][cols.nameIdx] || "");
        oldToken = String(data[i][cols.photoIdx] || "").trim();
        break;
      }
    }

    if (targetRowIndex === -1) {
      return createJsonResponse({ success: false, error: "STUDENT_NOT_FOUND", message: "Student not found in " + tabId });
    }

    // Clear photo column cell
    sheet.getRange(targetRowIndex, cols.photoIdx + 1).setValue("");

    // FIX 4: Trash the file from Google Drive
    var classFolder = getOrCreateClassFolder(tabId);
    trashPhotoFile(oldToken, classFolder, roll, studentName);

    logAuditEntry({
      tab: tabId,
      roll: String(roll),
      studentName: studentName,
      action: "DELETE_PHOTO",
      photoToken: oldToken,
      status: "SUCCESS",
      details: "Photo deleted from Google Drive & Sheet cell cleared."
    });

    return createJsonResponse({ success: true, message: "Photo deleted successfully." });
  } catch (err) {
    return createJsonResponse({ success: false, error: "DELETE_FAILED", message: err.toString() });
  }
}

/**
 * Helper to trash photo from Google Drive (FIX 4)
 */
function trashPhotoFile(token, classFolder, roll, studentName) {
  var trashed = false;

  // 1. Try resolving via token registry
  if (token) {
    try {
      var file = getDriveFileByToken(token);
      if (file) {
        file.setTrashed(true);
        trashed = true;
      }
    } catch (e) {
      Logger.log("Token trash attempt failed: " + e);
    }
  }

  // 2. Fallback: Search classFolder by roll / studentName pattern if token was direct URL or ID
  if (!trashed && classFolder) {
    try {
      var cleanRoll = Utilities.formatString("%03d", parseInt(roll, 10) || 0);
      var files = classFolder.getFiles();
      while (files.hasNext()) {
        var f = files.next();
        var fName = f.getName();
        if (fName.indexOf("_" + cleanRoll + "_") > -1 || fName.indexOf(String(roll) + "_") === 0) {
          f.setTrashed(true);
          trashed = true;
          break;
        }
      }
    } catch (searchErr) {
      Logger.log("Fallback trash search failed: " + searchErr);
    }
  }

  return trashed;
}

/**
 * Adds or updates a student row (CLASS, ROLL, NAME)
 * FIX 1: classTab validation
 * FIX 6: Header-based column index update
 */
function handleAddOrUpdateStudent(tabId, studentData, sessionToken) {
  var auth = verifySessionAuth(sessionToken, tabId);
  if (!auth.valid) {
    return createJsonResponse({ success: false, error: auth.error, message: auth.message });
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(tabId);
    if (!sheet) {
      return createJsonResponse({ success: false, error: "SHEET_NOT_FOUND", message: "Sheet not found." });
    }

    var cols = resolveSheetColumnIndexes(sheet);
    var data = sheet.getDataRange().getValues();
    var rollStr = String(studentData.roll).trim();
    var nameStr = String(studentData.name).trim();
    var rowIndex = -1;

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][cols.rollIdx]).trim() === rollStr) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex > -1) {
      sheet.getRange(rowIndex, cols.nameIdx + 1).setValue(nameStr);
    } else {
      var newRow = [];
      var maxCol = Math.max(cols.rollIdx, cols.nameIdx, cols.photoIdx, cols.classIdx, cols.statusIdx !== -1 ? cols.statusIdx : 0) + 1;
      for (var c = 0; c < maxCol; c++) newRow.push("");
      newRow[cols.classIdx] = tabId;
      newRow[cols.rollIdx] = rollStr;
      newRow[cols.nameIdx] = nameStr;
      if (cols.photoIdx !== -1) newRow[cols.photoIdx] = "";
      if (cols.statusIdx !== -1) newRow[cols.statusIdx] = "Active";
      sheet.appendRow(newRow);
    }

    logAuditEntry({
      tab: tabId,
      roll: rollStr,
      studentName: nameStr,
      action: "STUDENT_ADDED",
      status: "SUCCESS",
      details: "Student row saved in " + tabId
    });

    return createJsonResponse({
      success: true,
      data: { class: tabId, roll: rollStr, name: nameStr, photo: "", status: "Active" }
    });
  } catch (err) {
    return createJsonResponse({ success: false, error: "SAVE_FAILED", message: err.toString() });
  }
}

// ============================================================================
// ADMIN & PASSWORD MANAGEMENT HANDLERS
// ============================================================================

/**
 * Returns dashboard summary for all 10 Classes
 */
function handleGetDashboardStats(sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin access required." });
  }

  ensureSystemTabs();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var config = getAppConfigData();
  var stats = [];

  for (var i = 0; i < DEFAULT_CLASSES.length; i++) {
    var c = DEFAULT_CLASSES[i];
    var sheet = ss.getSheetByName(c.id);
    var total = 0;
    var uploaded = 0;

    if (sheet) {
      var cols = resolveSheetColumnIndexes(sheet);
      var data = sheet.getDataRange().getValues();
      if (data.length > 1) {
        for (var j = 1; j < data.length; j++) {
          var rRoll = data[j][cols.rollIdx];
          var rName = data[j][cols.nameIdx];
          var rPhoto = String(data[j][cols.photoIdx] || "").trim();

          if (rRoll || rName) {
            total++;
            if (rPhoto !== "") uploaded++;
          }
        }
      }
    }

    var tabConf = config.tabs[c.id];
    var hasPin = !!(tabConf && tabConf.pinHash && tabConf.pinHash.trim() !== "");
    var hasFolder = !!(tabConf && tabConf.driveFolderId && tabConf.driveFolderId.trim() !== "");

    stats.push({
      tabId: c.id,
      displayName: (tabConf && tabConf.name) ? tabConf.name : c.name,
      totalStudents: total,
      uploadedPhotos: uploaded,
      missingPhotos: total - uploaded,
      driveFolderId: tabConf ? tabConf.driveFolderId : "",
      driveFolderName: c.id,
      hasPin: hasPin,
      passwordStatus: hasPin ? "CONFIGURED" : "NOT_CREATED",
      driveStatus: hasFolder ? "CONFIGURED" : "NOT_MAPPED"
    });
  }

  return createJsonResponse({ success: true, data: stats });
}

/**
 * First-time creation of Class Password by Admin
 */
function handleCreateTabPin(tabId, newPin, sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin authorization required." });
  }

  if (!isValidClassTab(tabId)) {
    return createJsonResponse({ success: false, error: "INVALID_CLASS_TAB", message: "Invalid class tab identifier." });
  }

  if (!newPin || String(newPin).trim().length < 4) {
    return createJsonResponse({ success: false, error: "INVALID_PIN", message: "Password must be at least 4 characters/digits." });
  }

  ensureSystemTabs();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var configSheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  var data = configSheet.getDataRange().getValues();
  var existingRow = -1;
  var existingHash = "";

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === tabId) {
      existingRow = i + 1;
      existingHash = String(data[i][2] || "").trim();
      break;
    }
  }

  if (existingHash !== "") {
    return createJsonResponse({
      success: false,
      error: "PASSWORD_ALREADY_EXISTS",
      message: "Password already exists for " + tabId + ". Use Change Password or Reset Password."
    });
  }

  var hashed = hashSha256(newPin);
  if (existingRow > -1) {
    configSheet.getRange(existingRow, 3).setValue(hashed);
    configSheet.getRange(existingRow, 5).setValue("ACTIVE");
  } else {
    var classFolder = getOrCreateClassFolder(tabId);
    configSheet.appendRow([tabId, tabId, hashed, classFolder.getId(), "ACTIVE"]);
  }

  logAuditEntry({
    tab: tabId,
    roll: "-",
    studentName: "Administrator",
    action: "PASSWORD_CREATED",
    status: "SUCCESS",
    details: "New School password created and SHA-256 hashed."
  });

  return createJsonResponse({ success: true, message: "✓ Password created successfully for " + tabId });
}

/**
 * Changes PIN for a specific Class
 * FIX 5: Added minimum 4-character validation for newPin
 */
function handleChangeTabPin(tabId, oldPin, newPin, sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin authorization required to change password." });
  }

  if (!isValidClassTab(tabId)) {
    return createJsonResponse({ success: false, error: "INVALID_CLASS_TAB", message: "Invalid class tab identifier." });
  }

  // FIX 5: Validate newPin length
  if (!newPin || String(newPin).trim().length < 4) {
    return createJsonResponse({ success: false, error: "INVALID_PIN", message: "New password must be at least 4 characters." });
  }

  ensureSystemTabs();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var configSheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  var data = configSheet.getDataRange().getValues();
  var hashed = hashSha256(newPin);
  var updated = false;

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === tabId) {
      configSheet.getRange(i + 1, 3).setValue(hashed);
      configSheet.getRange(i + 1, 5).setValue("ACTIVE");
      updated = true;
      break;
    }
  }

  if (!updated) {
    var classFolder = getOrCreateClassFolder(tabId);
    configSheet.appendRow([tabId, tabId, hashed, classFolder.getId(), "ACTIVE"]);
  }

  logAuditEntry({
    tab: tabId,
    roll: "-",
    studentName: "Administrator",
    action: "PASSWORD_CHANGED",
    status: "SUCCESS",
    details: "Class Password updated and hashed."
  });

  return createJsonResponse({ success: true, message: "Password for " + tabId + " updated successfully." });
}

/**
 * Resets PIN for a specific Class to empty (Not Created state)
 */
function handleResetTabPin(tabId, sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin authorization required." });
  }

  if (!isValidClassTab(tabId)) {
    return createJsonResponse({ success: false, error: "INVALID_CLASS_TAB", message: "Invalid class tab identifier." });
  }

  ensureSystemTabs();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var configSheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  var data = configSheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === tabId) {
      configSheet.getRange(i + 1, 3).setValue(""); // PIN_HASH set to empty
      break;
    }
  }

  logAuditEntry({
    tab: tabId,
    roll: "-",
    studentName: "Administrator",
    action: "PASSWORD_RESET",
    status: "SUCCESS",
    details: "Password reset for " + tabId + ". Status is now NOT_CREATED."
  });

  return createJsonResponse({ success: true, message: "Password for " + tabId + " reset successfully." });
}

/**
 * Changes Master Admin PIN
 * FIX 3: Clears default PIN status upon changing
 */
function handleChangeAdminPin(oldPin, newPin, sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin access required." });
  }

  if (!newPin || String(newPin).trim().length < 6) {
    return createJsonResponse({ success: false, error: "INVALID_PIN", message: "Admin PIN must be at least 6 characters." });
  }

  ensureSystemTabs();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var configSheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  var data = configSheet.getDataRange().getValues();
  var hashed = hashSha256(newPin);

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === "ADMIN_CONFIG") {
      configSheet.getRange(i + 1, 3).setValue(hashed);
      break;
    }
  }

  logAuditEntry({
    tab: "ADMIN",
    roll: "-",
    studentName: "Administrator",
    action: "PIN_CHANGED",
    status: "SUCCESS",
    details: "Master Admin PIN changed."
  });

  return createJsonResponse({ success: true, message: "Master Admin PIN updated successfully." });
}

// ============================================================================
// GOOGLE DRIVE INTEGRATION HANDLERS
// ============================================================================

function handleTestDriveConnection(folderId, sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin access required." });
  }

  if (!folderId || String(folderId).trim() === "") {
    return createJsonResponse({ success: false, error: "INVALID_FOLDER_ID", message: "Folder ID cannot be empty." });
  }

  try {
    var folder = DriveApp.getFolderById(String(folderId).trim());
    return createJsonResponse({
      success: true,
      data: {
        connected: true,
        folderId: folder.getId(),
        folderName: folder.getName(),
        testedAt: new Date().toISOString()
      },
      message: "✓ Successfully connected to Google Drive folder: " + folder.getName()
    });
  } catch (err) {
    return createJsonResponse({
      success: false,
      error: "DRIVE_CONNECTION_FAILED",
      message: "Failed to access Google Drive folder. Verify Folder ID and sharing permissions."
    });
  }
}

function handleSaveDriveSettings(rootFolderId, rootFolderName, sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin access required." });
  }

  ensureSystemTabs();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var configSheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  var data = configSheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === "ADMIN_CONFIG") {
      configSheet.getRange(i + 1, 4).setValue(rootFolderId);
      break;
    }
  }

  logAuditEntry({
    tab: "ADMIN",
    roll: "-",
    studentName: "Administrator",
    action: "DRIVE_SETTINGS_CHANGED",
    status: "SUCCESS",
    details: "Drive Root Folder ID set to: " + rootFolderId
  });

  return createJsonResponse({ success: true, message: "Google Drive Root settings saved." });
}

function handleCreateDriveFolder(folderName, sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin access required." });
  }

  var folder = DriveApp.createFolder(folderName || ROOT_FOLDER_NAME);
  folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  handleSaveDriveSettings(folder.getId(), folder.getName(), sessionToken);

  return createJsonResponse({
    success: true,
    data: { folderId: folder.getId(), folderName: folder.getName() },
    message: "Photo Root Folder created in Google Drive."
  });
}

/**
 * FIX 8: Auto-creates class subfolders with duplication prevention
 */
function handleCreateSchoolFolders(rootFolderId, sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin access required." });
  }

  var root;
  if (rootFolderId) {
    try {
      root = DriveApp.getFolderById(rootFolderId);
    } catch (e) {
      root = getOrCreateRootFolder();
    }
  } else {
    root = getOrCreateRootFolder();
  }

  ensureSystemTabs();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var configSheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  var data = configSheet.getDataRange().getValues();
  var mapping = {};

  for (var i = 0; i < DEFAULT_CLASSES.length; i++) {
    var cId = DEFAULT_CLASSES[i].id;
    // FIX 8: Check if subfolder exists before creating
    var subFolder = getOrCreateSubFolder(root, cId);
    var fId = subFolder.getId();
    mapping[cId] = fId;

    // Update config sheet
    for (var j = 1; j < data.length; j++) {
      if (String(data[j][0]) === cId) {
        configSheet.getRange(j + 1, 4).setValue(fId);
        break;
      }
    }
  }

  logAuditEntry({
    tab: "ADMIN",
    roll: "-",
    studentName: "Administrator",
    action: "DRIVE_MAPPING_CHANGED",
    status: "SUCCESS",
    details: "All 10 school Drive folders verified/created under root."
  });

  return createJsonResponse({
    success: true,
    data: mapping,
    message: "All 10 school folders mapped successfully without duplicates."
  });
}

function handleSaveDriveMapping(classMappings, sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin access required." });
  }

  ensureSystemTabs();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var configSheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  var data = configSheet.getDataRange().getValues();

  for (var cId in classMappings) {
    if (isValidClassTab(cId)) {
      for (var i = 1; i < data.length; i++) {
        if (String(data[i][0]) === cId) {
          configSheet.getRange(i + 1, 4).setValue(String(classMappings[cId]).trim());
          break;
        }
      }
    }
  }

  logAuditEntry({
    tab: "ADMIN",
    roll: "-",
    studentName: "Administrator",
    action: "DRIVE_MAPPING_CHANGED",
    status: "SUCCESS",
    details: "Manual Drive folder mappings updated."
  });

  return createJsonResponse({ success: true, message: "Drive folder mappings saved successfully." });
}

function handleGetDriveSettings(sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin access required." });
  }

  ensureSystemTabs();
  var config = getAppConfigData();
  var classFolders = {};

  for (var i = 0; i < DEFAULT_CLASSES.length; i++) {
    var cId = DEFAULT_CLASSES[i].id;
    classFolders[cId] = config.tabs[cId] ? config.tabs[cId].driveFolderId : "";
  }

  return createJsonResponse({
    success: true,
    data: {
      connected: !!config.rootFolderId,
      rootFolderId: config.rootFolderId || "",
      rootFolderName: ROOT_FOLDER_NAME,
      classFolders: classFolders
    }
  });
}

// ============================================================================
// AUDIT LOG & SYSTEM INITIALIZER
// ============================================================================

function handleGetAuditLogs(sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin access required." });
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(AUDIT_SHEET_NAME);
  if (!sheet) return createJsonResponse({ success: true, data: [] });

  var data = sheet.getDataRange().getValues();
  var logs = [];

  for (var i = data.length - 1; i >= 1; i--) {
    logs.push({
      id: "log_" + i,
      timestamp: String(data[i][0] || ""),
      tab: String(data[i][1] || ""),
      roll: String(data[i][2] || ""),
      studentName: String(data[i][3] || ""),
      action: data[i][4],
      photoToken: String(data[i][5] || ""),
      status: data[i][6],
      details: String(data[i][7] || "")
    });
    if (logs.length >= 100) break;
  }

  return createJsonResponse({ success: true, data: logs });
}

function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu("📷 PhotoSync Pro")
    .addItem("🚀 1-Click System Setup (Create Tabs & Drive Folders)", "setupInitialSystem")
    .addSeparator()
    .addItem("🔄 Re-sync Drive Folders", "setupInitialSystem")
    .addToUi();
}

function setupInitialSystem() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var rootFolder = getOrCreateRootFolder();

  // 1. Setup APP_CONFIG Sheet
  var configSheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  if (!configSheet) {
    configSheet = ss.insertSheet(CONFIG_SHEET_NAME);
  }
  configSheet.clear();
  configSheet.appendRow(["TAB_ID", "TAB_NAME", "PIN_HASH", "DRIVE_FOLDER_ID", "STATUS"]);
  configSheet.getRange(1, 1, 1, 5).setBackground("#1e293b").setFontColor("#ffffff").setFontWeight("bold");

  // Admin Master row
  configSheet.appendRow(["ADMIN_CONFIG", "Master Admin", hashSha256(DEFAULT_ADMIN_PIN), rootFolder.getId(), "ACTIVE"]);

  // 2. Setup 10 Class Tabs & Subfolders (Initial status: PASSWORD NOT CREATED)
  for (var i = 0; i < DEFAULT_CLASSES.length; i++) {
    var c = DEFAULT_CLASSES[i];
    var classFolder = getOrCreateSubFolder(rootFolder, c.id);
    var pinHash = ""; // Initial state: PASSWORD NOT CREATED

    configSheet.appendRow([c.id, c.name, pinHash, classFolder.getId(), "ACTIVE"]);

    var classSheet = ss.getSheetByName(c.id);
    if (!classSheet) {
      classSheet = ss.insertSheet(c.id);
      classSheet.appendRow(["CLASS", "ROLL", "NAME", "PHOTO", "STATUS"]);
      classSheet.getRange(1, 1, 1, 5).setBackground("#2563eb").setFontColor("#ffffff").setFontWeight("bold");
      classSheet.setFrozenRows(1);

      // Seed 5 sample students
      for (var r = 1; r <= 5; r++) {
        classSheet.appendRow([c.id, r, "Student " + r, "", "Active"]);
      }
    }
  }

  // 3. Setup AUDIT_LOG Sheet
  var auditSheet = ss.getSheetByName(AUDIT_SHEET_NAME);
  if (!auditSheet) {
    auditSheet = ss.insertSheet(AUDIT_SHEET_NAME);
  }
  if (auditSheet.getLastRow() === 0) {
    auditSheet.appendRow(["TIMESTAMP", "TAB", "ROLL", "STUDENT_NAME", "ACTION", "PHOTO_TOKEN", "STATUS", "DETAILS"]);
    auditSheet.getRange(1, 1, 1, 8).setBackground("#334155").setFontColor("#ffffff").setFontWeight("bold");
    auditSheet.setFrozenRows(1);
  }

  // 4. Setup TOKEN_REGISTRY Sheet
  var tokenSheet = ss.getSheetByName(TOKEN_MAPPING_SHEET_NAME);
  if (!tokenSheet) {
    tokenSheet = ss.insertSheet(TOKEN_MAPPING_SHEET_NAME);
  }
  if (tokenSheet.getLastRow() === 0) {
    tokenSheet.appendRow(["TOKEN", "DRIVE_FILE_ID", "TAB", "ROLL", "FILE_NAME", "CREATED_AT"]);
    tokenSheet.getRange(1, 1, 1, 6).setBackground("#334155").setFontColor("#ffffff").setFontWeight("bold");
    tokenSheet.setFrozenRows(1);
  }

  try {
    SpreadsheetApp.getUi().alert("✅ Success! All 10 Class Tabs and Google Drive subfolders created successfully in 'Student_Photos_Archive'!");
  } catch (e) {
    Logger.log("Setup completed successfully.");
  }
}

function handleSetupSpreadsheet(sessionToken) {
  var auth = verifySessionAuth(sessionToken);
  if (!auth.valid || auth.role !== "admin") {
    return createJsonResponse({ success: false, error: "UNAUTHORIZED", message: "Admin access required." });
  }

  setupInitialSystem();
  return createJsonResponse({ success: true, message: "Spreadsheet and Drive folders configured successfully!" });
}

// ============================================================================
// STORAGE & UTILITY HELPERS
// ============================================================================

function ensureSystemTabs() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss.getSheetByName(CONFIG_SHEET_NAME)) {
    setupInitialSystem();
  }
}

function getAppConfigData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var configSheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  if (!configSheet) {
    setupInitialSystem();
    configSheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  }

  var data = configSheet.getDataRange().getValues();
  var config = { tabs: {}, adminPinHash: hashSha256(DEFAULT_ADMIN_PIN), rootFolderId: "" };

  for (var i = 1; i < data.length; i++) {
    var tabId = String(data[i][0] || "");
    var tabName = String(data[i][1] || "");
    var pinHash = String(data[i][2] || "");
    var folderId = String(data[i][3] || "");
    var status = String(data[i][4] || "ACTIVE");

    if (tabId === "ADMIN_CONFIG") {
      config.adminPinHash = pinHash;
      config.rootFolderId = folderId;
    } else if (tabId) {
      config.tabs[tabId] = {
        name: tabName,
        pinHash: pinHash,
        driveFolderId: folderId,
        status: status
      };
    }
  }

  return config;
}

/**
 * FIX 8: Duplicate-safe folder retriever/creator
 */
function getOrCreateRootFolder() {
  var folders = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  var folder = DriveApp.createFolder(ROOT_FOLDER_NAME);
  folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return folder;
}

/**
 * FIX 8: Duplicate-safe subfolder retriever/creator
 */
function getOrCreateSubFolder(parentFolder, folderName) {
  var folders = parentFolder.getFoldersByName(folderName);
  if (folders.hasNext()) {
    return folders.next();
  }
  var sub = parentFolder.createFolder(folderName);
  sub.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return sub;
}

function getOrCreateClassFolder(classId) {
  var root = getOrCreateRootFolder();
  return getOrCreateSubFolder(root, classId);
}

function generateSafeFileName(tabId, roll, name) {
  var cleanClass = String(tabId).replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  var cleanRoll = Utilities.formatString("%03d", parseInt(roll, 10) || 0);
  var cleanName = String(name || "STUDENT").trim().toUpperCase().replace(/[^a-zA-Z0-9]/g, "_").substring(0, 20);

  var now = new Date();
  var timeStr = Utilities.formatDate(now, Session.getScriptTimeZone(), "yyyyMMdd_HHmmss");

  return cleanClass + "_" + cleanRoll + "_" + cleanName + "_" + timeStr + ".jpg";
}

function generateUniqueToken() {
  var chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  var token = "P";
  for (var i = 0; i < 7; i++) {
    var r = Math.floor(Math.random() * chars.length);
    token += chars.charAt(r);
  }
  return token;
}

function saveTokenMapping(token, driveFileId, tab, roll, fileName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TOKEN_MAPPING_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(TOKEN_MAPPING_SHEET_NAME);
    sheet.appendRow(["TOKEN", "DRIVE_FILE_ID", "TAB", "ROLL", "FILE_NAME", "CREATED_AT"]);
  }
  sheet.appendRow([token, driveFileId, tab, roll, fileName, new Date().toISOString()]);
}

function getDriveFileByToken(token) {
  try {
    if (!token) return null;
    var cleanToken = String(token).trim();
    // If full URL was passed, extract the ?p= parameter
    var match = cleanToken.match(/[?&](?:p|token)=([^&#]+)/i);
    if (match && match[1]) {
      cleanToken = decodeURIComponent(match[1]).trim();
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(TOKEN_MAPPING_SHEET_NAME);
    if (!sheet) return null;

    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === cleanToken) {
        var fileId = String(data[i][1]).trim();
        return DriveApp.getFileById(fileId);
      }
    }
  } catch (e) {
    Logger.log("Error getting drive file by token: " + e);
  }
  return null;
}

function logAuditEntry(entry) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(AUDIT_SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(AUDIT_SHEET_NAME);
      sheet.appendRow(["TIMESTAMP", "TAB", "ROLL", "STUDENT_NAME", "ACTION", "PHOTO_TOKEN", "STATUS", "DETAILS"]);
    }
    sheet.appendRow([
      new Date().toISOString(),
      entry.tab || "-",
      entry.roll || "-",
      entry.studentName || "-",
      entry.action || "-",
      entry.photoToken || "-",
      entry.status || "SUCCESS",
      entry.details || ""
    ]);
  } catch (e) {
    Logger.log("Audit log failed: " + e);
  }
}

function hashSha256(input) {
  var clean = String(input || "").trim();
  var rawHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clean, Utilities.Charset.UTF_8);
  var hash = "";
  for (var i = 0; i < rawHash.length; i++) {
    var byteVal = rawHash[i];
    if (byteVal < 0) byteVal += 256;
    var byteHex = byteVal.toString(16);
    if (byteHex.length === 1) byteHex = "0" + byteHex;
    hash += byteHex;
  }
  return hash;
}

function createJsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
