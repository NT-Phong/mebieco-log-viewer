import React, { createContext, useContext, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { SmileySad, Info } from '@phosphor-icons/react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

type ToastType = 'info' | 'warning' | 'error' | 'coming-soon';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
  showComingSoon: () => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    // Auto remove after 3s
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const showComingSoon = useCallback(() => {
    showToast("Tính năng này đang trong quá trình nâng cấp.", 'coming-soon');
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ showToast, showComingSoon }}>
      {children}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 pointer-events-none">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (context === undefined) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

function ToastItem({ toast }: { toast: Toast }) {
  const toastRef = React.useRef<HTMLDivElement>(null);

  useGSAP(() => {
    gsap.fromTo(
      toastRef.current,
      { y: 50, opacity: 0, scale: 0.9 },
      { y: 0, opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(1.5)' }
    );
  }, []);

  const isComingSoon = toast.type === 'coming-soon';

  return (
    <div
      ref={toastRef}
      className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-volume-panel ring-1 ring-inset backdrop-blur-md max-w-sm w-full pointer-events-auto
        ${isComingSoon 
          ? 'bg-surface-panel/95 ring-black/[0.08] text-text-main' 
          : 'bg-surface-panel/95 ring-black/[0.08] text-text-main'
        }`}
    >
      <div className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 
        ${isComingSoon ? 'bg-brand-orange/10 text-brand-orange ring-1 ring-brand-orange/20' : 'bg-brand-blue/10 text-brand-blue ring-1 ring-brand-blue/20'}`}
      >
        {isComingSoon ? <SmileySad size={20} weight="bold" /> : <Info size={20} weight="bold" />}
      </div>
      <p className="text-sm font-medium leading-tight">
        {toast.message}
      </p>
    </div>
  );
}
