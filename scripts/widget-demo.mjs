// Try the widget in a real browser WITHOUT a database.
//   npm run build:widget && node scripts/widget-demo.mjs
// Starts two servers on different ports, so the browser treats them as different websites:
//   http://localhost:4001  a sample "customer website" with the install snippet pasted in
//   http://localhost:4002  a MOCK of the public widget API (+ widget.js) with the same
//                          contract, CORS rules and error shapes as the real one
// The mock answers with canned text. It exists to see and test the widget, not to replace the real API.
//
// REAL MODE: test against your running app instead of the mock (needs the database set up,
// the assistant published, and `npm run dev` running). Only the sample website starts:
//   DEMO_REAL_URL=http://localhost:3000 DEMO_BOT_ID=bot_xxxxxxxxxxxxxxxxxxxx node scripts/widget-demo.mjs
// In development the app allows pages on localhost automatically, so no domain needs adding.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const SITE_PORT = Number(process.env.DEMO_SITE_PORT ?? 4001);
const API_PORT = Number(process.env.DEMO_API_PORT ?? 4002);
const REAL_URL = process.env.DEMO_REAL_URL?.replace(/\/+$/, "") ?? null;
const BOT = process.env.DEMO_BOT_ID ?? "bot_0123456789abcdef0123";
if (REAL_URL && !/^bot_[a-f0-9]{20}$/.test(BOT)) {
  console.error(
    "Set DEMO_BOT_ID to the assistant's public ID (Install tab), like bot_3f9a1c27d4e85b6a0c12",
  );
  process.exit(1);
}
const ALLOWED = new Set([`http://localhost:${SITE_PORT}`]);
const MESSAGE_LIMIT = Number(process.env.DEMO_LIMIT ?? 6); // per visitor, to show the rate-limit state

const config = {
  available: true,
  title: "Larkspur Bakery",
  accentColor: process.env.DEMO_COLOR ?? "#3978f6",
  position: process.env.DEMO_POSITION ?? "right",
  welcomeMessage: "Hi! Ask us about cakes, orders and delivery.",
  placeholder: "Type your question…",
  suggestedQuestions: ["Do you deliver on Sundays?", "Gluten-free cakes?"],
  poweredBy: { name: "Pebble", url: "https://example.com" },
};

const conversations = new Map(); // id -> { visitor, count }

const cors = (origin) => ({
  "access-control-allow-origin": origin,
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, x-visitor-id",
  "access-control-max-age": "600",
  vary: "Origin",
});

const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(JSON.stringify(body));
};
const err = (res, status, code, message, headers = {}) =>
  json(res, status, { error: { code, message } }, headers);

const sse = (event) => `data: ${JSON.stringify(event)}\n\n`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ANSWERS = [
  {
    match: /sunday|deliver/i,
    text: "Yes, we deliver within 5 miles on Sundays between 10am and 2pm [1]. Details: https://larkspur-bakery.example/delivery.",
    sources: [
      {
        n: 1,
        title: "Delivery and hours",
        url: "https://larkspur-bakery.example/delivery",
        kind: "website",
      },
    ],
  },
  {
    match: /gluten|cake/i,
    text: "Gluten-free cakes need three days' notice [1]. You can order online or call the shop [2].",
    sources: [
      {
        n: 1,
        title: "Cakes and orders",
        url: "https://larkspur-bakery.example/cakes",
        kind: "website",
      },
      { n: 2, title: "Do you take phone orders?", url: null, kind: "faq" },
    ],
  },
];

