type Level = "debug" | "info" | "warn" | "error";
type Context = Record<string, unknown>;

const REDACT = /(key|secret|token|password|authorization|cookie)/i;

function redact(ctx: Context): Context {
  return Object.fromEntries(
    Object.entries(ctx).map(([k, v]) => [k, REDACT.test(k) ? "[redacted]" : v]),
  );
}

function log(level: Level, message: string, ctx: Context = {}) {
  const line = JSON.stringify({
    level,
    message,
    time: new Date().toISOString(),
    ...redact(ctx),
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

/** Structured logger. Do not pass full conversation text or secrets. */
export const logger = {
  debug: (m: string, c?: Context) => log("debug", m, c),
  info: (m: string, c?: Context) => log("info", m, c),
  warn: (m: string, c?: Context) => log("warn", m, c),
  error: (m: string, c?: Context) => log("error", m, c),
};
