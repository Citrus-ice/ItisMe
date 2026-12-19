import { useEffect } from 'react';
import { Check, AlertCircle, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'default' | 'success' | 'error';
}

interface ToastProps {
  toast: ToastMessage | null;
  onClose: () => void;
}

export function Toast({ toast, onClose }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(onClose, 2200);
    return () => window.clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;

  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[120] -translate-x-1/2">
      <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-[12.5px] font-medium text-white shadow-[0_4px_16px_rgba(0,0,0,0.14)]">
        {toast.tone === 'success' && <Check className="h-3.5 w-3.5 text-emerald-400" />}
        {toast.tone === 'error' && <AlertCircle className="h-3.5 w-3.5 text-rose-400" />}
        {(!toast.tone || toast.tone === 'default') && <Info className="h-3.5 w-3.5 text-zinc-400" />}
        <span>{toast.text}</span>
      </div>
    </div>
  );
}
