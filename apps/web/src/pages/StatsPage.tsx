import { secretKeySchema, slugSchema } from "@qr-tracker/shared";
import type { Link as LinkInfo, StatsResponse } from "@qr-tracker/shared";
import { useEffect, useState } from "react";
import type { SubmitEvent } from "react";
import { Link, useParams } from "react-router";

import { ManagePanel } from "../components/ManagePanel.js";
import { StatsHeader } from "../components/StatsHeader.js";
import { StatsView } from "../components/StatsView.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { en } from "../i18n/en.js";
import { api, ApiRequestError } from "../lib/api.js";
import { browserTimezone, shiftDate, todayIn } from "../lib/dates.js";
import { downloadBlob } from "../lib/download.js";
import { shortUrlFor } from "../lib/short-link.js";

const MANAGE_ID = "manage";

function errorMessage(err: unknown): string {
  return err instanceof ApiRequestError ? en.errors[err.code] : en.app.error;
}

type Period = "7" | "30" | "all" | "custom";

interface Filters {
  from?: string;
  to?: string;
  includeBots: boolean;
}

interface Loaded {
  link: LinkInfo;
  stats: StatsResponse;
}

export function StatsPage() {
  const params = useParams();
  const slug = params.slug ?? "";
  const secretKey = params.key ?? "";
  // Opening another link's private URL only changes the hash, so React would reuse this
  // instance: remount instead, so no state (filters, loaded data, form fields such as the
  // destination being edited) can leak from one link to the next.
  return <StatsDashboard key={`${slug}/${secretKey}`} slug={slug} secretKey={secretKey} />;
}

/** The QR code's name, or its code when it has none. */
function displayName(link: LinkInfo): string {
  return link.label ?? en.stats.unnamed(link.slug);
}

function StatusBadges({ link }: { link: LinkInfo }) {
  if (link.access === "viewer") {
    return (
      <>
        <p className="badge">{en.stats.readOnlyBadge}</p>
        <p className="muted">{en.stats.readOnlyNote}</p>
      </>
    );
  }
  if (link.status === "blocked") return <p className="badge">{en.stats.manage.blockedBadge}</p>;
  if (link.status === "disabled") return <p className="badge">{en.stats.manage.disabledBadge}</p>;
  return null;
}

