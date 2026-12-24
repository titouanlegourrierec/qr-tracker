import { validateTargetUrl } from "@qr-tracker/shared";
import type { CreateLinkResponse } from "@qr-tracker/shared";
import { useEffect, useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { Link } from "react-router";

import { CopyButton } from "../components/CopyButton.js";
import { QrDownloads } from "../components/QrDownloads.js";
import { QrImage } from "../components/QrImage.js";
import { useConfirm } from "../hooks/useConfirm.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { useTurnstile } from "../hooks/useTurnstile.js";
import { en } from "../i18n/en.js";
import { api, ApiRequestError } from "../lib/api.js";
import { privateStatsUrl } from "../lib/short-link.js";
import { saveCode } from "../lib/storage.js";
import { withDefaultScheme } from "../lib/url-input.js";

interface Created {
  response: CreateLinkResponse;
  /** The destination as stored (normalized), and the optional name. */
  targetUrl: string;
  label: string | null;
  /** False when this browser refused to keep the code in "My QR codes". */
  savedLocally: boolean;
}

function CreationResult({ created, onAnother }: { created: Created; onAnother: () => void }) {
  const { response, targetUrl, label, savedLocally } = created;
  const [saved, setSaved] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const statsUrl = privateStatsUrl(response.slug, response.secretKey);
  useDocumentTitle(en.create.result.pageTitle);

  // The form was just replaced under the keyboard focus: move it to the new heading.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  // The dashboard link is shown only once: until its owner confirms they kept it, closing
  // or reloading the tab asks for confirmation first.
  useEffect(() => {
    if (saved) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [saved]);

  async function another() {
    // Without the local copy, leaving this screen loses the link for good: ask first.
    if (!savedLocally && !saved) {
      const leave = await confirm({
        title: en.create.result.leaveTitle,
        body: en.create.result.leaveBody,
        confirmLabel: en.create.result.leaveConfirm,
        danger: true,
      });
      if (!leave) return;
    }
    onAnother();
  }

  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        {en.create.result.title}
      </h1>

      <section className="card" aria-labelledby="result-print">
        <h2 id="result-print">{en.create.result.printTitle}</h2>
        <div className="qr-preview">
          <QrImage
            value={response.shortUrl}
            alt={en.qr.alt(response.shortUrl)}
            className="qr-large"
          />
          <div>
            <dl className="facts">
              {label !== null && (
                <>
                  <dt>{en.create.result.name}</dt>
                  <dd>{label}</dd>
                </>
              )}
              <dt>{en.qr.destination}</dt>
              <dd className="fact-url">{targetUrl}</dd>
              <dt>{en.qr.link}</dt>
              <dd>
                <div className="copy-row">
                  <code>{response.shortUrl}</code>
                  <CopyButton value={response.shortUrl} label={en.qr.copyLink} />
                </div>
              </dd>
            </dl>
            <QrDownloads
              slug={response.slug}
              shortUrl={response.shortUrl}
              targetUrl={targetUrl}
              primary
            />
            <p className="muted field-hint">{en.create.result.testTip}</p>
          </div>
        </div>
      </section>

      <section className="warning-box" aria-labelledby="result-keep">
        <h2 id="result-keep">{en.create.result.keepTitle}</h2>
        <p>{en.create.result.keepIntro}</p>
        <div className="copy-row" role="group" aria-label={en.create.result.linkLabel}>
          <code>{statsUrl}</code>
          <CopyButton value={statsUrl} label={en.create.result.copyLink} />
        </div>
        <p>{en.create.result.keepWhere}</p>
        {savedLocally ? (
          <p className="muted">
            {en.create.result.savedLocally} (<Link to="/codes">{en.app.nav.codes}</Link>)
          </p>
        ) : (
          <p className="error-box" role="alert">
            {en.create.result.notSavedLocally}
          </p>
        )}
        <label className="checkbox-label key-saved">
          <input
            type="checkbox"
            checked={saved}
            onChange={(e) => {
              setSaved(e.target.checked);
            }}
          />
          {en.create.result.saved}
        </label>
        <details className="key-details">
          <summary>{en.create.result.keyDetails}</summary>
          <p className="muted">{en.create.result.keyDetailsBody}</p>
          <div className="copy-row">
            <code>{response.secretKey}</code>
            <CopyButton value={response.secretKey} label={en.create.result.copyKey} />
          </div>
        </details>
      </section>

      <div className="actions-row">
        <Link className="button primary" to={`/stats/${response.slug}/${response.secretKey}`}>
          {en.create.result.openDashboard}
        </Link>
        <button
          type="button"
          onClick={() => {
            void another();
          }}
        >
          {en.create.result.another}
        </button>
      </div>
      {confirmDialog}
    </>
  );
}

function HowItWorks() {
  return (
    <section className="how-it-works" aria-labelledby="how-title">
      <h2 id="how-title" className="section-heading">
        {en.create.how.title}
      </h2>
      <ol className="steps">
        {en.create.how.steps.map((step) => (
          <li key={step.title} className="card">
            <h3>{step.title}</h3>
            <p className="muted">{step.body}</p>
          </li>
        ))}
      </ol>
      <p className="muted">{en.create.how.noAccount}</p>
      <p>
        <Link to="/demo">{en.create.how.demo} →</Link>
      </p>
    </section>
  );
}

export function CreatePage() {
  const [created, setCreated] = useState<Created | null>(null);

  if (created !== null) {
    return (
      <CreationResult
        created={created}
        onAnother={() => {
          setCreated(null);
        }}
      />
    );
  }
  return <CreateForm onCreated={setCreated} />;
}

function CreateForm({ onCreated }: { onCreated: (created: Created) => void }) {
  const {
    containerRef: turnstileRef,
    token: turnstileToken,
    failed: turnstileFailed,
    reset: resetTurnstile,
  } = useTurnstile();
  const [targetUrl, setTargetUrl] = useState("");
  const [label, setLabel] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useDocumentTitle(en.create.pageTitle);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    // "example.org/page" is accepted as https://example.org/page.
    const typed = withDefaultScheme(targetUrl);
    setTargetUrl(typed);
    if (typed === "") {
      setError(en.create.urlRequired);
      return;
    }
    const checked = validateTargetUrl(typed);
    if (!checked.ok) {
      setError(en.create.urlInvalid);
      return;
    }
    if (turnstileToken === null) return;

    const cleanLabel = label.trim();
    setSubmitting(true);
    api
      .createLink({
        targetUrl: typed,
        ...(cleanLabel === "" ? {} : { label: cleanLabel }),
        turnstileToken,
      })
      .then((response) => {
        const savedLocally = saveCode({
          slug: response.slug,
          label: cleanLabel === "" ? null : cleanLabel,
          secretKey: response.secretKey,
          createdAt: new Date().toISOString(),
        });
        onCreated({
          response,
          // As the worker stores it (validateTargetUrl normalizes "https:/x" to "https://x/").
          targetUrl: checked.url.href,
          label: cleanLabel === "" ? null : cleanLabel,
          savedLocally,
        });
      })
      .catch((err: unknown) => {
        setError(err instanceof ApiRequestError ? en.errors[err.code] : en.app.error);
        resetTurnstile();
      })
      .finally(() => {
        setSubmitting(false);
      });
  }

  return (
    <>
      <h1>{en.create.title}</h1>
      <p className="muted">{en.create.intro}</p>
      <form className="card" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label>
            <span>{en.create.urlLabel}</span>
            {/* A text field: type="url" would refuse "example.org" before we can complete it. */}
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
              onBlur={() => {
                setTargetUrl(withDefaultScheme(targetUrl));
              }}
              placeholder={en.create.urlPlaceholder}
              aria-describedby="create-url-hint"
              required
            />
          </label>
          <small id="create-url-hint" className="field-hint">
            {en.create.urlHint}
          </small>
        </div>
        <label className="field">
          <span>{en.create.labelLabel}</span>
          <input
            type="text"
            value={label}
            onChange={(e) => {
              setLabel(e.target.value);
            }}
            placeholder={en.create.labelPlaceholder}
            maxLength={100}
          />
        </label>

        <div ref={turnstileRef} />
        {turnstileFailed && (
          <p className="error-box" role="alert">
            {en.errors.TURNSTILE_FAILED}
          </p>
        )}
        {!turnstileFailed && turnstileToken === null && (
          <p className="muted" role="status">
            {en.create.turnstileLoading}
          </p>
        )}

        {error !== null && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="primary" disabled={submitting || turnstileToken === null}>
          {submitting ? en.create.creating : en.create.submit}
        </button>
      </form>
      <HowItWorks />
    </>
  );
}
