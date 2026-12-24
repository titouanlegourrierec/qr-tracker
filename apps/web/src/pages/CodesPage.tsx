import type { LinkSummary } from "@qr-tracker/shared";
import { useEffect, useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { QrDownloads } from "../components/QrDownloads.js";
import { QrImage } from "../components/QrImage.js";
import { useConfirm } from "../hooks/useConfirm.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { en } from "../i18n/en.js";
import { api } from "../lib/api.js";
import { downloadBlob } from "../lib/download.js";
import { parseStatsLink, shortUrlFor } from "../lib/short-link.js";
import { exportCodesJson, importCodesJson, loadCodes, removeCode } from "../lib/storage.js";
import type { StoredCode } from "../lib/storage.js";

/** Date in the visitor's own locale (the browser's language settings). */
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
}

/** True when the dashboard sent us here right after deleting a QR code. */
function cameFromDelete(state: unknown): boolean {
  return (
    typeof state === "object" && state !== null && "deleted" in state && state.deleted === true
  );
}

/** What the list knows about one code's scans: loading, unavailable, failed or found. */
function ScanSummary({ summary, failed }: { summary: LinkSummary | undefined; failed: boolean }) {
  if (summary === undefined) {
    return <p className="muted code-scans">{failed ? en.codes.unavailable : en.codes.pending}</p>;
  }
  if (!summary.ok) {
    return (
      <p className="muted code-scans">
        {summary.error === "NOT_FOUND" ? en.codes.linkDeleted : en.codes.keyInvalid}
      </p>
    );
  }
  return (
    <p className="code-scans">
      <strong>{summary.scans}</strong> {en.codes.scans(summary.scans)}
      <span className="muted">
        {" · "}
        {summary.lastScanAt === null
          ? en.codes.neverScanned
          : en.codes.lastScan(formatDate(summary.lastScanAt))}
      </span>
    </p>
  );
}

function CodeCard({
  code,
  summary,
  failed,
  onRemove,
}: {
  code: StoredCode;
  summary: LinkSummary | undefined;
  failed: boolean;
  onRemove: () => void;
}) {
  const shortUrl = shortUrlFor(code.slug);
  const name = code.label ?? en.codes.noLabel;
  const found = summary?.ok === true ? summary : null;
  const titleId = `code-${code.slug}`;
  return (
    <li className="card code-card" aria-labelledby={titleId}>
      <QrImage value={shortUrl} alt="" className="qr-thumb" />
      <div className="code-card-body">
        <h2 id={titleId} className="code-name">
          {name}
          {found !== null && found.status !== "active" && (
            <>
              {" "}
              <span className="badge">{en.codes.status[found.status]}</span>
            </>
          )}
        </h2>
        {found !== null && (
          <p className="fact-url fact-url-clamped code-target" title={found.targetUrl}>
            {en.qr.destination} {found.targetUrl}
          </p>
        )}
        <ScanSummary summary={summary} failed={failed} />
        <p className="muted code-meta">
          {en.codes.created(formatDate(code.createdAt))} · {en.codes.code(code.slug)}
        </p>
        <div className="actions-row">
          <Link className="button primary" to={`/stats/${code.slug}/${code.secretKey}`}>
            {en.codes.open}
          </Link>
          {/* A deleted code, or one whose key no longer works, has nothing left to print. */}
          {found !== null && <QrDownloads slug={code.slug} shortUrl={shortUrl} compact />}
          <button type="button" className="danger" onClick={onRemove}>
            {en.codes.remove}
          </button>
        </div>
      </div>
    </li>
  );
}

/** Opens a dashboard from a pasted private link (made in another browser, or shared). */
function OpenFromLink() {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseStatsLink(value);
    if (parsed === null) {
      setError(true);
      return;
    }
    // The key only ever lives in the URL fragment (hash routing) — never sent to a server.
    void navigate(`/stats/${parsed.slug}/${parsed.secretKey}`);
  }

  return (
    <section className="card" aria-labelledby="open-title">
      <h2 id="open-title">{en.codes.openTitle}</h2>
      <p className="muted">{en.codes.openIntro}</p>
      <form className="inline-form" onSubmit={onSubmit} noValidate>
        <label className="field">
          <span>{en.codes.openLabel}</span>
          <input
            type="text"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(false);
            }}
            placeholder="https://…/#/stats/…"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <button type="submit">{en.codes.openSubmit}</button>
      </form>
      {error && (
        <p className="error-box" role="alert">
          {en.codes.openInvalid}
        </p>
      )}
      <p className="field-hint">
        <Link to="/stats">{en.codes.openWithKey}</Link>
      </p>
    </section>
  );
}

