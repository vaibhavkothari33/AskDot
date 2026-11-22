import "server-only";
import dns, { type LookupAddress } from "node:dns";
import { isIP } from "node:net";

/** Thrown when a URL or resolved address is not allowed. Message is safe for customers. */
export class BlockedUrlError extends Error {
  constructor(message = "That address can't be used. Enter a public website address.") {
    super(message);
    this.name = "BlockedUrlError";
  }
}

// ---------- IP classification ----------

function v4ToInt(ip: string): number {
  const p = ip.split(".").map(Number);
  return (((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3]) >>> 0;
}

function inV4Cidr(ip: number, base: string, bits: number): boolean {
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ip & mask) >>> 0 === (v4ToInt(base) & mask) >>> 0;
}

const BLOCKED_V4: [string, number][] = [
  ["0.0.0.0", 8], // "this" network
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, incl. cloud metadata 169.254.169.254
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.88.99.0", 24], // 6to4 relay
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved + broadcast
];

function isBlockedV4(ip: string): boolean {
  const n = v4ToInt(ip);
  return BLOCKED_V4.some(([base, bits]) => inV4Cidr(n, base, bits));
}

/** Parses an IPv6 address into eight 16-bit groups, or null if malformed. */
function parseV6(input: string): number[] | null {
  let ip = input.split("%")[0].toLowerCase(); // strip zone id
  // embedded IPv4 in the last 32 bits, e.g. ::ffff:1.2.3.4
  const lastColon = ip.lastIndexOf(":");
  const tail = ip.slice(lastColon + 1);
  if (tail.includes(".")) {
    if (isIP(tail) !== 4) return null;
    const n = v4ToInt(tail);
    ip =
      ip.slice(0, lastColon + 1) +
      ((n >>> 16) & 0xffff).toString(16) +
      ":" +
      (n & 0xffff).toString(16);
  }
  const halves = ip.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 ? head.length !== 8 : missing < 1) return null;
  const groups = [
    ...head,
    ...Array(halves.length === 2 ? missing : 0).fill("0"),
    ...rest,
  ];
  if (groups.length !== 8) return null;
  const out = groups.map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN));
  return out.some(Number.isNaN) ? null : out;
}

function v4FromGroups(hi: number, lo: number): string {
  return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
}

function isBlockedV6(ip: string): boolean {
  const g = parseV6(ip);
  if (!g) return true; // unparsable: refuse
  const zeros = (from: number, to: number) => g.slice(from, to).every((x) => x === 0);

  if (zeros(0, 8)) return true; // ::
  if (zeros(0, 7) && g[7] === 1) return true; // ::1
  if (zeros(0, 5) && g[5] === 0xffff) return isBlockedV4(v4FromGroups(g[6], g[7])); // ::ffff:a.b.c.d
  if (zeros(0, 6)) return isBlockedV4(v4FromGroups(g[6], g[7])); // deprecated IPv4-compatible
  if (g[0] === 0x64 && g[1] === 0xff9b && zeros(2, 6))
    return isBlockedV4(v4FromGroups(g[6], g[7])); // NAT64
  if (g[0] === 0x2002) return isBlockedV4(v4FromGroups(g[1], g[2])); // 6to4
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((g[0] & 0xffc0) === 0xfec0) return true; // fec0::/10 site-local (deprecated)
  if ((g[0] & 0xff00) === 0xff00) return true; // multicast
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true; // documentation
  if (g[0] === 0x2001 && g[1] === 0) return true; // Teredo
  if (g[0] === 0x0100 && zeros(1, 4)) return true; // discard-only
  return false;
}

/** True when the address must never be contacted (private, loopback, link-local, metadata, ...). */
export function isBlockedIp(ip: string): boolean {
  const bare = ip.replace(/^\[|\]$/g, "");
  const kind = isIP(bare);
  if (kind === 4) return isBlockedV4(bare);
  if (kind === 6) return isBlockedV6(bare);
  return true;
}

// ---------- URL validation ----------

const BLOCKED_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".localdomain",
  ".lan",
  ".home.arpa",
  ".corp",
];

/**
 * Parses and validates a customer-supplied URL. Only public http(s) URLs on
 * default ports are accepted; credentials and fragments are dropped.
 * DNS results are checked separately at connect time (see guardedLookup).
 */
export function parsePublicUrl(raw: string): URL {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048)
    throw new BlockedUrlError("Enter a valid website address.");

  let url: URL;
  try {
    url = new URL(
      /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
  } catch {
    throw new BlockedUrlError("Enter a valid website address.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new BlockedUrlError("Only http and https addresses are supported.");
  }
  if (url.username || url.password) {
    throw new BlockedUrlError("Addresses with a username or password aren't supported.");
  }
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new BlockedUrlError("Only standard web ports (80 and 443) are supported.");
  }

  const host = url.hostname
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "")
    .toLowerCase();
  if (isIP(host)) {
    if (isBlockedIp(host)) throw new BlockedUrlError();
  } else {
    if (
      host === "localhost" ||
      !host.includes(".") ||
      BLOCKED_SUFFIXES.some((s) => host.endsWith(s))
    ) {
      throw new BlockedUrlError();
    }
  }
  url.hash = "";
  return url;
}

// ---------- DNS at connect time ----------

type LookupCb = (
  err: NodeJS.ErrnoException | null,
  address?: string | LookupAddress[],
  family?: number,
) => void;

/**
 * `lookup` function for http(s).request. It runs for the real connection, so
 * the address we validate is the address we connect to. That defeats DNS
 * rebinding (a hostname that resolves to a public IP at check time and a
 * private one at connect time).
 */
export function guardedLookup(
  hostname: string,
  options: dns.LookupOptions,
  callback: LookupCb,
): void {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    const list = addresses as LookupAddress[];
    if (list.length === 0 || list.some((a) => isBlockedIp(a.address))) {
      return callback(
        Object.assign(new BlockedUrlError(), {
          code: "EBLOCKED",
        }) as NodeJS.ErrnoException,
      );
    }
    if (options.all) return callback(null, list);
    return callback(null, list[0].address, list[0].family);
  });
}
