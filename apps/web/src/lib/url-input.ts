/** Schemes kept as typed, so validateTargetUrl can refuse them with a clear message. */
const KNOWN_SCHEME = /^(?:https?|ftp|mailto|tel|sms|javascript|data|file|blob|about|vbscript):/i;

/**
 * Turns what people type in a destination field into an address: most paste a full link,
 * but "example.org/page" or "www.example.org" has no scheme, and gets "https://" in front.
 * Anything that already names a scheme is only trimmed, so validateTargetUrl still decides.
 */
export function withDefaultScheme(input: string): string {
  const trimmed = input.trim();
  if (trimmed === "") return "";
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  // "scheme://…", or a known scheme without its slashes ("https:/host", "mailto:…"). A host
  // with a port ("example.org:8080/page") is neither, and gets the default scheme.
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) || KNOWN_SCHEME.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