export function CodesPage() {
  const location = useLocation();
  const [confirm, confirmDialog] = useConfirm();
  const [codes, setCodes] = useState(loadCodes);
  const [message] = useState<string | null>(() =>
    cameFromDelete(location.state) ? en.stats.manage.deleted : null,
  );
  const [importError, setImportError] = useState(false);
  const [restored, setRestored] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<Map<string, LinkSummary>>(() => new Map());
  const [summaryError, setSummaryError] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  useDocumentTitle(en.codes.title);

  // One request for the whole list; each code is checked against its own key.
  useEffect(() => {
    if (codes.length === 0) return;
    let stale = false;
    api
      .summarizeLinks(codes.map(({ slug, secretKey }) => ({ slug, secretKey })))
      .then((list) => {
        if (stale) return;
        setSummaries(new Map(list.map((summary) => [summary.slug, summary])));
        setSummaryError(false);
      })
      .catch(() => {
        if (!stale) setSummaryError(true);
      });
    return () => {
      stale = true;
    };
  }, [codes, reloadToken]);

  function onImportFile(file: File) {
    setImportError(false);
    setRestored(null);
    file
      .text()
      .then((text) => {
        const added = importCodesJson(text);
        if (added === null) {
          setImportError(true);
          return;
        }
        setCodes(loadCodes());
        setRestored(en.codes.importSuccess(added));
      })
      .catch(() => {
        setImportError(true);
      });
  }

  async function onRemove(slug: string) {
    const remove = await confirm({
      title: en.codes.removeTitle,
      body: en.codes.removeConfirm,
      confirmLabel: en.codes.removeConfirmButton,
      danger: true,
    });
    if (!remove) return;
    removeCode(slug);
    setCodes(loadCodes());
  }

  return (
    <>
      <h1>{en.codes.title}</h1>
      <p className="muted">{en.codes.intro}</p>

      {message !== null && (
        <p className="success-box" role="status">
          {message}
        </p>
      )}
      {summaryError && codes.length > 0 && (
        <div className="error-box" role="alert">
          <p>{en.codes.summaryError}</p>
          <button
            type="button"
            onClick={() => {
              setSummaryError(false);
              setReloadToken((token) => token + 1);
            }}
          >
            {en.app.retry}
          </button>
        </div>
      )}

      {codes.length === 0 ? (
        <div className="card empty-state">
          <p>{en.codes.empty}</p>
          <p className="muted">{en.codes.emptyHint}</p>
          <Link className="button primary" to="/">
            {en.codes.create}
          </Link>
        </div>
      ) : (
        <>
          <div className="actions-row">
            <Link className="button primary" to="/">
              {en.codes.create}
            </Link>
          </div>
          <ul className="code-list" aria-label={en.codes.listLabel}>
            {codes.map((code) => (
              <CodeCard
                key={code.slug}
                code={code}
                summary={summaries.get(code.slug)}
                failed={summaryError}
                onRemove={() => {
                  void onRemove(code.slug);
                }}
              />
            ))}
          </ul>
        </>
      )}

      <OpenFromLink />

      <section className="card" aria-labelledby="backup-title">
        <h2 id="backup-title">{en.codes.backupTitle}</h2>
        <p className="muted">{en.codes.backupIntro}</p>
        <div className="actions-row">
          <button
            type="button"
            disabled={codes.length === 0}
            onClick={() => {
              downloadBlob(
                new Blob([exportCodesJson()], { type: "application/json" }),
                "qr-tracker-codes.json",
              );
            }}
          >
            {en.codes.export}
          </button>
          <button
            type="button"
            onClick={() => {
              fileInputRef.current?.click();
            }}
          >
            {en.codes.import}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label={en.codes.import}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file !== undefined) onImportFile(file);
              e.target.value = "";
            }}
          />
        </div>
        {restored !== null && (
          <p className="success-box" role="status">
            {restored}
          </p>
        )}
        {importError && (
          <p className="error-box" role="alert">
            {en.codes.importError}
          </p>
        )}
      </section>
      {confirmDialog}
    </>
  );
}
