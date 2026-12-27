import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type ToastVariant = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  notify: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue>({
  notify: () => undefined,
});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev.slice(-3), { id, message, variant }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0">
        {items.map((item) => {
          const Icon =
            item.variant === 'success'
              ? CheckCircle2
              : item.variant === 'error'
              ? AlertCircle
              : Info;
          const borderClass =
            item.variant === 'success'
              ? 'border-[#B9F34A] bg-white text-[#202124]'
              : item.variant === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#E5E7EB] bg-white text-[#202124]';
          const iconClass =
            item.variant === 'success'
              ? 'text-[#16A34A]'
              : item.variant === 'error'
              ? 'text-[#DC2626]'
              : 'text-[#5F6368]';
          return (
            <div
              key={item.id}
              className={`pointer-events-auto flex items-start gap-2.5 p-3.5 rounded-xl border text-xs shadow-sm ${borderClass}`}
              role="status"
            >
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconClass}`} />
              <span className="flex-1 leading-relaxed font-medium">{item.message}</span>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="text-[#5F6368] hover:text-[#202124] cursor-pointer"
                aria-label="Tutup notifikasi"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
