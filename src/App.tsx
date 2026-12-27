import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/ui/Toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AdminCategories } from './pages/admin/AdminCategories';
import { AdminCustomers } from './pages/admin/AdminCustomers';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminAhspDatabase, AdminResourceDatabase } from './pages/admin/AdminMasterDatabase';
import { AdminPlans } from './pages/admin/AdminPlans';
import { AdminSiteSettings } from './pages/admin/AdminSiteSettings';
import { AdminTemplates } from './pages/admin/AdminTemplates';
import { AdminTransactions } from './pages/admin/AdminTransactions';
import { AdminTripaySettings } from './pages/admin/AdminTripaySettings';
import { CustomerBackup } from './pages/customer/CustomerBackup';
import { CustomerDashboard } from './pages/customer/CustomerDashboard';
import { CustomerHistory } from './pages/customer/CustomerHistory';
import { CustomerPersonalDb } from './pages/customer/CustomerPersonalDb';
import { CustomerProfile } from './pages/customer/CustomerProfile';
import { CustomerProjects } from './pages/customer/CustomerProjects';
import { CustomerSubscription } from './pages/customer/CustomerSubscription';
import { CustomerTemplates } from './pages/customer/CustomerTemplates';
import { RabEditorPage } from './pages/customer/RabEditorPage';
import { RabGeneratorWizard } from './pages/customer/RabGeneratorWizard';
import { AuthPage } from './pages/public/AuthPage';
import { LandingPage } from './pages/public/LandingPage';

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white text-sm text-[#5F6368]">
      Memuat sesi RAB GENERATOR...
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { authReady, firebaseUser } = useAuth();
  if (!authReady) return <LoadingScreen />;
  if (!firebaseUser) return <Navigate to="/masuk" replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { authReady, firebaseUser, isAdmin } = useAuth();
  if (!authReady) return <LoadingScreen />;
  if (!firebaseUser) return <Navigate to="/masuk" replace />;
  if (!isAdmin) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/masuk" element={<AuthPage />} />

              {/* Admin Role */}
              <Route path="/admin" element={<RequireAdmin><AdminDashboard /></RequireAdmin>} />
              <Route path="/admin/pelanggan" element={<RequireAdmin><AdminCustomers /></RequireAdmin>} />
              <Route path="/admin/paket" element={<RequireAdmin><AdminPlans /></RequireAdmin>} />
              <Route path="/admin/transaksi" element={<RequireAdmin><AdminTransactions /></RequireAdmin>} />
              <Route path="/admin/ahsp" element={<RequireAdmin><AdminAhspDatabase /></RequireAdmin>} />
              <Route path="/admin/material" element={<RequireAdmin><AdminResourceDatabase type="material" /></RequireAdmin>} />
              <Route path="/admin/tenaga-kerja" element={<RequireAdmin><AdminResourceDatabase type="labor" /></RequireAdmin>} />
              <Route path="/admin/peralatan" element={<RequireAdmin><AdminResourceDatabase type="equipment" /></RequireAdmin>} />
              <Route path="/admin/template" element={<RequireAdmin><AdminTemplates /></RequireAdmin>} />
              <Route path="/admin/kategori" element={<RequireAdmin><AdminCategories /></RequireAdmin>} />
              <Route path="/admin/tripay" element={<RequireAdmin><AdminTripaySettings /></RequireAdmin>} />
              <Route path="/admin/website" element={<RequireAdmin><AdminSiteSettings section="website" /></RequireAdmin>} />
              <Route path="/admin/seo" element={<RequireAdmin><AdminSiteSettings section="seo" /></RequireAdmin>} />
              <Route path="/admin/sistem" element={<RequireAdmin><AdminSiteSettings section="system" /></RequireAdmin>} />

              {/* Customer Role */}
              <Route path="/app" element={<RequireAuth><CustomerDashboard /></RequireAuth>} />
              <Route path="/app/buat-rab" element={<RequireAuth><RabGeneratorWizard /></RequireAuth>} />
              <Route path="/app/rab/:rabId" element={<RequireAuth><RabEditorPage /></RequireAuth>} />
              <Route path="/app/proyek" element={<RequireAuth><CustomerProjects /></RequireAuth>} />
              <Route path="/app/database" element={<RequireAuth><CustomerPersonalDb /></RequireAuth>} />
              <Route path="/app/template" element={<RequireAuth><CustomerTemplates /></RequireAuth>} />
              <Route path="/app/riwayat" element={<RequireAuth><CustomerHistory /></RequireAuth>} />
              <Route path="/app/backup" element={<RequireAuth><CustomerBackup /></RequireAuth>} />
              <Route path="/app/langganan" element={<RequireAuth><CustomerSubscription /></RequireAuth>} />
              <Route path="/app/profil" element={<RequireAuth><CustomerProfile /></RequireAuth>} />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
