import { useEffect, useEffectEvent, useId, useRef } from "react";
import type { ReactNode } from "react";

export interface ModalProps {
  title: string;
  /** Called when the browser closes the dialog itself (Escape). */
  onDismiss: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * A modal dialog, open while it is mounted: the parent closes it by unmounting it. The
 * native <dialog> keeps keyboard focus inside, makes the page behind it inert, closes on
 * Escape and gives focus back to the button that opened it.
 */
export function Modal({ title, onDismiss, children, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const dismiss = useEffectEvent(onDismiss);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (!dialog.open) dialog.showModal();
    const onClose = () => {
      // "close" is queued, not immediate: a late one from a previous close() (React mounts
      // twice in development) must not dismiss the dialog that was opened again since.
      if (dialog.open) return;
      dismiss();
    };
    dialog.addEventListener("close", onClose);
    return () => {
      dialog.removeEventListener("close", onClose);
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={className === undefined ? "modal" : `modal ${className}`}
      aria-labelledby={titleId}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}
