/** All widget CSS lives inside the Shadow DOM, so it can neither leak out nor be overridden by the host page. */
export const CSS = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }
.root {
  --accent: #3978f6; --on-accent: #fff;
  --bg: #fff; --fg: #171717; --muted: #737373; --border: #e5e3de; --soft: #f0efeb;
  font: 14px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: var(--fg);
}
button, textarea { font: inherit; color: inherit; }

.launcher {
  position: fixed; bottom: 20px; z-index: 2147483000;
  width: 56px; height: 56px; border-radius: 50%; border: 0; cursor: pointer;
  background: var(--accent); color: var(--on-accent);
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 6px 24px rgba(0,0,0,.22);
  transition: transform .2s ease;
}
.launcher:hover { transform: scale(1.06); }
.launcher:focus-visible, .btn:focus-visible, .chip:focus-visible, textarea:focus-visible, a:focus-visible {
  outline: 2px solid var(--accent); outline-offset: 2px;
}
.right .launcher, .right .panel { right: 20px; }
.left .launcher, .left .panel { left: 20px; }

.panel {
  position: fixed; bottom: 88px; z-index: 2147483000;
  width: 380px; height: min(640px, calc(100vh - 110px));
  background: var(--bg); border: 1px solid var(--border); border-radius: 16px;
  box-shadow: 0 12px 48px rgba(0,0,0,.24);
  display: none; flex-direction: column; overflow: hidden;
}
.panel.open { display: flex; animation: rise .22s ease; }
@keyframes rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }

.header {
  display: flex; align-items: center; gap: 10px; padding: 14px 16px;
  background: var(--accent); color: var(--on-accent);
}
.avatar {
  width: 32px; height: 32px; border-radius: 50%; flex: none;
  background: var(--on-accent); color: var(--accent);
  display: flex; align-items: center; justify-content: center; font-weight: 700;
}
.title { flex: 1; font-weight: 600; font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.btn { background: transparent; border: 0; color: inherit; cursor: pointer; padding: 6px; border-radius: 8px; line-height: 0; }
.btn:hover { background: rgba(255,255,255,.18); }

.log { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; background: var(--bg); }
.msg { max-width: 86%; padding: 9px 13px; border-radius: 16px; white-space: pre-wrap; overflow-wrap: anywhere; }
.msg.bot { align-self: flex-start; border: 1px solid var(--border); border-bottom-left-radius: 4px; }
.msg.user { align-self: flex-end; background: var(--soft); border-bottom-right-radius: 4px; }
.msg a { color: var(--accent); text-decoration: underline; text-underline-offset: 2px; }
.msg sup { background: var(--soft); color: var(--muted); border-radius: 4px; padding: 0 4px; margin: 0 2px; font-size: 10px; font-weight: 600; }
.msg.err { border-color: #d94b4b; color: #b42318; }

.typing { display: inline-flex; gap: 4px; padding: 4px 0; }
.typing i { width: 6px; height: 6px; border-radius: 50%; background: var(--muted); animation: blink 1.1s infinite; }
.typing i:nth-child(2) { animation-delay: .18s; } .typing i:nth-child(3) { animation-delay: .36s; }
@keyframes blink { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }

.sources { align-self: flex-start; display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: -4px 0 0; padding: 0; }
.sources li { display: flex; }
.source { display: inline-flex; gap: 6px; align-items: center; max-width: 240px; padding: 3px 10px; border: 1px solid var(--border); border-radius: 999px; font-size: 12px; color: var(--fg); text-decoration: none; background: var(--bg); }
.source b { color: var(--muted); font-weight: 600; }
.source span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
a.source:hover { background: var(--soft); }

.chips { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 16px 12px; }
.chip { border: 1px solid var(--border); background: var(--bg); border-radius: 999px; padding: 6px 12px; font-size: 13px; cursor: pointer; }
.chip:hover { background: var(--soft); }

.composer { display: flex; align-items: flex-end; gap: 8px; padding: 10px 12px; border-top: 1px solid var(--border); background: var(--bg); }
textarea {
  flex: 1; resize: none; border: 1px solid var(--border); border-radius: 12px; padding: 9px 12px;
  max-height: 120px; min-height: 40px; background: var(--bg);
}
.send { flex: none; width: 40px; height: 40px; border: 0; border-radius: 12px; background: var(--accent); color: var(--on-accent); cursor: pointer; display: flex; align-items: center; justify-content: center; }
.send:disabled { opacity: .45; cursor: not-allowed; }
.brand { text-align: center; font-size: 11px; color: var(--muted); padding: 0 0 8px; background: var(--bg); }
.brand a { color: var(--muted); }

/* preview (dashboard): the panel sits inside its container instead of floating over the page */
.inline .launcher { position: absolute; bottom: 8px; }
.inline .panel { position: absolute; bottom: 72px; width: min(380px, calc(100% - 16px)); height: min(560px, calc(100% - 88px)); }
.inline.right .launcher, .inline.right .panel { right: 8px; }
.inline.left .launcher, .inline.left .panel { left: 8px; }

@media (max-width: 480px) {
  .panel { inset: 0; width: 100%; height: 100dvh; border-radius: 0; border: 0; bottom: 0; right: 0; left: 0; }
  .panel.open ~ .launcher { display: none; }
  .inline .panel { inset: auto; position: absolute; bottom: 72px; width: calc(100% - 16px); border-radius: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .launcher, .panel.open { animation: none; transition: none; }
  .typing i { animation: none; opacity: .6; }
}
`;
