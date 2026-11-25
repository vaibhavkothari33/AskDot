/** All widget CSS lives inside the Shadow DOM, so it can neither leak out nor be overridden by the host page. */
export const CSS = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }
.root {
  --accent: #3978f6; --on-accent: #fff;
  --bg: #fff; --fg: #171717; --muted: #737373; --border: #e5e3de; --soft: #f0efeb; --tint: #f4f3f0;
  font: 14px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: var(--fg);
}
button, textarea { font: inherit; color: inherit; }

.launcher {
  position: fixed; bottom: 20px; z-index: 2147483000;
  width: 58px; height: 58px; border-radius: 50%; border: 0; cursor: pointer;
  background: var(--accent); color: var(--on-accent);
  background-image: linear-gradient(145deg, rgba(255,255,255,.22), rgba(255,255,255,0) 55%);
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 10px 28px rgba(0,0,0,.22), 0 2px 6px rgba(0,0,0,.14), inset 0 1px 0 rgba(255,255,255,.18);
  transition: transform .2s cubic-bezier(.22,1,.36,1);
}
.launcher:hover { transform: translateY(-2px) scale(1.04); }
.launcher:active { transform: scale(.96); }
.launcher span { position: absolute; display: flex; transition: opacity .18s ease, transform .25s cubic-bezier(.22,1,.36,1); }
.launcher .i-close, .launcher[aria-expanded="true"] .i-chat { opacity: 0; transform: rotate(-60deg) scale(.6); }
.launcher[aria-expanded="true"] .i-close { opacity: 1; transform: none; }
.launcher .i-close svg { width: 24px; height: 24px; }
.launcher:focus-visible, .btn:focus-visible, .chip:focus-visible, .send:focus-visible, a:focus-visible {
  outline: 2px solid var(--accent); outline-offset: 2px;
}
.right .launcher, .right .panel { right: 20px; }
.left .launcher, .left .panel { left: 20px; }

.panel {
  position: fixed; bottom: 90px; z-index: 2147483000;
  width: 380px; height: min(640px, calc(100vh - 112px));
  background: var(--bg); border: 1px solid rgba(0,0,0,.08); border-radius: 22px;
  box-shadow: 0 24px 64px -12px rgba(0,0,0,.28), 0 8px 20px -8px rgba(0,0,0,.18);
  display: none; flex-direction: column; overflow: hidden;
}
.right .panel { transform-origin: bottom right; }
.left .panel { transform-origin: bottom left; }
.panel.open { display: flex; animation: rise .28s cubic-bezier(.22,1,.36,1); }
@keyframes rise { from { opacity: 0; transform: translateY(14px) scale(.96); } to { opacity: 1; transform: none; } }

