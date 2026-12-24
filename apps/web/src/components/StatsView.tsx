import type { StatsResponse } from "@qr-tracker/shared";
import { lazy, Suspense } from "react";
import type { ReactNode } from "react";

import { en } from "../i18n/en.js";
import { countryName, isOnWorldMap, languageName } from "../lib/countries.js";

import { ChartWithTable } from "./ChartWithTable.js";
import { TopList } from "./TopList.js";

// The world topology and map code only load when a dashboard renders.
const GeoMapLoader = lazy(() => import("./GeoMapLoader.js"));

/** Date and time in the visitor's own locale (the browser's language settings). */
function formatDateTime(iso: string | null, tz: string): string {
  if (iso === null) return en.stats.totals.never;
  return new Date(iso).toLocaleString(undefined, {
    timeZone: tz,
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function deviceName(value: string): string {
  if (value in en.stats.devices) {
    return en.stats.devices[value as keyof typeof en.stats.devices];
  }
  return value;
}

/**
 * The numbers and charts of a dashboard, from a stats response (real or the demo's).
 * `empty` replaces the charts when the period has no scans.
 */
export function StatsView({
  stats,
  tz,
  empty,
}: {
  stats: StatsResponse;
  tz: string;
  empty: ReactNode;
}) {
  const hasGeo = stats.topCountries.some(
    (entry) => entry.value !== null && isOnWorldMap(entry.value),
  );

  return (
    <>
      <div className="totals-grid">
        <div className="card">
          <span className="value">{stats.totals.scans}</span>
          <span className="label">{en.stats.totals.scans}</span>
        </div>
        <div className="card">
          <span className="value">{stats.totals.uniqueVisitors}</span>
          <span className="label">{en.stats.totals.uniqueVisitors}</span>
        </div>
        <div className="card">
          <span className="value value-date">{formatDateTime(stats.totals.firstScanAt, tz)}</span>
          <span className="label">{en.stats.totals.firstScan}</span>
        </div>
        <div className="card">
          <span className="value value-date">{formatDateTime(stats.totals.lastScanAt, tz)}</span>
          <span className="label">{en.stats.totals.lastScan}</span>
        </div>
      </div>
      <p className="muted stats-note">{en.stats.visitorsNote}</p>

      {stats.totals.scans === 0 ? (
        empty
      ) : (
        <>
          <h2 className="section-heading">{en.stats.sections.overTime}</h2>
          <div className="grid-2">
            {/* Per-hour data only exists for short ranges; per-day then takes the full row. */}
            <ChartWithTable
              title={en.stats.charts.byDay}
              type="line"
              labels={stats.byDay.map((p) => p.date)}
              values={stats.byDay.map((p) => p.scans)}
              {...(stats.byHour === null ? { className: "span-2" } : {})}
            />
            {stats.byHour !== null && (
              <ChartWithTable
                title={en.stats.charts.byHour}
                type="bar"
                labels={stats.byHour.map((p) => p.hour.replace("T", " "))}
                values={stats.byHour.map((p) => p.scans)}
              />
            )}
          </div>

          <h2 className="section-heading">{en.stats.sections.where}</h2>
          <div className="card">
            <h3>{en.stats.map.title}</h3>
            <Suspense fallback={<p className="muted">{en.app.loading}</p>}>
              <GeoMapLoader entries={stats.topCountries} />
            </Suspense>
            <p className="muted map-hint">{hasGeo ? en.stats.map.hint : en.stats.map.empty}</p>
          </div>
          <div className="grid-2">
            <TopList
              title={en.stats.tops.countries}
              entries={stats.topCountries}
              format={countryName}
            />
            <TopList
              title={en.stats.tops.cities}
              entries={stats.topCities.map(({ value, country, count }) => ({
                // "Paris, France" vs "Paris, United States": cities are ranked per country.
                value:
                  value === null || country === null ? value : `${value}, ${countryName(country)}`,
                count,
              }))}
            />
          </div>

          <h2 className="section-heading">{en.stats.sections.when}</h2>
          <div className="grid-2">
            <ChartWithTable
              title={en.stats.charts.hourOfDay}
              type="bar"
              labels={stats.hourOfDay.map((_, hour) => `${hour}:00`)}
              values={stats.hourOfDay}
            />
            <ChartWithTable
              title={en.stats.charts.dayOfWeek}
              type="bar"
              labels={[...en.stats.days]}
              values={stats.dayOfWeek}
            />
          </div>

          <h2 className="section-heading">{en.stats.sections.audience}</h2>
          <div className="tops-grid">
            <TopList title={en.stats.tops.devices} entries={stats.topDevices} format={deviceName} />
            <TopList title={en.stats.tops.os} entries={stats.topOs} />
            <TopList title={en.stats.tops.browsers} entries={stats.topBrowsers} />
            <TopList
              title={en.stats.tops.languages}
              entries={stats.topLanguages}
              format={languageName}
            />
          </div>
        </>
      )}
    </>
  );
}
