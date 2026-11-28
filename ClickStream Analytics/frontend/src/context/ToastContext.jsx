import React, { createContext, useContext } from 'react';
import { Toaster, toast as sonnerToast } from 'sonner';
import { useTheme } from './ThemeContext';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const { theme } = useTheme();

  const api = {
    success: (title, description) =>
      sonnerToast.success(title, description ? { description } : undefined),
    error: (title, description) =>
      sonnerToast.error(title, description ? { description } : undefined),
    info: (title, description) =>
      sonnerToast.info(title, description ? { description } : undefined),
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <Toaster
        position="bottom-right"
        theme={theme === 'dark' ? 'dark' : 'light'}
        richColors
        closeButton
        toastOptions={{
          style: {
            borderRadius: '14px',
            backdropFilter: 'blur(18px)',
            background: theme === 'dark' ? 'rgba(16, 20, 29, 0.92)' : 'rgba(255, 255, 255, 0.95)',
            border: theme === 'dark' ? '1px solid rgba(217, 226, 242, 0.1)' : '1px solid rgba(15, 23, 42, 0.08)',
          },
        }}
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      success: () => {},
      error: () => {},
      info: () => {},
    };
  }
  return ctx;
}
