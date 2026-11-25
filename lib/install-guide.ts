/**
 * How to install the widget, framework by framework. One source of truth for the /docs page and
 * for the Markdown handed to coding agents, so the two can never disagree. Pure and client-safe.
 * Behaviour described here comes from widget/src/boot.ts: keep them in step.
 */

export const BOT_ID_PLACEHOLDER = "YOUR_BOT_ID";

/** Only a real public ID is ever written into code people will copy and run. */
export function safeBotId(value: string | null | undefined): string {
  const v = value?.trim() ?? "";
  return /^bot_[a-f0-9]{20}$/.test(v) ? v : BOT_ID_PLACEHOLDER;
}

export interface CodeBlock {
  /** The file to put it in. */
  file: string;
  language: "html" | "tsx" | "vue" | "svelte" | "astro";
  code: string;
}

export interface Framework {
  id: string;
  label: string;
  intro: string;
  blocks: CodeBlock[];
  notes: string[];
}

const tag = (base: string, bot: string, indent = "") =>
  [
    "<script",
    `  src="${base}/widget.js"`,
    `  data-bot-id="${bot}"`,
    "  async",
    "></script>",
  ]
    .map((line) => indent + line)
    .join("\n");

export function frameworks(base: string, bot: string): Framework[] {
  const src = `${base}/widget.js`;
  return [
    {
      id: "html",
      label: "HTML",
      intro:
        "Paste the tag just before the closing </body> tag, on every page that should show the chat.",
      blocks: [
        { file: "index.html", language: "html", code: `${tag(base, bot)}\n</body>` },
      ],
      notes: ["If your pages share a footer template, put it there once."],
    },
    {
      id: "nextjs",
      label: "Next.js",
      intro:
        "Use next/script in a layout so it loads once and stays across page changes.",
      blocks: [
        {
          file: "app/layout.tsx (App Router)",
          language: "tsx",
          code: `import Script from "next/script";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Script
          src="${src}"
          data-bot-id="${bot}"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}`,
        },
        {
          file: "pages/_app.tsx (Pages Router)",
          language: "tsx",
          code: `import type { AppProps } from "next/app";
import Script from "next/script";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <Component {...pageProps} />
      <Script
        src="${src}"
        data-bot-id="${bot}"
        strategy="afterInteractive"
      />
    </>
  );
}`,
        },
      ],
      notes: [
        "Use only one of the two files, matching your router.",
        "Keep your existing layout: add only the import and the <Script> element.",
      ],
    },
    {
      id: "react",
      label: "React",
      intro:
        "For Vite, Create React App and similar. The simplest way is the HTML tab: put the tag in index.html. Use a component only if you need to control when it appears.",
      blocks: [
        {
          file: "src/ChatWidget.tsx",
          language: "tsx",
          code: `import { useEffect } from "react";

const SRC = "${src}";

export function ChatWidget() {
  useEffect(() => {
    // add the script once, even when React runs effects twice in development
    if (document.querySelector(\`script[src="\${SRC}"]\`)) return;
    const script = document.createElement("script");
    script.src = SRC;
    script.async = true;
    script.setAttribute("data-bot-id", "${bot}");
    document.body.appendChild(script);
  }, []);

  return null;
}`,
        },
        {
          file: "src/App.tsx",
          language: "tsx",
          code: `import { ChatWidget } from "./ChatWidget";

export default function App() {
  return (
    <>
      {/* your app */}
      <ChatWidget />
    </>
  );
}`,
        },
      ],
      notes: [
        "Render <ChatWidget /> once, near the root.",
        "The widget stays on the page across client-side route changes.",
      ],
    },
    {
      id: "vue",
      label: "Vue",
      intro: "For Vue with Vite, put the tag in index.html.",
      blocks: [
        {
          file: "index.html",
          language: "html",
          code: `  <body>\n    <div id="app"></div>\n${tag(base, bot, "    ")}\n  </body>`,
        },
      ],
      notes: [
        "For Nuxt, add the script with its head configuration, keeping the data-bot-id attribute.",
      ],
    },
    {
      id: "angular",
      label: "Angular",
      intro: "Put the tag in the application's index.html.",
      blocks: [
        {
          file: "src/index.html",
          language: "html",
          code: `<body>\n  <app-root></app-root>\n${tag(base, bot, "  ")}\n</body>`,
        },
      ],
      notes: [],
    },
    {
      id: "svelte",
      label: "SvelteKit",
      intro: "Add the tag to the HTML shell that every page uses.",
      blocks: [
        {
          file: "src/app.html",
          language: "html",
          code: `  <body data-sveltekit-preload-data="hover">\n    <div style="display: contents">%sveltekit.body%</div>\n${tag(base, bot, "    ")}\n  </body>`,
        },
      ],
      notes: [],
    },
    {
      id: "astro",
      label: "Astro",
      intro: "Add it to your shared layout. is:inline stops Astro from bundling the tag.",
      blocks: [
        {
          file: "src/layouts/Layout.astro",
          language: "astro",
          code: `<body>
  <slot />
  <script
    is:inline
    src="${src}"
    data-bot-id="${bot}"
    async
  ></script>
</body>`,
        },
      ],
      notes: [],
    },
    {
      id: "builders",
      label: "Site builders",
      intro:
        "Most website builders and content systems have a place for custom code, often called footer code, code injection or custom HTML. Paste the tag there so it appears on every page.",
      blocks: [{ file: "Custom code / footer", language: "html", code: tag(base, bot) }],
      notes: [
        "We have not tested individual builders yet. Some only allow custom code on paid plans.",
        "If the builder removes the data-bot-id attribute, the widget cannot start.",
      ],
    },
  ];
}