function StatsDashboard({ slug, secretKey }: { slug: string; secretKey: string }) {
  const tz = browserTimezone();

  const validParams =
    slugSchema.safeParse(slug).success && secretKeySchema.safeParse(secretKey).success;

  const [filters, setFilters] = useState<Filters>({ includeBots: false });
  const [period, setPeriod] = useState<Period>("all");
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  // Bumped by "Retry" to run the request again with the same filters.
  const [reloadToken, setReloadToken] = useState(0);
  // While refetching (filter change), the previous dashboard stays visible.
  const loading = data === null && error === null;
  useDocumentTitle(data === null ? en.stats.title : en.stats.pageTitle(displayName(data.link)));

  useEffect(() => {
    if (!validParams) return;
    // Filters can change faster than the API answers: only the latest request may update
    // the page, so a slow response for an older filter never overwrites a newer one.
    let stale = false;
    Promise.all([
      api.getLink(slug, secretKey),
      api.getStats(slug, secretKey, {
        tz,
        includeBots: filters.includeBots,
        ...(filters.from !== undefined ? { from: filters.from } : {}),
        ...(filters.to !== undefined ? { to: filters.to } : {}),
      }),
    ])
      .then(([link, stats]) => {
        if (stale) return;
        setData({ link, stats });
        setError(null);
      })
      .catch((err: unknown) => {
        if (!stale) setError(errorMessage(err));
      });
    return () => {
      stale = true;
    };
  }, [validParams, slug, secretKey, tz, filters, reloadToken]);

  if (!validParams) {
    return (
      <>
        <h1>{en.stats.title}</h1>
        <p className="error-box" role="alert">
          {en.statsEntry.invalid}
        </p>
      </>
    );
  }

  function applyRange(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // An empty field removes that bound; both empty is the same as "All time".
    if (fromInput === "" && toInput === "") {
      choosePeriod("all");
      return;
    }
    setFilters((current) => ({
      includeBots: current.includeBots,
      ...(fromInput === "" ? {} : { from: fromInput }),
      ...(toInput === "" ? {} : { to: toInput }),
    }));
  }

  function choosePeriod(next: Period) {
    setPeriod(next);
    if (next === "custom") return; // the dates form appears; nothing changes until Apply
    if (next === "all") {
      setFromInput("");
      setToInput("");
      setFilters((current) => ({ includeBots: current.includeBots }));
      return;
    }
    const days = next === "7" ? 7 : 30;
    const to = todayIn(tz);
    const from = shiftDate(to, -(days - 1));
    setFromInput(from);
    setToInput(to);
    setFilters((current) => ({ ...current, from, to }));
  }

  function exportCsv() {
    setExportError(null);
    api
      .exportCsv(slug, secretKey, {
        // Same days as the dashboard: the export reads the dates in the browser's timezone.
        tz,
        includeBots: filters.includeBots,
        ...(filters.from !== undefined ? { from: filters.from } : {}),
        ...(filters.to !== undefined ? { to: filters.to } : {}),
      })
      .then((blob) => {
        downloadBlob(blob, `qr-${slug}-scans.csv`);
      })
      .catch((err: unknown) => {
        setExportError(errorMessage(err));
      });
  }

  function goToManage() {
    const panel = document.getElementById(MANAGE_ID);
    if (panel === null) return;
    // Fragment links would be taken for routes by the hash router: scroll and focus instead.
    panel.scrollIntoView({ block: "start" });
    panel.focus({ preventScroll: true });
  }

  const stats = data?.stats ?? null;
  const link = data?.link ?? null;
  const today = todayIn(tz);
  const owner = link?.access === "owner";
  // Nothing at all yet (not a quiet period): say what to do rather than show empty charts.
  const neverScanned = stats?.totals.scans === 0 && period === "all" && !filters.includeBots;

  return (
    <>
      {owner && (
        <p className="breadcrumb">
          <Link to="/codes">← {en.stats.back}</Link>
        </p>
      )}
      {link === null && <h1>{en.stats.title}</h1>}

      {loading && (
        <p className="muted" role="status">
          {en.stats.loading}
        </p>
      )}
      {error !== null && (
        <div className="error-box" role="alert">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setReloadToken((token) => token + 1);
            }}
          >
            {en.app.retry}
          </button>
        </div>
      )}

      {link !== null && stats !== null && (
        <>
          <StatsHeader
            name={displayName(link)}
            slug={link.slug}
            shortUrl={shortUrlFor(link.slug)}
            targetUrl={link.targetUrl}
            badges={<StatusBadges link={link} />}
            actions={
              owner ? (
                <button type="button" onClick={goToManage}>
                  {en.stats.manage.button}
                </button>
              ) : undefined
            }
          />

          <div className="stats-controls">
            <div className="segmented" role="group" aria-label={en.stats.range.label}>
              {(
                [
                  ["7", en.stats.range.last7],
                  ["30", en.stats.range.last30],
                  ["all", en.stats.range.all],
                  ["custom", en.stats.range.custom],
                ] as const
              ).map(([value, text]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={period === value}
                  onClick={() => {
                    choosePeriod(value);
                  }}
                >
                  {text}
                </button>
              ))}
            </div>
            <details className="more-options">
              <summary>{en.stats.moreOptions}</summary>
              <div className="more-options-body">
                <div>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={filters.includeBots}
                      onChange={(e) => {
                        setFilters((current) => ({ ...current, includeBots: e.target.checked }));
                      }}
                    />
                    {en.stats.includeBots}
                  </label>
                  <p className="muted field-hint">{en.stats.botsHint}</p>
                </div>
                <div>
                  <button type="button" onClick={exportCsv}>
                    {en.stats.exportCsv}
                  </button>
                  {exportError !== null && (
                    <p className="error-box" role="alert">
                      {exportError}
                    </p>
                  )}
                </div>
                <p className="muted stats-note">{en.stats.timezoneNote(stats.range.tz)}</p>
              </div>
            </details>
          </div>
          {period === "custom" && (
            <form className="filters card" onSubmit={applyRange}>
              <label className="field">
                <span>{en.stats.range.from}</span>
                <input
                  type="date"
                  max={today}
                  value={fromInput}
                  onChange={(e) => {
                    setFromInput(e.target.value);
                  }}
                />
              </label>
              <label className="field">
                <span>{en.stats.range.to}</span>
                <input
                  type="date"
                  max={today}
                  value={toInput}
                  onChange={(e) => {
                    setToInput(e.target.value);
                  }}
                />
              </label>
              <button type="submit">{en.stats.range.apply}</button>
            </form>
          )}

          {neverScanned ? (
            <section className="card empty-state" aria-labelledby="never-scanned">
              <h2 id="never-scanned">{en.stats.neverScanned.title}</h2>
              <p className="muted">{en.stats.neverScanned.body}</p>
            </section>
          ) : (
            <StatsView stats={stats} tz={tz} empty={<p className="card">{en.stats.empty}</p>} />
          )}

          {/* A read-only key cannot manage the link: the worker refuses it anyway. */}
          {owner && (
            <ManagePanel
              id={MANAGE_ID}
              link={link}
              secretKey={secretKey}
              onUpdated={(updated) => {
                setData((current) => (current === null ? null : { ...current, link: updated }));
              }}
            />
          )}
        </>
      )}
    </>
  );
}
