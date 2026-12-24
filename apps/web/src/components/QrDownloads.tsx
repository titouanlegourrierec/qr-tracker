import { useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

import { en } from "../i18n/en.js";
import { downloadBlob, downloadUrl } from "../lib/download.js";
import { qrPngDataUrl, qrSvg } from "../lib/qr.js";

import { Modal } from "./Modal.js";
import { QrImage } from "./QrImage.js";

/** Host of a destination, shown on the poster so people know where the QR code leads. */
function hostOf(targetUrl: string | null): string | null {
  if (targetUrl === null) return null;
  try {
    return new URL(targetUrl).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export interface QrDownloadsProps {
  slug: string;
  shortUrl: string;
  /** Destination, offered on the poster ("Opens example.org"); null when unknown. */
  targetUrl?: string | null;
  /** The main action of the page: the PNG button is styled as primary. */
  primary?: boolean;
  /** Only the PNG download (lists of QR codes). */
  compact?: boolean;
  /** More buttons, in the same row. */
  children?: ReactNode;
}

/** Download the QR code again (PNG for print, SVG for designers) or print a poster. */
export function QrDownloads({
  slug,
  shortUrl,
  targetUrl = null,
  primary = false,
  compact = false,
  children,
}: QrDownloadsProps) {
  const [failed, setFailed] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);

  function downloadPng() {
    setFailed(false);
    qrPngDataUrl(shortUrl).then(
      (url) => {
        downloadUrl(url, `qr-${slug}.png`);
      },
      () => {
        setFailed(true);
      },
    );
  }

  function downloadSvg() {
    setFailed(false);
    qrSvg(shortUrl).then(
      (markup) => {
        downloadBlob(new Blob([markup], { type: "image/svg+xml" }), `qr-${slug}.svg`);
      },
      () => {
        setFailed(true);
      },
    );
  }

  return (
    <>
      <div className="actions-row">
        <button type="button" className={primary ? "primary" : undefined} onClick={downloadPng}>
          {compact ? en.qr.downloadShort : en.qr.downloadPng}
        </button>
        {!compact && (
          <>
            <button type="button" onClick={downloadSvg}>
              {en.qr.downloadSvg}
            </button>
            <button
              type="button"
              onClick={() => {
                setPosterOpen(true);
              }}
            >
              {en.qr.printPoster}
            </button>
          </>
        )}
        {children}
      </div>
      {failed && (
        <p className="error-box" role="alert">
          {en.qr.downloadFailed}
        </p>
      )}
      {posterOpen && (
        <PosterDialog
          shortUrl={shortUrl}
          host={hostOf(targetUrl)}
          onClose={() => {
            setPosterOpen(false);
          }}
        />
      )}
    </>
  );
}

function PosterDialog({
  shortUrl,
  host,
  onClose,
}: {
  shortUrl: string;
  host: string | null;
  onClose: () => void;
}) {
  const [headline, setHeadline] = useState<string>(en.poster.defaultHeadline);
  const [caption, setCaption] = useState("");
  const [showHost, setShowHost] = useState(host !== null);

  return (
    <>
      <Modal title={en.poster.title} onDismiss={onClose}>
        <p className="muted">{en.poster.intro}</p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            window.print();
          }}
        >
          <label className="field">
            <span>{en.poster.headlineLabel}</span>
            <input
              type="text"
              value={headline}
              maxLength={60}
              onChange={(e) => {
                setHeadline(e.target.value);
              }}
            />
          </label>
          <label className="field">
            <span>{en.poster.captionLabel}</span>
            <input
              type="text"
              value={caption}
              maxLength={120}
              placeholder={en.poster.captionPlaceholder}
              onChange={(e) => {
                setCaption(e.target.value);
              }}
            />
          </label>
          {host !== null && (
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={showHost}
                onChange={(e) => {
                  setShowHost(e.target.checked);
                }}
              />
              {en.poster.showHost(host)}
            </label>
          )}
          <p className="muted field-hint">{en.poster.hint}</p>
          <div className="modal-actions">
            <button type="button" onClick={onClose}>
              {en.app.close}
            </button>
            <button type="submit" className="primary">
              {en.poster.print}
            </button>
          </div>
        </form>
      </Modal>
      {/* Printed instead of the page (see the print styles); a copy for print only. */}
      {createPortal(
        <div className="print-poster" aria-hidden="true">
          {headline.trim() !== "" && <p className="poster-headline">{headline}</p>}
          <QrImage value={shortUrl} alt="" className="poster-qr" />
          {caption.trim() !== "" && <p className="poster-caption">{caption}</p>}
          <p className="poster-link">{shortUrl.replace(/^https?:\/\//, "")}</p>
          {showHost && host !== null && <p className="poster-host">{en.poster.opens(host)}</p>}
        </div>,
        document.body,
      )}
    </>
  );
}
