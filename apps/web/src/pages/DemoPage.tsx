import { useState } from "react";
import { Link } from "react-router";

import { StatsHeader } from "../components/StatsHeader.js";
import { StatsView } from "../components/StatsView.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { en } from "../i18n/en.js";
import { browserTimezone, todayIn } from "../lib/dates.js";
import { demoStats } from "../lib/demo-stats.js";

/** The example's QR code opens this page: it must never point to someone's real link. */
function demoPageUrl(): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}#/demo`;
}

/**
 * An example dashboard with made-up data, built in the browser: no request, no key. It
 * shows newcomers what they get before they create anything.
 */
export function DemoPage() {
  const tz = browserTimezone();
  const [stats] = useState(() => demoStats(todayIn(tz), tz));
  useDocumentTitle(en.stats.demo.pageTitle);

  return (
    <>
      <div className="demo-note" role="note">
        <p>{en.stats.demo.note}</p>
        <Link className="button primary" to="/">
          {en.stats.demo.create}
        </Link>
      </div>
      <StatsHeader
        name={en.stats.demo.label}
        slug="demo"
        shortUrl={demoPageUrl()}
        targetUrl={en.stats.demo.targetUrl}
        downloads={false}
      />
      <StatsView stats={stats} tz={tz} empty={null} />
    </>
  );
}
