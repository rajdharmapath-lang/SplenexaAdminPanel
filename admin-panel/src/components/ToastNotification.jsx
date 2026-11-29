import { useEffect, useRef, useState } from 'react';
import { subscribeToAdminToast } from '../services/adminToast';

export default function ToastNotification() {
  const [message, setMessage] = useState('');
  const timeoutRef = useRef(null);

  useEffect(() => {
    const unsubscribe = subscribeToAdminToast((nextMessage) => {
      window.clearTimeout(timeoutRef.current);
      setMessage(nextMessage);
      timeoutRef.current = window.setTimeout(() => setMessage(''), 6000);
    });
    return () => {
      unsubscribe();
      window.clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!message) return null;
  return (
    <div className="admin-toast-notification" role="alert" aria-live="assertive" aria-atomic="true">
      <i className="bi bi-exclamation-circle-fill" aria-hidden="true"></i>
      <span>{message}</span>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => {
          window.clearTimeout(timeoutRef.current);
          setMessage('');
        }}
      >
        <i className="bi bi-x-lg" aria-hidden="true"></i>
      </button>
    </div>
  );
}
