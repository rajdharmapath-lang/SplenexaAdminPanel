let activeToastHandler = null;
let queuedToast = null;

export function showAdminToast(message, type) {
  const text = String(message || '').trim();
  if (!text) return;
  const toast = { message: text, type: type === 'success' ? 'success' : 'error' };
  if (activeToastHandler) {
    activeToastHandler(toast);
  } else {
    queuedToast = toast;
  }
}

export function subscribeToAdminToast(handler) {
  activeToastHandler = handler;
  if (queuedToast) {
    handler(queuedToast);
    queuedToast = null;
  }
  return () => {
    if (activeToastHandler === handler) activeToastHandler = null;
  };
}
