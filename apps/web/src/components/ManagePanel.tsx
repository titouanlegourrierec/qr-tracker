import { validateTargetUrl } from "@qr-tracker/shared";
import type { Link } from "@qr-tracker/shared";
import { useState } from "react";
import type { SubmitEvent } from "react";
import { useNavigate } from "react-router";

import { useConfirm } from "../hooks/useConfirm.js";
import { en } from "../i18n/en.js";
import { api, ApiRequestError } from "../lib/api.js";
import { privateStatsUrl } from "../lib/short-link.js";
import { loadCodes, removeCode, saveCode, setStoredViewKey } from "../lib/storage.js";
import { withDefaultScheme } from "../lib/url-input.js";

import { CopyButton } from "./CopyButton.js";

function errorMessage(err: unknown): string {
  return err instanceof ApiRequestError ? en.errors[err.code] : en.app.error;
}

export interface ManagePanelProps {
  /** So the dashboard's "Manage" button can bring the panel into view. */
  id: string;
  link: Link;
  secretKey: string;
  onUpdated: (link: Link) => void;
}

/** The read-only key "My QR codes" kept for this link, if any. */
function storedViewKey(slug: string): string | null {
  return loadCodes().find((code) => code.slug === slug)?.viewKey ?? null;
}

function inLocalList(slug: string): boolean {
  return loadCodes().some((code) => code.slug === slug);
}

/**
 * Owner management: edit destination, disable/enable, share read-only, permanent delete,
 * and keeping the code in "My QR codes" when the dashboard was opened from a link.
 */
