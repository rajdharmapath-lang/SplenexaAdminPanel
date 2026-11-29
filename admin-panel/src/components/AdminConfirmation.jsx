import { useEffect, useRef, useState } from 'react';
import { subscribeToAdminConfirmation } from '../services/adminConfirmation';

export default function AdminConfirmation() {
  const [request, setRequest] = useState(null);
  const dialogRef = useRef(null);

  useEffect(() => subscribeToAdminConfirmation(setRequest), []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (request && !dialog.open) dialog.showModal();
    else if (!request && dialog.open) dialog.close();
  }, [request]);

  function finish(confirmed) {
    if (!request) return;
    const currentRequest = request;
    setRequest(null);
    currentRequest.resolve(confirmed);
  }

  return (
    <dialog
      ref={dialogRef}
      className="admin-confirmation-dialog"
      aria-labelledby="admin-confirmation-title"
      onCancel={(event) => {
        event.preventDefault();
        finish(false);
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) finish(false);
      }}
    >
      <div className="admin-confirmation-content">
        <div className="admin-confirmation-icon"><i className="bi bi-exclamation-triangle-fill" aria-hidden="true"></i></div>
        <h2 id="admin-confirmation-title">Confirm deletion</h2>
        <p>{request?.message}</p>
        <div className="admin-confirmation-actions">
          <button type="button" className="admin-confirmation-cancel" autoFocus onClick={() => finish(false)}>Cancel</button>
          <button type="button" className="admin-confirmation-delete" onClick={() => finish(true)}>Delete</button>
        </div>
      </div>
    </dialog>
  );
}
