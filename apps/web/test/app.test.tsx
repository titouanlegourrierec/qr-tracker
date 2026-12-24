import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { App } from "../src/App.js";

import { KEY, SLUG } from "./msw.js";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe("App shell", () => {
  it("renders the create page and navigation landmarks", () => {
    renderAt("/");
    expect(screen.getByRole("heading", { level: 1, name: "Create a QR code" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main navigation" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
  });

  it("renders the privacy page", () => {
    renderAt("/privacy");
    expect(screen.getByRole("heading", { level: 1, name: "Privacy" })).toBeInTheDocument();
    expect(screen.getByText(/No IP address is ever stored/)).toBeInTheDocument();
  });

  it("links the report form from the footer of every page", async () => {
    const user = userEvent.setup();
    renderAt("/privacy");
    await user.click(screen.getByRole("link", { name: "Report abuse" }));
    expect(screen.getByRole("heading", { level: 1, name: "Report a QR code" })).toBeInTheDocument();
  });

  it("renders the legal notice with the publisher's contact, linked from the footer", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Legal notice" }));
    expect(screen.getByRole("heading", { level: 1, name: "Legal notice" })).toBeInTheDocument();
    expect(screen.getByText(/Titouan Le Gourrierec, who is/)).toBeInTheDocument();
    const mail = screen.getAllByRole("link", { name: "titouanlegourrierec@kaist.ac.kr" })[0];
    expect(mail).toHaveAttribute("href", "mailto:titouanlegourrierec@kaist.ac.kr");
  });

  it("renders a 404 page for unknown routes", () => {
    renderAt("/no-such-page");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });

  it("navigates from the manual stats entry form to the dashboard route", async () => {
    const user = userEvent.setup();
    renderAt("/stats");
    await user.type(screen.getByLabelText(/7-character code/), SLUG);
    await user.type(screen.getByLabelText(/Secret key/), KEY);
    await user.click(screen.getByRole("button", { name: "Open the dashboard" }));
    expect(screen.getByRole("heading", { level: 1, name: "Statistics" })).toBeInTheDocument();
  });

  it("shows a validation error for malformed slug/key", async () => {
    const user = userEvent.setup();
    renderAt("/stats");
    await user.type(screen.getByLabelText(/7-character code/), "bad");
    await user.type(screen.getByLabelText(/Secret key/), "short");
    await user.click(screen.getByRole("button", { name: "Open the dashboard" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Paste the whole dashboard link");
  });

  it("opens the dashboard from a pasted private link, without the key field", async () => {
    const user = userEvent.setup();
    renderAt("/stats");
    await user.type(
      screen.getByLabelText(/7-character code/),
      `https://someone.github.io/qr-tracker/#/stats/${SLUG}/${KEY}`,
    );
    await user.click(screen.getByRole("button", { name: "Open the dashboard" }));
    expect(screen.getByRole("heading", { level: 1, name: "Statistics" })).toBeInTheDocument();
  });

  it("has two menu entries, and keeps My QR codes current on a dashboard", () => {
    renderAt(`/stats/${SLUG}/${KEY}`);
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Create", "My QR codes"]);
    expect(within(nav).getByRole("link", { name: "My QR codes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("names the tab after the page and moves focus to it on navigation", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await waitFor(() => {
      expect(document.title).toBe("Free QR codes with anonymous scan statistics · QR Tracker");
    });
    // Not on the first page: focus stays where the browser put it.
    expect(screen.getByRole("main")).not.toHaveFocus();

    await user.click(screen.getByRole("link", { name: "Privacy" }));
    expect(screen.getByRole("main")).toHaveFocus();
    await waitFor(() => {
      expect(document.title).toBe("Privacy · QR Tracker");
    });
  });

  it("shows an example dashboard without any request", async () => {
    renderAt("/demo");
    expect(screen.getByRole("note")).toHaveTextContent(/Made-up data/);
    expect(
      screen.getByRole("heading", { level: 1, name: "Open day poster (example)" }),
    ).toBeInTheDocument();
    expect(screen.getByText("https://example.org/open-day")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create your QR code" })).toHaveAttribute("href", "/");
    // Nothing to download or manage: it is not a real QR code.
    expect(screen.queryByRole("button", { name: /Download/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Manage this QR code" })).not.toBeInTheDocument();
    expect(await screen.findByText("South Korea")).toBeInTheDocument();
  });
});