export function ManagePanel({ id, link, secretKey, onUpdated }: ManagePanelProps) {
  const navigate = useNavigate();
  const [confirm, confirmDialog] = useConfirm();
  const [targetUrl, setTargetUrl] = useState(link.targetUrl);
  const [viewKey, setViewKey] = useState<string | null>(() =>
    link.hasViewKey ? storedViewKey(link.slug) : null,
  );
  const [listed, setListed] = useState(() => inLocalList(link.slug));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const blocked = link.status === "blocked";

  function run(action: () => Promise<void>): void {
    setBusy(true);
    setMessage(null);
    setError(null);
    action()
      .catch((err: unknown) => {
        setError(errorMessage(err));
      })
      .finally(() => {
        setBusy(false);
      });
  }

  function onSave(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = withDefaultScheme(targetUrl);
    setTargetUrl(typed);
    setMessage(null);
    setError(null);
    if (!validateTargetUrl(typed).ok) {
      setError(en.create.urlInvalid);
      return;
    }
    run(async () => {
      const updated = await api.updateLink(link.slug, secretKey, { targetUrl: typed });
      // Show the destination as stored (the worker normalizes it, e.g. "https:/x" → "https://x/").
      setTargetUrl(updated.targetUrl);
      onUpdated(updated);
      setMessage(en.stats.manage.saved);
    });
  }

  function onToggleStatus() {
    const status = link.status === "active" ? "disabled" : "active";
    run(async () => {
      onUpdated(await api.updateLink(link.slug, secretKey, { status }));
    });
  }

  function onAddToList() {
    setMessage(null);
    setError(null);
    const saved = saveCode({
      slug: link.slug,
      label: link.label,
      secretKey,
      createdAt: link.createdAt,
      ...(viewKey === null ? {} : { viewKey }),
    });
    if (!saved) {
      setError(en.stats.manage.addFailed);
      return;
    }
    setListed(true);
    setMessage(en.stats.manage.addedToList);
  }

  async function onCreateViewKey() {
    if (
      link.hasViewKey &&
      !(await confirm({
        title: en.stats.share.replaceConfirmTitle,
        body: en.stats.share.replaceConfirm,
        confirmLabel: en.stats.share.replaceConfirmButton,
      }))
    ) {
      return;
    }
    run(async () => {
      const created = await api.createViewKey(link.slug, secretKey);
      // Kept with the code in "My QR codes" (when it is there), so it can be copied again.
      setStoredViewKey(link.slug, created.viewKey);
      setViewKey(created.viewKey);
      onUpdated({ ...link, hasViewKey: true });
      setMessage(en.stats.share.created);
    });
  }

  async function onRevokeViewKey() {
    const revoke = await confirm({
      title: en.stats.share.revokeConfirmTitle,
      body: en.stats.share.revokeConfirm,
      confirmLabel: en.stats.share.revokeConfirmButton,
      danger: true,
    });
    if (!revoke) return;
    run(async () => {
      await api.revokeViewKey(link.slug, secretKey);
      setStoredViewKey(link.slug, null);
      setViewKey(null);
      onUpdated({ ...link, hasViewKey: false });
      setMessage(en.stats.share.revoked);
    });
  }

  async function onDelete() {
    const remove = await confirm({
      title: en.stats.manage.deleteConfirmTitle,
      body: en.stats.manage.deleteConfirm,
      confirmLabel: en.stats.manage.deleteConfirmButton,
      danger: true,
    });
    if (!remove) return;
    run(async () => {
      await api.deleteLink(link.slug, secretKey);
      removeCode(link.slug);
      // "My QR codes" confirms the deletion.
      await navigate("/codes", { state: { deleted: true } });
    });
  }

  return (
    <section id={id} tabIndex={-1} className="card manage-panel" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{en.stats.manage.title}</h2>

      {message !== null && (
        <p className="success-box" role="status">
          {message}
        </p>
      )}
      {error !== null && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}

      {!listed && (
        <div className="notice-row">
          <p>{en.stats.manage.notInList}</p>
          <button type="button" onClick={onAddToList}>
            {en.stats.manage.addToList}
          </button>
        </div>
      )}

      {!blocked && (
        <form onSubmit={onSave} noValidate>
          <div className="field">
            <label>
              <span>{en.stats.manage.targetLabel}</span>
              <input
                type="text"
                inputMode="url"
                autoComplete="url"
                autoCapitalize="none"
                spellCheck={false}
                value={targetUrl}
                onChange={(e) => {
                  setTargetUrl(e.target.value);
                }}
                aria-describedby={`${id}-target-hint`}
                required
              />
            </label>
            <small id={`${id}-target-hint`} className="field-hint">
              {en.stats.manage.targetHint}
            </small>
          </div>
          <div className="actions-row">
            <button type="submit" className="primary" disabled={busy}>
              {en.stats.manage.save}
            </button>
            <button type="button" disabled={busy} onClick={onToggleStatus}>
              {link.status === "active" ? en.stats.manage.disable : en.stats.manage.enable}
            </button>
          </div>
          <p className="muted field-hint">{en.stats.manage.disableHint}</p>
        </form>
      )}

      <h3>{en.stats.share.title}</h3>
      <p className="muted">{en.stats.share.intro}</p>
      {link.hasViewKey && viewKey !== null && (
        <div className="copy-row" role="group" aria-label={en.stats.share.linkLabel}>
          <code>{privateStatsUrl(link.slug, viewKey)}</code>
          <CopyButton value={privateStatsUrl(link.slug, viewKey)} label={en.stats.share.copy} />
        </div>
      )}
      {link.hasViewKey && viewKey === null && <p className="muted">{en.stats.share.notKept}</p>}
      <div className="actions-row">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            void onCreateViewKey();
          }}
        >
          {link.hasViewKey ? en.stats.share.replace : en.stats.share.create}
        </button>
        {link.hasViewKey && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void onRevokeViewKey();
            }}
          >
            {en.stats.share.revoke}
          </button>
        )}
      </div>

      <h3>{en.stats.manage.deleteTitle}</h3>
      <div className="actions-row">
        <button
          type="button"
          className="danger"
          disabled={busy}
          onClick={() => {
            void onDelete();
          }}
        >
          {en.stats.manage.delete}
        </button>
      </div>
      {confirmDialog}
    </section>
  );
}