.header {
  display: flex; align-items: center; gap: 12px; padding: 16px 14px 16px 16px;
  background: var(--accent); color: var(--on-accent);
  background-image:
    radial-gradient(120% 140% at 100% 0%, rgba(255,255,255,.24), rgba(255,255,255,0) 55%),
    linear-gradient(180deg, rgba(255,255,255,.06), rgba(0,0,0,.1));
}
.avatar {
  position: relative; width: 42px; height: 42px; border-radius: 14px; flex: none; background: #fff;
  display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,.18);
}
.avatar svg { width: 32px; height: 32px; }
.avatar::after {
  content: ""; position: absolute; right: -3px; bottom: -3px; width: 11px; height: 11px;
  border-radius: 50%; background: #2fbf71; border: 2px solid #fff;
}
.who { flex: 1; min-width: 0; }
.title { font-weight: 650; font-size: 15px; line-height: 1.3; letter-spacing: -.01em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sub { font-size: 12px; opacity: .78; line-height: 1.4; }
.btn { background: transparent; border: 0; color: inherit; cursor: pointer; padding: 8px; border-radius: 10px; line-height: 0; opacity: .85; }
.btn:hover { background: rgba(127,127,127,.24); opacity: 1; }

.log { flex: 1; overflow-y: auto; padding: 18px 16px; display: flex; flex-direction: column; gap: 10px; background: var(--bg); scrollbar-width: thin; }
.intro { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px; margin: auto 0; padding: 12px 20px; }
.intro strong { font-size: 17px; letter-spacing: -.01em; }
.intro small { font-size: 13px; color: var(--muted); }

.msg { max-width: 86%; padding: 10px 14px; border-radius: 18px; white-space: pre-wrap; overflow-wrap: anywhere; animation: pop .22s ease; }
.msg.bot { align-self: flex-start; background: var(--tint); border-bottom-left-radius: 6px; }
.msg.user { align-self: flex-end; background: var(--accent); color: var(--on-accent); border-bottom-right-radius: 6px; }
@keyframes pop { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.msg a { color: var(--accent); text-decoration: underline; text-underline-offset: 2px; }
.msg sup { background: var(--bg); color: var(--muted); border-radius: 4px; padding: 0 4px; margin: 0 2px; font-size: 10px; font-weight: 600; }
.msg.err { background: #fdf1f1; color: #b42318; }

.typing { display: inline-flex; gap: 4px; padding: 4px 0; }
.typing i { width: 7px; height: 7px; border-radius: 50%; background: var(--muted); animation: blink 1.1s infinite; }
.typing i:nth-child(2) { animation-delay: .18s; } .typing i:nth-child(3) { animation-delay: .36s; }
@keyframes blink { 0%, 80%, 100% { opacity: .25; transform: none; } 40% { opacity: 1; transform: translateY(-3px); } }

.sources { align-self: flex-start; display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: -2px 0 0; padding: 0; }
.sources li { display: flex; }
.source { display: inline-flex; gap: 6px; align-items: center; max-width: 240px; padding: 3px 10px; border: 1px solid var(--border); border-radius: 999px; font-size: 12px; color: var(--fg); text-decoration: none; background: var(--bg); }
.source b { color: var(--muted); font-weight: 600; }
.source span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
a.source:hover { background: var(--soft); }

.chips { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; padding: 0 16px 10px; }
.chips:empty { display: none; }
.chip {
  border: 1px solid var(--border); border-color: color-mix(in srgb, var(--accent) 28%, #fff);
  background: var(--bg); border-radius: 14px; padding: 8px 13px; font-size: 13px; cursor: pointer; text-align: left;
  transition: background-color .15s ease, transform .15s ease;
}
.chip:hover { background: var(--soft); background: color-mix(in srgb, var(--accent) 9%, #fff); transform: translateY(-1px); }

.composer { padding: 4px 12px 12px; background: var(--bg); }
.field {
  display: flex; align-items: flex-end; gap: 6px; padding: 5px 5px 5px 6px;
  border: 1px solid var(--border); border-radius: 24px; background: var(--bg);
  box-shadow: 0 2px 10px -4px rgba(0,0,0,.12); transition: border-color .15s ease, box-shadow .15s ease;
}
.field:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(127,127,127,.18); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 20%, transparent); }
textarea {
  flex: 1; min-width: 0; resize: none; border: 0; outline: 0; padding: 8px 10px;
  max-height: 120px; min-height: 36px; line-height: 20px; background: transparent;
}
.send {
  flex: none; width: 36px; height: 36px; border: 0; border-radius: 50%; background: var(--accent); color: var(--on-accent);
  cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform .15s ease, opacity .15s ease;
}
.send:not(:disabled):hover { transform: scale(1.06); }
.send:disabled { background: var(--soft); color: var(--muted); cursor: not-allowed; }
.brand { display: flex; justify-content: center; padding: 8px 12px 10px; border-top: 1px solid var(--border); background: #faf9f6; }
.brand-link {
  display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px 4px 8px; border-radius: 999px;
  border: 1px solid var(--border); background: #fff; font-size: 11px; color: var(--muted); text-decoration: none;
  white-space: pre; transition: border-color .15s ease, transform .15s ease;
}
a.brand-link:hover { border-color: #3978f6; transform: translateY(-1px); }
.brand-link b { color: var(--fg); font-weight: 700; font-size: 12px; letter-spacing: -.02em; text-transform: lowercase; }
.brand-dot { display: inline-flex; }
.brand-dot svg { width: 18px; height: 18px; }

/* preview (dashboard): the panel sits inside its container instead of floating over the page */
.inline .launcher { position: absolute; bottom: 12px; }
.inline .panel { position: absolute; bottom: 82px; width: min(370px, calc(100% - 24px)); height: min(560px, calc(100% - 94px)); }
.inline.right .launcher, .inline.right .panel { right: 12px; }
.inline.left .launcher, .inline.left .panel { left: 12px; }

@media (max-width: 480px) {
  .panel { inset: 0; width: 100%; height: 100dvh; border-radius: 0; border: 0; bottom: 0; right: 0; left: 0; }
  .panel.open ~ .launcher { display: none; }
  .inline .panel { inset: auto; position: absolute; bottom: 82px; width: calc(100% - 24px); border-radius: 20px; }
}
@media (prefers-reduced-motion: reduce) {
  .launcher, .launcher span, .panel.open, .msg, .chip, .send { animation: none; transition: none; }
  .typing i { animation: none; opacity: .6; }
}
`;
