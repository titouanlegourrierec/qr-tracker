import { validateTargetUrl } from "@qr-tracker/shared";
import { describe, expect, it } from "vitest";

import { withDefaultScheme } from "../src/lib/url-input.js";

describe("withDefaultScheme", () => {
  it.each([
    ["example.org", "https://example.org"],
    ["  www.example.org/page?x=1  ", "https://www.example.org/page?x=1"],
    ["example.org:8080/page", "https://example.org:8080/page"],
    ["//example.org/page", "https://example.org/page"],
  ])("adds https:// to %j", (input, expected) => {
    expect(withDefaultScheme(input)).toBe(expected);
  });

  it.each([
    "https://example.org/page",
    "http://example.org",
    "HTTPS://EXAMPLE.ORG",
    "https:/example.org",
    "ftp://example.org/file",
    "mailto:someone@example.org",
    "javascript:alert(1)",
  ])("keeps %j as typed", (input) => {
    expect(withDefaultScheme(` ${input} `)).toBe(input);
  });

  it("leaves an empty field empty", () => {
    expect(withDefaultScheme("   ")).toBe("");
  });

  it("never turns a refused address into an accepted one", () => {
    for (const input of [
      "javascript:alert(1)",
      "localhost:3000",
      "ftp://example.org",
      "10.0.0.1",
    ]) {
      expect(validateTargetUrl(withDefaultScheme(input)).ok).toBe(false);
    }
  });
});
