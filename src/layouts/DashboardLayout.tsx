import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Calculator,
  CreditCard,
  Database,
  FileSpreadsheet,
  FolderKanban,
  Globe,
  HardDrive,
  History,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Package,
  Receipt,
  SearchCode,
  Settings,
  ShieldCheck,
  Tags,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
}

const ADMIN_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard },
  { label: 'Pelanggan', to: '/admin/pelanggan', icon: Users },
  { label: 'Paket Langganan', to: '/admin/paket', icon: CreditCard },
  { label: 'Transaksi', to: '/admin/transaksi', icon: Receipt },
  { label: 'Database AHSP', to: '/admin/ahsp', icon: FileSpreadsheet },
  { label: 'Database Material', to: '/admin/material', icon: Package },
  { label: 'Database Tenaga Kerja', to: '/admin/tenaga-kerja', icon: Users },
  { label: 'Database Peralatan', to: '/admin/peralatan', icon: Wrench },
  { label: 'Template RAB', to: '/admin/template', icon: Layers },
  { label: 'Kategori Proyek', to: '/admin/kategori', icon: Tags },
  { label: 'Pengaturan Tripay', to: '/admin/tripay', icon: ShieldCheck },
  { label: 'Pengaturan Website', to: '/admin/website', icon: Globe },
  { label: 'Pengaturan SEO', to: '/admin/seo', icon: SearchCode },
  { label: 'Pengaturan Sistem', to: '/admin/sistem', icon: Settings },
];

const CUSTOMER_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/app', icon: LayoutDashboard },
  { label: 'Buat RAB', to: '/app/buat-rab', icon: Calculator },
  { label: 'Proyek Saya', to: '/app/proyek', icon: FolderKanban },
  { label: 'Database Saya', to: '/app/database', icon: Database },
  { label: 'Template Saya', to: '/app/template', icon: Layers },
  { label: 'Riwayat RAB', to: '/app/riwayat', icon: History },
  { label: 'Backup Database', to: '/app/backup', icon: HardDrive },
  { label: 'Langganan', to: '/app/langganan', icon: CreditCard },
  { label: 'Profil', to: '/app/profil', icon: User },
];

const CUSTOMER_MOBILE_BOTTOM: NavItem[] = [
  { label: 'Ringkasan', to: '/app', icon: LayoutDashboard },
  { label: 'Buat RAB', to: '/app/buat-rab', icon: Calculator },
  { label: 'Proyek', to: '/app/proyek', icon: FolderKanban },
  { label: 'Backup', to: '/app/backup', icon: HardDrive },
];

const ADMIN_MOBILE_BOTTOM: NavItem[] = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard },
  { label: 'Pelanggan', to: '/admin/pelanggan', icon: Users },
  { label: 'Transaksi', to: '/admin/transaksi', icon: Receipt },
  { label: 'AHSP', to: '/admin/ahsp', icon: FileSpreadsheet },
];

interface DashboardLayoutProps {
  mode: 'admin' | 'customer';
  title: string;
  breadcrumb?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function DashboardLayout({ mode, title, breadcrumb, actions, children }: DashboardLayoutProps) {
  const { profile, firebaseUser, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems = mode === 'admin' ? ADMIN_NAV : CUSTOMER_NAV;
  const mobileBottom = mode === 'admin' ? ADMIN_MOBILE_BOTTOM : CUSTOMER_MOBILE_BOTTOM;

  const isActive = (to: string) => {
    if (to === '/admin' || to === '/app') return location.pathname === to;
    return location.pathname.startsWith(to);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/masuk', { replace: true });
  };

  const renderSidebarContent = (closeAfterClick = false) => (
    <div className="flex flex-col h-full bg-white">
      <div className="px-5 h-16 border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#B9F34A] text-[#202124] flex items-center justify-center shrink-0">
            <Calculator className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#202124] tracking-tight leading-none truncate">
              RAB GENERATOR
            </div>
            <div className="text-[11px] text-[#5F6368] mt-0.5 truncate">
              {mode === 'admin' ? 'Panel Admin' : 'Workspace Pelanggan'}
            </div>
          </div>
        </Link>
        {closeAfterClick && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="p-1.5 rounded-lg text-[#5F6368] hover:bg-[#F4F5F6] cursor-pointer"
            aria-label="Tutup menu"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => closeAfterClick && setDrawerOpen(false)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#B9F34A] text-[#202124] font-semibold'
                  : 'text-[#5F6368] hover:bg-[#F4F5F6] hover:text-[#202124]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#E5E7EB] space-y-2 shrink-0">
        {isAdmin && (
          <Link
            to={mode === 'admin' ? '/app' : '/admin'}
            onClick={() => closeAfterClick && setDrawerOpen(false)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-[#202124] bg-[#F4F5F6] hover:bg-[#E5E7EB] transition-colors whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
            <span>{mode === 'admin' ? 'Buka Workspace Pelanggan' : 'Kembali ke Panel Admin'}</span>
          </Link>
        )}

        <div className="px-2 py-1.5 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#202124] text-white text-xs font-bold flex items-center justify-center shrink-0">
            {(profile?.displayName || firebaseUser?.email || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#202124] truncate">
              {profile?.displayName || 'Pengguna'}
            </div>
            <div className="text-[11px] text-[#5F6368] truncate">
              {firebaseUser?.email || profile?.email || ''}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-[#5F6368] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F5F6] text-[#202124] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 border-r border-[#E5E7EB] sticky top-0 h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#202124]/45"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[264px] max-w-[85vw] h-full border-r border-[#E5E7EB] z-10">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E5E7EB] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E5E7EB] text-[#202124] hover:bg-[#F4F5F6] cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              {breadcrumb && (
                <div className="text-[11px] text-[#5F6368] truncate">{breadcrumb}</div>
              )}
              <h1 className="text-base sm:text-lg font-bold text-[#202124] truncate leading-tight">
                {title}
              </h1>
            </div>
          </div>

          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white border-t border-[#E5E7EB] grid grid-cols-4">
          {mobileBottom.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium whitespace-nowrap ${
                  active ? 'text-[#202124] font-semibold' : 'text-[#5F6368]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#202124]' : 'text-[#5F6368]'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
