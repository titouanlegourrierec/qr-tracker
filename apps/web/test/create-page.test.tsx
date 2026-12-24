import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { qrPngDataUrl } from "../src/lib/qr.js";
import { loadCodes } from "../src/lib/storage.js";
import { CreatePage } from "../src/pages/CreatePage.js";

import { KEY, server, SLUG } from "./msw.js";

vi.mock("../src/lib/qr.js", () => ({
  qrSvg: () => Promise.resolve("<svg><title>qr</title></svg>"),
  qrPngDataUrl: vi.fn(() => Promise.resolve("data:image/png;base64,AAAA")),
}));

const API = "http://localhost:8787";

const resetSpy = vi.fn();

/** Fake Turnstile: renders synchronously and hands out a token immediately. */
function stubTurnstile(): void {
  resetSpy.mockClear();
  window.turnstile = {
    render: (_el, options) => {
      options.callback("test-token");
      return "widget-1";
    },
    reset: resetSpy,
    remove: vi.fn(),
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <CreatePage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  stubTurnstile();
});

afterEach(() => {
  delete (window as { turnstile?: unknown }).turnstile;
  vi.restoreAllMocks();
});

describe("CreatePage", () => {
  it("creates a QR code, then shows it with the dashboard link to keep", async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/api/links`, async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        expect(body.turnstileToken).toBe("test-token");
        expect(body.label).toBe("Poster");
        return HttpResponse.json(
          { slug: SLUG, shortUrl: `${API}/r/${SLUG}`, secretKey: KEY },
          { status: 201 },
        );
      }),
    );

    renderPage();
    const submit = screen.getByRole("button", { name: "Create QR code" });
    await waitFor(() => {
      expect(submit).toBeEnabled();
    });

    await user.type(screen.getByLabelText(/Destination address/), "https://example.org/page");
    await user.type(screen.getByLabelText(/Name/), "Poster");
    await user.click(submit);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Your QR code is ready" }),
    ).toBeInTheDocument();
    expect(screen.getByAltText(`QR code for ${API}/r/${SLUG}`)).toBeInTheDocument();
    // A recap of what was created.
    expect(screen.getByText("Poster")).toBeInTheDocument();
    expect(screen.getByText("https://example.org/page")).toBeInTheDocument();
    // The private dashboard link keeps the key in the fragment; the bare key is folded away.
    expect(screen.getByRole("heading", { name: "Keep your private dashboard link" })).toBeVisible();
    expect(screen.getByText(new RegExp(`#/stats/${SLUG}/${KEY}$`))).toBeInTheDocument();
    expect(screen.getByText("Show the secret key on its own")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the dashboard" })).toHaveAttribute(
      "href",
      `/stats/${SLUG}/${KEY}`,
    );

    // Saved to the local list.
    const codes = loadCodes();
    expect(codes).toHaveLength(1);
    expect(codes[0]).toMatchObject({ slug: SLUG, secretKey: KEY, label: "Poster" });
  });

  it("explains how it works and links to the example dashboard", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: "How it works" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See an example dashboard/ })).toHaveAttribute(
      "href",
      "/demo",
    );
  });

  async function createOne(user: ReturnType<typeof userEvent.setup>, typed = "example.org/page") {
    const sent: Record<string, unknown>[] = [];
    server.use(
      http.post(`${API}/api/links`, async ({ request }) => {
        sent.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(
          { slug: SLUG, shortUrl: `${API}/r/${SLUG}`, secretKey: KEY },
          { status: 201 },
        );
      }),
    );
    renderPage();
    const submit = screen.getByRole("button", { name: "Create QR code" });
    await waitFor(() => {
      expect(submit).toBeEnabled();
    });
    await user.type(screen.getByLabelText(/Destination address/), typed);
    await user.click(submit);
    await screen.findByRole("heading", { level: 1, name: "Your QR code is ready" });
    return sent;
  }

  function leavePage(): boolean {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  }

  it("completes an address typed without https://", async () => {
    const user = userEvent.setup();
    const sent = await createOne(user, "example.org/page");
    expect(sent[0]?.targetUrl).toBe("https://example.org/page");
  });

  it("moves focus to the result and names each copy button", async () => {
    const user = userEvent.setup();
    await createOne(user);
    expect(screen.getByRole("heading", { level: 1, name: "Your QR code is ready" })).toHaveFocus();
    for (const name of ["Copy QR code link", "Copy dashboard link", "Copy secret key"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("asks before leaving until the dashboard link is confirmed as saved", async () => {
    const user = userEvent.setup();
    await createOne(user);
    expect(leavePage()).toBe(true);

    await user.click(screen.getByRole("checkbox", { name: /saved my dashboard link/ }));
    expect(leavePage()).toBe(false);

    await user.click(screen.getByRole("checkbox", { name: /saved my dashboard link/ }));
    expect(leavePage()).toBe(true);
  });

  it("goes back to the form for another QR code", async () => {
    const user = userEvent.setup();
    await createOne(user);
    await user.click(screen.getByRole("button", { name: "Create another QR code" }));
    // Kept in My QR codes: no need to ask.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Create a QR code" })).toBeVisible();
    expect(screen.getByLabelText(/Destination address/)).toHaveValue("");
  });

  it("says so, and asks before leaving, when the browser could not keep the code", async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    await createOne(user);
    expect(screen.getByRole("alert")).toHaveTextContent(/could not keep a copy/);
    expect(screen.queryByText(/was also added to My QR codes/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create another QR code" }));
    const dialog = screen.getByRole("dialog", { name: "Leave without the dashboard link?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { level: 1, name: "Your QR code is ready" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Create another QR code" }));
    await user.click(screen.getByRole("button", { name: "Leave anyway" }));
    expect(screen.getByRole("heading", { level: 1, name: "Create a QR code" })).toBeVisible();
  });

  it("says so when the QR code image cannot be created", async () => {
    const user = userEvent.setup();
    await createOne(user);
    vi.mocked(qrPngDataUrl).mockRejectedValueOnce(new Error("no canvas"));
    await user.click(screen.getByRole("button", { name: "Download PNG (for print)" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/image could not be created/);
  });

  it("prints a poster with the chosen headline", async () => {
    const user = userEvent.setup();
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    await createOne(user);
    await user.click(screen.getByRole("button", { name: "Print a poster" }));
    const dialog = screen.getByRole("dialog", { name: "Print a poster" });
    const headline = within(dialog).getByLabelText("Headline");
    expect(headline).toHaveValue("Scan me");
    await user.clear(headline);
    await user.type(headline, "Open day survey");
    await user.click(within(dialog).getByRole("button", { name: "Print" }));
    expect(print).toHaveBeenCalledOnce();
    const poster = document.querySelector(".print-poster");
    expect(poster).toHaveTextContent("Open day survey");
    expect(poster).toHaveTextContent(`localhost:8787/r/${SLUG}`);
    expect(poster).toHaveTextContent("Opens example.org");

    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(document.querySelector(".print-poster")).toBeNull();
  });

  it("pre-validates the URL client-side", async () => {
    const user = userEvent.setup();
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Create QR code" })).toBeEnabled();
    });
    await user.click(screen.getByRole("button", { name: "Create QR code" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the address");

    await user.type(screen.getByLabelText(/Destination address/), "http://localhost:3000");
    await user.click(screen.getByRole("button", { name: "Create QR code" }));
    expect(screen.getByRole("alert")).toHaveTextContent("This address can't be used");
  });

  it("shows a friendly message for API errors and resets Turnstile", async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/api/links`, () =>
        HttpResponse.json(
          { error: { code: "RATE_LIMITED", message: "Too many requests" } },
          { status: 429 },
        ),
      ),
    );
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Create QR code" })).toBeEnabled();
    });
    await user.type(screen.getByLabelText(/Destination address/), "https://example.org");
    await user.click(screen.getByRole("button", { name: "Create QR code" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests");
    expect(resetSpy).toHaveBeenCalled();
  });

  it("keeps the submit button disabled until Turnstile provides a token", () => {
    window.turnstile = {
      render: () => "widget-1", // never calls back
      reset: vi.fn(),
      remove: vi.fn(),
    };
    renderPage();
    expect(screen.getByRole("button", { name: "Create QR code" })).toBeDisabled();
    expect(screen.getByText(/Anti-bot verification/)).toBeInTheDocument();
  });
});
