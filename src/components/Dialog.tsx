import { type ReactNode, useEffect, useRef } from "react";

/** A window above the page. Escape and a click next to it close it. */
function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    if (!element.open) element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} className="modal" aria-label={title} onCancel={(event) => (event.preventDefault(), onClose())}>
      <div className="modal-box flex flex-col gap-4">
        <h2 className="text-lg font-bold">{title}</h2>
        {children}
      </div>
      <button className="modal-backdrop" tabIndex={-1} aria-label="Close" onClick={onClose} />
    </dialog>
  );
}

export default Dialog;