// ---------- mock widget API (with the real contract) ----------
const api = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${API_PORT}`);
  const origin = req.headers.origin ?? null;
  const allowed = origin && ALLOWED.has(origin);

  if (url.pathname === "/widget.js") {
    try {
      res.writeHead(200, {
        "content-type": "text/javascript; charset=utf-8",
        "cache-control": "no-store",
      });
      return res.end(readFileSync("public/widget.js"));
    } catch {
      res.writeHead(500);
      return res.end("Run `npm run build:widget` first.");
    }
  }

  if (req.method === "OPTIONS") {
    res.writeHead(allowed ? 204 : 403, allowed ? cors(origin) : {});
    return res.end();
  }
  if (!url.pathname.startsWith("/api/v1/public/"))
    return err(res, 404, "not_found", "Not found.");

  // GET without an Origin is served without CORS; any Origin must be allowed
  if (origin !== null && !allowed)
    return err(
      res,
      403,
      "forbidden",
      "This website isn't allowed to use this assistant.",
    );
  const h = allowed ? cors(origin) : {};

  const configMatch = url.pathname.match(/^\/api\/v1\/public\/bots\/([^/]+)\/config$/);
  if (configMatch && req.method === "GET") {
    if (configMatch[1] !== BOT)
      return err(res, 404, "not_found", "Assistant not found.", h);
    return json(res, 200, { data: config }, h);
  }

  const startMatch = url.pathname.match(
    /^\/api\/v1\/public\/bots\/([^/]+)\/conversations$/,
  );
  if (startMatch && req.method === "POST") {
    const visitor = req.headers["x-visitor-id"];
    if (!allowed)
      return err(
        res,
        403,
        "forbidden",
        "This website isn't allowed to use this assistant.",
      );
    if (typeof visitor !== "string" || !/^[0-9a-f-]{36}$/i.test(visitor))
      return err(res, 400, "bad_request", "Invalid input.", h);
    const id = randomUUID();
    conversations.set(id, { visitor, count: 0 });
    return json(res, 201, { data: { conversationId: id } }, h);
  }

  const msgMatch = url.pathname.match(
    /^\/api\/v1\/public\/conversations\/([^/]+)\/messages$/,
  );
  if (msgMatch && req.method === "POST") {
    if (!allowed)
      return err(
        res,
        403,
        "forbidden",
        "This website isn't allowed to use this assistant.",
      );
    const convo = conversations.get(msgMatch[1]);
    if (!convo || convo.visitor !== req.headers["x-visitor-id"])
      return err(res, 404, "not_found", "Conversation not found.", h);
    convo.count += 1;
    if (convo.count > MESSAGE_LIMIT) {
      return err(
        res,
        429,
        "rate_limited",
        "You're sending messages too quickly. Please wait a moment.",
        { ...h, "retry-after": "20" },
      );
    }

    let body = "";
    for await (const c of req) body += c;
    let message = "";
    try {
      message = JSON.parse(body).message ?? "";
    } catch {
      return err(res, 400, "bad_request", "Body must be valid JSON.", h);
    }

    res.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      ...h,
    });
    res.write(sse({ type: "meta", conversationId: msgMatch[1] }));
    const a = ANSWERS.find((x) => x.match.test(message));
    const text =
      a?.text ?? "Sorry, I couldn't find that. Please call us on 020 7946 0000.";
    for (const word of text.split(/(?<= )/)) {
      res.write(sse({ type: "delta", text: word }));
      await sleep(35);
    }
    res.write(
      sse({
        type: "done",
        messageId: randomUUID(),
        usedFallback: !a,
        sources: a?.sources ?? [],
      }),
    );
    return res.end();
  }
  return err(res, 404, "not_found", "Not found.", h);
});

// ---------- the sample customer website ----------
const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Larkspur Bakery (demo site)</title>
<style>
  body{font:16px/1.6 Georgia,serif;margin:0;color:#3b2a20;background:#fbf6ef}
  header{padding:28px 32px;border-bottom:1px solid #e8dccb} header b{font-size:22px}
  main{max-width:760px;margin:0 auto;padding:40px 24px}
  h1{font-size:44px;line-height:1.1;margin:0 0 12px} p{max-width:60ch}
  .card{background:#fff;border:1px solid #e8dccb;border-radius:10px;padding:18px;margin:14px 0}
  /* hostile page styles: the widget must be unaffected by these */
  button{background:red!important;color:lime!important;border-radius:0!important} *{font-family:monospace}
</style></head>
<body>
<header><b>Larkspur Bakery</b> &nbsp; Cakes · Bread · Coffee</header>
<main>
  <h1>Fresh bread, made slowly.</h1>
  <p>This is a pretend customer website. Its own CSS is deliberately hostile (red buttons, monospace everything) to prove the chat widget stays isolated.</p>
  <div class="card"><b>Opening hours</b><br>Mon to Fri 9am to 5pm</div>
  <div class="card"><b>Delivery</b><br>Within five miles</div>
</main>
<script src="${REAL_URL ?? `http://localhost:${API_PORT}`}/widget.js" data-bot-id="${BOT}" ${process.env.DEMO_OPEN === "1" ? 'data-open="true"' : ""} async></script>
</body></html>`;

const site = createServer((req, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(page);
});

if (REAL_URL) {
  console.log(
    `REAL mode: using ${REAL_URL} for the widget script and API (no mock started)`,
  );
} else {
  api.listen(API_PORT, () =>
    console.log(`mock widget API + widget.js  http://localhost:${API_PORT}`),
  );
}
site.listen(SITE_PORT, () =>
  console.log(`sample customer website     http://localhost:${SITE_PORT}  <- open this`),
);

// A leftover copy from an earlier run is the usual cause: say so instead of crashing with a stack trace.
for (const [server, port, name] of [
  [site, SITE_PORT, "sample website"],
  [api, API_PORT, "mock API"],
]) {
  server.on("error", (e) => {
    if (e.code === "EADDRINUSE") {
      console.error(
        `\nPort ${port} (${name}) is already in use, most likely by an earlier copy of this demo.\n` +
          `  - Open http://localhost:${SITE_PORT} to use the copy that is already running, or\n` +
          `  - stop it (Ctrl+C in its terminal), or\n` +
          `  - use other ports:  DEMO_SITE_PORT=4011 DEMO_API_PORT=4012\n` +
          `    (PowerShell: $env:DEMO_SITE_PORT = "4011"; $env:DEMO_API_PORT = "4012")`,
      );
    } else {
      console.error(e);
    }
    process.exit(1);
  });
}
