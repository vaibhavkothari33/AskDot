/** Where the widget script is served from, and the snippet owners paste. Client-safe. */
export function widgetBaseUrl(env: { widgetUrl?: string; appUrl?: string }): string {
  const base = (env.widgetUrl || env.appUrl || "").trim().replace(/\/+$/, "");
  return base || "https://YOUR_APP_DOMAIN";
}

export function installSnippet(publicId: string, baseUrl: string): string {
  return `<script
  src="${baseUrl}/widget.js"
  data-bot-id="${publicId}"
  async
></script>`;
}
