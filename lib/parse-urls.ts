/**
 * Pulls web addresses out of whatever was pasted: one per line, comma separated, a bulleted list…
 * Only tidies input for the form; the server still validates every address.
 */
export const MAX_LINKS_PER_ADD = 20;

// optional scheme, then a dotted host ending in letters, then an optional port, path or query
const LINK = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?([/?#].*)?$/i;

export function parseUrls(input: string): string[] {
  const found = new Map<string, string>();
  for (const raw of input.split(/[\s,]+/)) {
    let token = raw.replace(/^[<("'[]+/, "").replace(/[>"'\].,;:]+$/, "");
    if (token.endsWith(")") && !token.includes("(")) token = token.slice(0, -1);
    if (!LINK.test(token)) continue;
    const url = /^https?:\/\//i.test(token) ? token : `https://${token}`;
    const key = url.replace(/\/$/, "").toLowerCase();
    if (!found.has(key)) found.set(key, url);
  }
  return [...found.values()];
}