export const BEFORE_YOU_START = [
  "Create an assistant, add its knowledge and wait until the sources show Completed.",
  "Publish the assistant. Unpublished assistants show nothing on your site.",
  "In the assistant's Install tab, add your website address under allowed websites.",
  "Copy the public ID from the same tab. It starts with bot_. It is an identifier, not a password.",
];

export const CHECKS = [
  "Open your site. A round chat button appears in the bottom corner.",
  "Ask a question your content answers. The reply streams in and shows a source.",
  "The conversation appears in your dashboard under Conversations.",
];

export const TROUBLESHOOTING: { problem: string; fix: string }[] = [
  {
    problem: "No chat button",
    fix: "Check the assistant is published, the bot ID is correct, and this website is in the allowed list. Then open the browser console.",
  },
  {
    problem: "Console says the website is not on the allowed list",
    fix: "Add the exact domain in the Install tab. Subdomains of an allowed domain work. A different host, such as a preview deployment address, has to be added separately.",
  },
  {
    problem: "Nothing on localhost",
    fix: "The live service does not allow localhost. Test on a deployed or staging address that you have added.",
  },
  {
    problem: "Blocked by Content Security Policy",
    fix: "Allow the widget's origin in script-src and connect-src. The widget adds its own styles inside a shadow root, so style-src must permit inline styles.",
  },
  {
    problem: "The button appears twice",
    fix: "It cannot: the script only mounts once per page. If you see two chat buttons, one belongs to another tool.",
  },
];

/** The whole guide as Markdown, written as instructions a coding agent can carry out. */
export function agentMarkdown(base: string, bot: string): string {
  const fence = "```";
  const sections = frameworks(base, bot).map((f) =>
    [
      `### ${f.label}`,
      "",
      f.intro,
      "",
      ...f.blocks.flatMap((b) => [
        `File: \`${b.file}\``,
        "",
        `${fence}${b.language}`,
        b.code,
        fence,
        "",
      ]),
      ...f.notes.map((n) => `- ${n}`),
    ]
      .join("\n")
      .trim(),
  );

  return [
    "# Task: install the chat widget on this website",
    "",
    "You are a coding agent working in the user's website project.",
    "",
    "## Rules",
    "",
    "1. Find out which framework this project uses before editing (check package.json and the folder layout).",
    "2. Follow only the section for that framework. Make the smallest change; keep existing code and style.",
    "3. Add the widget exactly once, in a shared layout or HTML shell, not in individual pages.",
    `4. The widget script is ${base}/widget.js. Do not download, copy or bundle it, and do not install a package: there is none.`,
    bot === BOT_ID_PLACEHOLDER
      ? `5. Ask the user for their bot ID (it starts with bot_) and use it in place of ${BOT_ID_PLACEHOLDER}. Never invent one.`
      : `5. The bot ID is ${bot}. It is a public identifier, not a secret.`,
    "6. If the project sets a Content Security Policy, allow the widget's origin in script-src and connect-src, and tell the user about the change.",
    "7. When finished, say which file you changed and list the manual steps below that only the user can do.",
    "",
    "## Manual steps for the user (dashboard)",
    "",
    ...BEFORE_YOU_START.map((s) => `- ${s}`),
    "",
    "## Instructions by framework",
    "",
    sections.join("\n\n"),
    "",
    "## Check it works",
    "",
    ...CHECKS.map((s) => `- ${s}`),
    "",
    "## Troubleshooting",
    "",
    ...TROUBLESHOOTING.map((t) => `- ${t.problem}: ${t.fix}`),
    "",
    'Optional: add `data-open="true"` to the script tag to open the chat when the page loads.',
    "",
  ].join("\n");
}
