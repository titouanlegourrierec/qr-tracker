import type { ReactNode } from "react";

import { en } from "../i18n/en.js";

import { CopyButton } from "./CopyButton.js";
import { QrDownloads } from "./QrDownloads.js";
import { QrImage } from "./QrImage.js";

export interface StatsHeaderProps {
  name: string;
  slug: string;
  shortUrl: string;
  targetUrl: string;
  /** Status badges and notes under the name (disabled, read-only…). */
  badges?: ReactNode;
  /** More buttons, after the downloads (e.g. "Manage"). */
  actions?: ReactNode;
  /** The demo has no real QR code to download. */
  downloads?: boolean;
}

/** Top of a dashboard: which QR code this is, where it leads, and how to print it again. */
export function StatsHeader({
  name,
  slug,
  shortUrl,
  targetUrl,
  badges,
  actions,
  downloads = true,
}: StatsHeaderProps) {
  return (
    <section className="card stats-header" aria-labelledby="stats-title">
      <QrImage value={shortUrl} alt={en.qr.alt(shortUrl)} className="qr-small" />
      <div className="stats-header-body">
        <h1 id="stats-title">{name}</h1>
        {badges}
        <dl className="facts">
          <dt>{en.qr.destination}</dt>
          {/* Two lines at most: the full address is in the title and in "Manage". */}
          <dd className="fact-url fact-url-clamped" title={targetUrl}>
            {targetUrl}
          </dd>
          <dt>{en.qr.link}</dt>
          <dd>
            <div className="copy-row">
              <code>{shortUrl}</code>
              <CopyButton value={shortUrl} label={en.qr.copyLink} />
            </div>
          </dd>
        </dl>
        {downloads ? (
          <QrDownloads slug={slug} shortUrl={shortUrl} targetUrl={targetUrl}>
            {actions}
          </QrDownloads>
        ) : (
          actions !== undefined && <div className="actions-row">{actions}</div>
        )}
      </div>
    </section>
  );
}
