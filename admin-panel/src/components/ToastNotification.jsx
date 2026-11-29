import { useEffect, useRef, useState } from 'react';
import { subscribeToAdminToast } from '../services/adminToast';

export default function ToastNotification() {
  const [toast, setToast] = useState(null);
  const timeoutRef = useRef(null);

  useEffect(() => {
    const unsubscribe = subscribeToAdminToast((nextMessage) => {
      window.clearTimeout(timeoutRef.current);
      setToast(nextMessage);
      timeoutRef.current = window.setTimeout(() => setToast(null), 5000);
    });
    return () => {
      unsubscribe();
      window.clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!toast) return null;
  return (
    <div
      className={'admin-toast-notification' + (toast.type === 'success' ? ' is-success' : '')}
      role={toast.type === 'success' ? 'status' : 'alert'}
      aria-live={toast.type === 'success' ? 'polite' : 'assertive'}
      aria-atomic="true"
    >
      <i className={'bi ' + (toast.type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-circle-fill')} aria-hidden="true"></i>
      <span>{toast.message}</span>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => {
          window.clearTimeout(timeoutRef.current);
          setToast(null);
        }}
      >
        <i className="bi bi-x-lg" aria-hidden="true"></i>
      </button>
    </div>
  );
}
