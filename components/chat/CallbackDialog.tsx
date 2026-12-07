"use client";

import { useEffect, useRef } from "react";
import "./chat.css";
import { CallbackForm } from "@/components/chat/CallbackForm";

/**
 * "Ring mig upp" from a page button: a small modal in the chat's look. It
 * does not need the chat widget, which mounts only after the cookie choice
 * (and not at all when the chat is switched off).
 */
export function CallbackDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    // Removing the element on unmount also takes it out of the top layer.
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="spc spc-dlg"
      aria-labelledby="spc-dlg-t"
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop (the dialog element itself) closes it.
        if (event.target === event.currentTarget) ref.current?.close();
      }}
    >
      <div className="spc-dlg-in">
        <header className="spc-dlg-head">
          <p className="spc-t" id="spc-dlg-t">
            Ring mig upp
          </p>
          <button className="spc-ib" type="button" aria-label="Stäng" onClick={() => ref.current?.close()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <div className="spc-dlg-body">
          <CallbackForm source="site" onDone={() => ref.current?.close()} doneLabel="Stäng" />
        </div>
      </div>
    </dialog>
  );
}
