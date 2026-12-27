import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calculator, HardDrive, ShieldCheck } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';

export function AuthPage() {
  const { authReady, firebaseUser, isAdmin, signInWithGoogle } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authReady && firebaseUser) {
      navigate(isAdmin ? '/admin' : '/app', { replace: true });
    }
  }, [authReady, firebaseUser, isAdmin, navigate]);

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    try {
      const resolved = await signInWithGoogle();
      if (resolved) {
        notify(`Selamat datang, ${resolved.displayName}.`, 'success');
        navigate(resolved.role === 'admin' ? '/admin' : '/app', { replace: true });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (!message.includes('popup-closed-by-user')) {
        notify(message, 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F6] flex flex-col">
      <header className="h-16 bg-white border-b border-[#E5E7EB] px-4 sm:px-8 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 text-sm font-bold text-[#202124]">
          <div className="w-8 h-8 rounded-lg bg-[#B9F34A] flex items-center justify-center">
            <Calculator className="w-4 h-4" />
          </div>
          <span>RAB GENERATOR</span>
        </Link>
        <Link to="/">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Beranda</span>
          </Button>
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-2xl p-7 sm:p-8 space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#202124]">
              Masuk ke Workspace
            </h1>
            <p className="text-xs text-[#5F6368] leading-relaxed">
              Gunakan akun Google Anda untuk mengakses panel Pelanggan atau Admin RAB GENERATOR. Akun baru otomatis mendapatkan akses Free Trial 14 hari.
            </p>
          </div>

          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={handleGoogleSignIn}
            disabled={submitting}
          >
            <span>{submitting ? 'Menghubungkan ke Google...' : 'Lanjutkan dengan Google'}</span>
          </Button>

          <div className="pt-4 border-t border-[#E5E7EB] space-y-3 text-xs text-[#5F6368]">
            <div className="flex items-start gap-2.5">
              <HardDrive className="w-4 h-4 text-[#202124] shrink-0 mt-0.5" />
              <span>
                Seluruh dokumen RAB dan database harga pribadi Anda tersimpan privat di IndexedDB browser per akun dan tetap ada saat Anda logout.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#202124] shrink-0 mt-0.5" />
              <span>
                Autentikasi dilindungi Firebase Auth. Hak akses Admin dan Pelanggan divalidasi oleh aturan keamanan database.
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
