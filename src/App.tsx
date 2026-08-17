import React, { useState, useEffect, useCallback } from 'react';
import { 
  AuthSession, 
  Student, 
  AppConfig, 
  UploadProgressState 
} from './types';
import { api, getStoredAppConfig } from './services/api';
import { Navbar } from './components/Navbar';
import { LoginView } from './components/LoginView';
import { StudentListView } from './components/StudentListView';
import { CameraCaptureModal } from './components/CameraCaptureModal';
import { UploadProgressModal } from './components/UploadProgressModal';
import { PhotoLightboxModal } from './components/PhotoLightboxModal';
import { AdminPanelView } from './components/AdminPanelView';
import { SettingsModal } from './components/SettingsModal';
import { ShortUrlResolverModal } from './components/ShortUrlResolverModal';
import { AddStudentModal } from './components/AddStudentModal';

const SESSION_STORAGE_KEY = 'gapp_active_session_v1';

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => {
    const saved = localStorage.getItem(SESSION_STORAGE_KEY);
    if (saved) {
      try {
        const parsed: AuthSession = JSON.parse(saved);
        if (parsed.expiresAt > Date.now()) {
          return parsed;
        }
      } catch (e) {
        // ignore
      }
    }
    return null;
  });

  const [config, setConfig] = useState<AppConfig>(getStoredAppConfig());
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  // Active Modals & Views
  const [cameraStudent, setCameraStudent] = useState<Student | null>(null);
  const [lightboxStudent, setLightboxStudent] = useState<Student | null>(null);
  const [showAdminPanel, setShowAdminPanel] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showResolver, setShowResolver] = useState<boolean>(false);
  const [showAddStudent, setShowAddStudent] = useState<boolean>(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [urlToken, setUrlToken] = useState<string>('');

  // Stepped upload progress state
  const [uploadProgress, setUploadProgress] = useState<UploadProgressState>({
    stage: 'idle',
    progressPercent: 0,
    message: '',
  });

  // Check URL query parameters for short token direct lookup (e.g. ?p=P8K3X92A)
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const pToken = urlParams.get('p');
      if (pToken && pToken.trim()) {
        const cleanToken = pToken.trim().toUpperCase();
        setUrlToken(cleanToken);
        setShowResolver(true);
      }
    } catch (e) {
      // ignore
    }
  }, []);

  // Save session changes
  useEffect(() => {
    if (session) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, [session]);

  // Load students whenever active class or session changes
  const loadStudents = useCallback(async () => {
    if (!session) return;
    const targetClass = session.classTab || 'CLASS_01';
    setLoading(true);

    try {
      const res = await api.getStudents(targetClass, session.token);
      if (res.success && res.data) {
        setStudents(res.data);
      } else {
        if (res.error === 'SESSION_EXPIRED') {
          handleLogout();
        }
      }
    } catch (err) {
      console.error('Failed to load students:', err);
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      if (session.role === 'admin' && !session.classTab) {
        setShowAdminPanel(true);
      } else {
        setShowAdminPanel(false);
        loadStudents();
      }
    }
  }, [session, loadStudents]);

  const handleLoginSuccess = (newSession: AuthSession) => {
    setSession(newSession);
  };

  const handleLogout = () => {
    setSession(null);
    setStudents([]);
    setShowAdminPanel(false);
  };

  // Switch class view as Admin
  const handleAdminSelectClass = (tabId: string) => {
    if (!session) return;
    setSession({
      ...session,
      classTab: tabId,
      displayName: `Class ${tabId.replace('CLASS_', '')}`,
    });
    setShowAdminPanel(false);
  };

  // Complete photo capture & stepped upload workflow
  const handlePhotoCaptured = async (
    blob: Blob,
    dataUrl: string,
    stats: { originalSize: number; compressedSize: number }
  ) => {
    if (!cameraStudent || !session) return;

    const studentToUpdate = cameraStudent;
    setCameraStudent(null); // Close camera modal

    // Step 1: Preparing
    setUploadProgress({
      stage: 'optimizing',
      progressPercent: 20,
      message: 'Optimizing and compressing JPEG portrait...',
    });

    try {
      // Step 2: Google Drive Uploading
      setTimeout(() => {
        setUploadProgress((prev) => ({
          ...prev,
          stage: 'uploading_drive',
          progressPercent: 50,
          message: `Uploading to Google Drive sub-folder (${studentToUpdate.class})...`,
        }));
      }, 400);

      // Convert blob to base64
      const reader = new FileReader();
      reader.readAsDataURL(blob);

      reader.onloadend = async () => {
        const base64Data = reader.result as string;

        // Step 3 & 4: Token generation & Sheet row update
        setUploadProgress((prev) => ({
          ...prev,
          stage: 'generating_token',
          progressPercent: 75,
          message: 'Generating unique compact token and syncing Google Sheet...',
        }));

        const response = await api.uploadPhoto(
          studentToUpdate.class,
          studentToUpdate.roll,
          studentToUpdate.name,
          base64Data,
          session.token
        );

        if (response.success && response.data) {
          const { photoToken, shortUrl, student: updatedStudent } = response.data;

          // Update in-memory student list
          setStudents((prev) =>
            prev.map((s) =>
              String(s.roll) === String(studentToUpdate.roll)
                ? { ...s, photo: photoToken, photoUrl: dataUrl }
                : s
            )
          );

          // Step 5: Completed
          setUploadProgress({
            stage: 'completed',
            progressPercent: 100,
            message: `Photo uploaded successfully! Short token: ${photoToken}`,
            photoToken,
            photoUrl: shortUrl || api.getPhotoShortUrl(photoToken),
          });

          // Refresh latest list from backend
          loadStudents();
        } else {
          setUploadProgress({
            stage: 'error',
            progressPercent: 100,
            message: 'Failed to upload photo to Google Drive / Sheet.',
            error: response.message || response.error || 'Upload error',
          });
        }
      };
    } catch (err: any) {
      setUploadProgress({
        stage: 'error',
        progressPercent: 100,
        message: 'Upload failed.',
        error: err.message,
      });
    }
  };

  const handleDeletePhoto = async (student: Student) => {
    if (!session) return;
    try {
      const res = await api.deletePhoto(student.class, student.roll, session.token);
      if (res.success) {
        setStudents((prev) =>
          prev.map((s) =>
            String(s.roll) === String(student.roll) ? { ...s, photo: '', photoUrl: '' } : s
          )
        );
        loadStudents();
      }
    } catch (e) {
      console.error('Delete photo failed:', e);
    }
  };

  const handleSaveStudent = async (studentData: { roll: string | number; name: string }) => {
    if (!session) return;
    const targetClass = session.classTab || 'CLASS_01';
    const res = await api.addOrUpdateStudent(targetClass, studentData, session.token);
    if (res.success && res.data) {
      loadStudents();
    } else {
      throw new Error(res.message || 'Failed to save student.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* Header */}
      <Navbar
        session={session}
        config={config}
        onLogout={handleLogout}
        onOpenAdmin={() => setShowAdminPanel(true)}
        onOpenSettings={() => setShowSettings(true)}
        onOpenResolver={() => setShowResolver(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {!session ? (
          /* Login Screen */
          <LoginView
            onLoginSuccess={handleLoginSuccess}
            onOpenSettings={() => setShowSettings(true)}
          />
        ) : showAdminPanel ? (
          /* Admin Panel */
          <AdminPanelView
            session={session}
            onSelectClassToManage={handleAdminSelectClass}
            onClose={() => setShowAdminPanel(false)}
          />
        ) : (
          /* Class Student Dashboard */
          <StudentListView
            session={session}
            students={students}
            loading={loading}
            onRefresh={loadStudents}
            onSelectStudentForCamera={(student) => setCameraStudent(student)}
            onViewPhotoLightbox={(student) => setLightboxStudent(student)}
            onOpenAddStudent={() => {
              setEditingStudent(null);
              setShowAddStudent(true);
            }}
          />
        )}
      </main>

      {/* Camera Capture Modal (Native + Viewfinder) */}
      {cameraStudent && (
        <CameraCaptureModal
          student={cameraStudent}
          isOpen={!!cameraStudent}
          onClose={() => setCameraStudent(null)}
          onPhotoCaptured={handlePhotoCaptured}
        />
      )}

      {/* Upload Stepped Progress Modal */}
      <UploadProgressModal
        state={uploadProgress}
        onClose={() => setUploadProgress({ stage: 'idle', progressPercent: 0, message: '' })}
        onViewPhoto={() => {
          if (uploadProgress.photoToken) {
            const found = students.find((s) => s.photo === uploadProgress.photoToken);
            if (found) setLightboxStudent(found);
          }
        }}
      />

      {/* Full Photo Lightbox Modal */}
      <PhotoLightboxModal
        student={lightboxStudent}
        isOpen={!!lightboxStudent}
        onClose={() => setLightboxStudent(null)}
        onRetake={(student) => {
          setLightboxStudent(null);
          setCameraStudent(student);
        }}
        onDelete={handleDeletePhoto}
      />

      {/* Add / Edit Student Modal */}
      <AddStudentModal
        currentClass={session?.classTab || 'CLASS_01'}
        isOpen={showAddStudent}
        onClose={() => setShowAddStudent(false)}
        onSave={handleSaveStudent}
        initialStudent={editingStudent}
      />

      {/* Short URL & Token Resolver Tester */}
      <ShortUrlResolverModal
        isOpen={showResolver}
        initialToken={urlToken}
        onClose={() => {
          setShowResolver(false);
          setUrlToken('');
          if (typeof window !== 'undefined' && window.history && window.history.replaceState) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }}
      />

      {/* Apps Script Settings & Deploy Guide */}
      <SettingsModal
        config={config}
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        onConfigUpdated={(newConf) => setConfig(newConf)}
      />
    </div>
  );
}
