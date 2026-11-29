let activeConfirmationHandler = null;

export function requestAdminConfirmation(message) {
  if (!activeConfirmationHandler) {
    return Promise.reject(new Error('The admin confirmation dialog is unavailable.'));
  }
  return new Promise(function (resolve) {
    activeConfirmationHandler({ message: String(message), resolve: resolve });
  });
}

export function subscribeToAdminConfirmation(handler) {
  activeConfirmationHandler = handler;
  return function unsubscribe() {
    if (activeConfirmationHandler === handler) activeConfirmationHandler = null;
  };
}
