import { useCallback, useState } from "react";
import type { ReactNode } from "react";

import { Modal } from "../components/Modal.js";
import { en } from "../i18n/en.js";

export interface ConfirmOptions {
  title: string;
  body: string;
  confirmLabel: string;
  /** Styles the confirm button as destructive (deleting, revoking…). */
  danger?: boolean;
}

interface Pending {
  options: ConfirmOptions;
  resolve: (confirmed: boolean) => void;
}

/**
 * An in-page confirmation instead of the browser's confirm(): it says what will happen in
 * the site's words, names the action on its button, and works where confirm() is blocked.
 * Render the returned element anywhere in the component; `confirm` resolves to true only
 * when the action button is pressed (Cancel and Escape resolve to false).
 */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setPending({ options, resolve });
      }),
    [],
  );

  function settle(confirmed: boolean) {
    pending?.resolve(confirmed);
    setPending(null);
  }

  const dialog =
    pending === null ? null : (
      <Modal
        title={pending.options.title}
        onDismiss={() => {
          settle(false);
        }}
      >
        <p>{pending.options.body}</p>
        <div className="modal-actions">
          {/* First in the dialog, so it gets the focus: Enter never confirms by accident. */}
          <button
            type="button"
            onClick={() => {
              settle(false);
            }}
          >
            {en.app.cancel}
          </button>
          <button
            type="button"
            className={pending.options.danger === true ? "danger-solid" : "primary"}
            onClick={() => {
              settle(true);
            }}
          >
            {pending.options.confirmLabel}
          </button>
        </div>
      </Modal>
    );

  return [confirm, dialog];
}
