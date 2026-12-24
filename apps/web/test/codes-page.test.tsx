import type { LinkSummariesRequest, LinkSummary } from "@qr-tracker/shared";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";

import { saveCode, loadCodes } from "../src/lib/storage.js";
import { CodesPage } from "../src/pages/CodesPage.js";

import { KEY, server } from "./msw.js";

const API = "http://localhost:8787";

function seed(slug: string, label: string | null = null): void {
  saveCode({ slug, label, secretKey: KEY, createdAt: "2026-09-20T10:00:00.000Z" });
}

/** Answers every summary request; `bySlug` overrides the default "active, no scans". */
function mockSummaries(bySlug: Record<string, LinkSummary> = {}) {
  const seen: LinkSummariesRequest[] = [];
  server.use(
    http.post(`${API}/api/links/summaries`, async ({ request }) => {
      const body = (await request.json()) as LinkSummariesRequest;
      seen.push(body);
      return HttpResponse.json({
        summaries: body.links.map(
          ({ slug }): LinkSummary =>
            bySlug[slug] ?? {
              ok: true,
              slug,
              status: "active",
              targetUrl: "https://example.org/page",
              scans: 0,
              lastScanAt: null,
            },
        ),
      });
    }),
  );
  return seen;
}

function renderPage(state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: "/codes", state }]}>
      <Routes>
        <Route path="/codes" element={<CodesPage />} />
        <Route path="/stats/:slug/:key" element={<p>dashboard opened</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

/** The card of the QR code named `name`. */
function card(name: string): HTMLElement {
  return screen.getByRole("listitem", { name: new RegExp(name) });
}

beforeEach(() => {
  mockSummaries();
});

describe("CodesPage", () => {
  it("shows an empty state that points to creating or opening a QR code", () => {
    renderPage();
    expect(screen.getByText(/No QR codes saved/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create a QR code" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("heading", { name: "Open a QR code from its link" })).toBeVisible();
  });

  it("lists stored codes with a stats link carrying the key in the route", async () => {
    seed("aaaaaaa", "Poster B");
    renderPage();
    expect(screen.getByRole("heading", { name: "Poster B" })).toBeInTheDocument();
    // MemoryRouter renders plain hrefs; in production HashRouter prefixes "#".
    const link = within(card("Poster B")).getByRole("link", { name: "Statistics" });
    expect(link).toHaveAttribute("href", `/stats/aaaaaaa/${KEY}`);
    // Let the summary request settle so it cannot leak into the next test.
    expect(await screen.findByText("Not scanned yet", { exact: false })).toBeInTheDocument();
  });

  it("shows each code's destination, scans, last scan and status, with its own key", async () => {
    seed("aaaaaaa", "Poster B");
    seed("bbbbbbb", "Flyer C");
    seed("ccccccc", "Old sticker");
    seed("ddddddd", "Rotated");
    const seen = mockSummaries({
      aaaaaaa: {
        ok: true,
        slug: "aaaaaaa",
        status: "active",
        targetUrl: "https://example.org/poster",
        scans: 128,
        lastScanAt: "2026-10-01T09:00:00.000Z",
      },
      bbbbbbb: {
        ok: true,
        slug: "bbbbbbb",
        status: "disabled",
        targetUrl: "https://example.org/flyer",
        scans: 0,
        lastScanAt: null,
      },
      ccccccc: { ok: false, slug: "ccccccc", error: "NOT_FOUND" },
      ddddddd: { ok: false, slug: "ddddddd", error: "UNAUTHORIZED" },
    });
    renderPage();

    await screen.findByText("128");
    const poster = card("Poster B");
    expect(within(poster).getByText(/https:\/\/example\.org\/poster/)).toBeInTheDocument();
    expect(poster).toHaveTextContent(/128\s*scans/);
    const lastScan = new Date("2026-10-01T09:00:00.000Z").toLocaleDateString(undefined, {
      dateStyle: "medium",
    });
    expect(within(poster).getByText(`Last scan ${lastScan}`, { exact: false })).toBeInTheDocument();
    // Found codes can be downloaded again.
    expect(within(poster).getByRole("button", { name: "Download" })).toBeInTheDocument();

    const flyer = card("Flyer C");
    expect(within(flyer).getByText("Disabled")).toBeInTheDocument();
    expect(within(flyer).getByText("Not scanned yet", { exact: false })).toBeInTheDocument();

    // Nothing to download for a deleted code or one whose key no longer works.
    const deleted = card("Old sticker");
    expect(within(deleted).getByText("This QR code was deleted.")).toBeInTheDocument();
    expect(within(deleted).queryByRole("button", { name: "Download" })).not.toBeInTheDocument();
    const rotated = card("Rotated");
    expect(within(rotated).getByText(/does not work any more/)).toBeInTheDocument();
    expect(within(rotated).queryByRole("button", { name: "Download" })).not.toBeInTheDocument();

    // One request for the whole list, each code with its key.
    expect(seen).toHaveLength(1);
    expect(seen[0]?.links).toContainEqual({ slug: "aaaaaaa", secretKey: KEY });
  });

  it("offers to retry when the scan counts cannot be loaded", async () => {
    seed("aaaaaaa", "Poster B");
    mockSummaries({
      aaaaaaa: {
        ok: true,
        slug: "aaaaaaa",
        status: "active",
        targetUrl: "https://example.org/poster",
        scans: 7,
        lastScanAt: null,
      },
    });
    // Handlers added later take precedence: the first request fails, the retry succeeds.
    server.use(http.post(`${API}/api/links/summaries`, () => HttpResponse.error(), { once: true }));
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("could not be loaded");
    expect(within(card("Poster B")).getByText("Scan count unavailable")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("7")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("confirms a deletion made from the dashboard", () => {
    renderPage({ deleted: true });
    expect(screen.getByRole("status")).toHaveTextContent("QR code deleted.");
  });

  it("removes a code only once the in-page confirmation is accepted", async () => {
    seed("aaaaaaa");
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Not scanned yet", { exact: false });

    await user.click(screen.getByRole("button", { name: "Remove from list" }));
    const dialog = screen.getByRole("dialog", { name: "Remove from this list?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(loadCodes()).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Remove from list" }));
    await user.click(screen.getByRole("button", { name: "Yes, remove it" }));
    expect(loadCodes()).toHaveLength(0);
    expect(screen.getByText(/No QR codes saved/)).toBeInTheDocument();
  });

  it("opens a dashboard from a pasted private link", async () => {
    const user = userEvent.setup();
    renderPage();
    const field = screen.getByLabelText("Dashboard link");
    await user.type(field, "not a link");
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Paste the whole dashboard link");

    await user.clear(field);
    await user.type(field, `https://someone.github.io/qr-tracker/#/stats/aaaaaaa/${KEY}`);
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByText("dashboard opened")).toBeInTheDocument();
  });

  it("restores a backup file", async () => {
    const user = userEvent.setup();
    renderPage();
    const payload = JSON.stringify({
      version: 1,
      items: [
        {
          slug: "bbbbbbb",
          label: "Imported",
          secretKey: KEY,
          createdAt: "2026-09-01T00:00:00.000Z",
        },
      ],
    });
    const file = new File([payload], "backup.json", { type: "application/json" });
    await user.upload(screen.getByLabelText("Restore a backup"), file);

    expect(await screen.findByText("1 QR code restored.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Imported" })).toBeInTheDocument();
    expect(await screen.findByText("Not scanned yet", { exact: false })).toBeInTheDocument();
  });

  it("reports invalid backup files", async () => {
    const user = userEvent.setup();
    renderPage();
    const file = new File(["{broken"], "bad.json", { type: "application/json" });
    await user.upload(screen.getByLabelText("Restore a backup"), file);
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid file");
  });
});
