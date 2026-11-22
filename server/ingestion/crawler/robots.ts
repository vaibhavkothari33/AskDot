import "server-only";
import { LIMITS } from "@/lib/limits";
import { assertOk, CrawlError, safeFetch } from "./safe-fetch";

export interface RobotsRules {
  allow: string[];
  disallow: string[];
}

const ALLOW_ALL: RobotsRules = { allow: [], disallow: [] };

/**
 * Parses robots.txt for our crawler token. A group that names our token wins
 * over the `*` group (RFC 9309).
 */
export function parseRobots(text: string, token: string): RobotsRules {
  const groups: { agents: string[]; allow: string[]; disallow: string[] }[] = [];
  let current: (typeof groups)[number] | null = null;
  let lastWasAgent = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();

    if (field === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], allow: [], disallow: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (field === "allow") current.allow.push(value);
    else if (field === "disallow") current.disallow.push(value);
  }

  const t = token.toLowerCase();
  const specific = groups.filter((g) => g.agents.some((a) => a !== "*" && t.includes(a)));
  const pick = specific.length ? specific : groups.filter((g) => g.agents.includes("*"));
  return {
    allow: pick.flatMap((g) => g.allow).filter(Boolean),
    // an empty Disallow means "allow everything", so it contributes no rule
    disallow: pick.flatMap((g) => g.disallow).filter(Boolean),
  };
}

function patternToRegex(pattern: string): RegExp {
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split("*")
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

/** Longest matching rule wins; on a tie, Allow beats Disallow. */
export function isAllowedByRobots(rules: RobotsRules, pathAndQuery: string): boolean {
  let best: { len: number; allow: boolean } | null = null;
  const consider = (patterns: string[], allow: boolean) => {
    for (const p of patterns) {
      if (!patternToRegex(p).test(pathAndQuery)) continue;
      const len = p.length;
      if (!best || len > best.len || (len === best.len && allow)) best = { len, allow };
    }
  };
  consider(rules.disallow, false);
  consider(rules.allow, true);
  return best ? (best as { allow: boolean }).allow : true;
}

/** Fetches and applies the site's robots.txt for one URL. Throws CrawlError if disallowed. */
export async function assertCrawlAllowed(pageUrl: string): Promise<void> {
  const url = new URL(pageUrl);
  let rules = ALLOW_ALL;
  try {
    const robots = await safeFetch(`${url.origin}/robots.txt`, {
      maxBytes: 512 * 1024,
      accept: ["text/plain", "text/html", "application/octet-stream", "text/"],
    });
    if (robots.status >= 200 && robots.status < 300) {
      rules = parseRobots(robots.body, LIMITS.crawl.userAgentToken);
    } else if (robots.status === 429 || robots.status >= 500) {
      assertOk(robots); // unavailable: be polite and retry later (RFC 9309)
    }
    // other 4xx: no robots.txt, everything is allowed
  } catch (err) {
    if (err instanceof CrawlError && !err.retryable) {
      // e.g. unsupported content type: treat as no usable robots.txt
      rules = ALLOW_ALL;
    } else {
      throw err;
    }
  }
  if (!isAllowedByRobots(rules, url.pathname + url.search)) {
    throw new CrawlError("This site's robots.txt asks crawlers not to read that page.");
  }
}
