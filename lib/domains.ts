/**
 * Domain rules for the embeddable widget. Pure functions so the security-critical
 * logic is easy to test and shared by the dashboard (input) and the public API (checks).
 * No Node-only imports, so it also works in the browser.
 */

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD = /^([a-z]{2,}|xn--[a-z0-9-]+)$/;

/**
 * Turns whatever an owner typed ("https://www.Example.com:8443/shop?x=1") into the bare
 * domain we store ("example.com"). A leading "www." is dropped because subdomains are
 * always covered. Rejects IPs, localhost, single-label names, and anything malformed.
 */
export function normalizeDomainInput(raw: string): string {
  let s = raw.trim().toLowerCase();
  if (!s || s.length > 300)
    throw new DomainError("Enter a website address, like example.com.");

  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, ""); // scheme
  s = s.replace(/^[^/@]*@/, ""); // credentials
  s = s.split(/[/?#]/)[0]; // path, query, fragment
  s = s.replace(/:\d+$/, ""); // port
  s = s.replace(/\.$/, ""); // trailing dot
  s = s.replace(/^www\./, "");

  if (s.startsWith("*.")) {
    throw new DomainError(
      "Wildcards aren't needed: example.com already covers its subdomains.",
    );
  }
  // IPv4 (digits and dots) or anything IPv6-like (colons or brackets)
  if (s.includes(":") || /^\[.*\]$/.test(s) || /^\d+(\.\d+)*$/.test(s)) {
    throw new DomainError("Use a domain name, not an IP address.");
  }
  if (s === "localhost" || s.endsWith(".localhost")) {
    throw new DomainError(
      "localhost is allowed automatically while you develop locally.",
    );
  }
  const labels = s.split(".");
  if (labels.length < 2 || s.length > 253) {
    throw new DomainError("Enter a full domain name, like example.com.");
  }
  const tld = labels[labels.length - 1];
  if (!TLD.test(tld) || labels.some((l) => !LABEL.test(l) && l !== tld)) {
    throw new DomainError("That doesn't look like a valid domain name.");
  }
  return s;
}

export function isLocalHost(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return (
    h === "localhost" || h === "127.0.0.1" || h === "::1" || h.endsWith(".localhost")
  );
}

/** A hostname matches an allowed domain if it IS that domain or a subdomain of it. */
export function hostMatchesDomain(hostname: string, domain: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  const d = domain.toLowerCase();
  // the leading dot is what stops "evilexample.com" matching "example.com"
  return h === d || h.endsWith(`.${d}`);
}

/**
 * Checks a browser `Origin` header against an assistant's allowed domains.
 * - only http(s) origins
 * - `localhost` is allowed only when `allowLocalhost` (local development)
 * Not authentication: non-browser clients can send any Origin. It stops other
 * websites from embedding the widget in a visitor's browser.
 */
export function originAllowed(
  origin: string | null | undefined,
  domains: string[],
  opts: { allowLocalhost?: boolean } = {},
): boolean {
  if (!origin) return false;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (url.username || url.password) return false;
  // a real Origin has no path; anything else is not a browser-generated Origin
  if (url.pathname !== "/" || url.search || url.hash) return false;

  const host = url.hostname;
  if (isLocalHost(host)) return !!opts.allowLocalhost;
  return domains.some((d) => hostMatchesDomain(host, d));
}
