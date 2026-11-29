let activeToastHandler = null;
let queuedToast = null;

export function showAdminToast(message) {
  const text = String(message || '').trim();
  if (!text) return;
  if (activeToastHandler) {
    activeToastHandler(text);
  } else {
    queuedToast = text;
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
