import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { productConfig } from "@/lib/config";
import { SEO, siteUrl } from "@/lib/seo";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // every relative URL below (canonical, social image) is resolved against this
  metadataBase: new URL(siteUrl()),
  applicationName: productConfig.name,
  title: {
    default: SEO.title,
    template: `%s · ${productConfig.name}`,
  },
  description: SEO.description,
  openGraph: {
    type: "website",
    siteName: productConfig.name,
    title: SEO.title,
    description: SEO.description,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: SEO.title,
    description: SEO.description,
  },
  formatDetection: { telephone: false, email: false, address: false },
};

/** Phones: real device width, and a browser bar that matches the page in both themes. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f4f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0f0e" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Apply the saved theme before first paint to avoid a flash. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `document.documentElement.classList.add("js");try{if(localStorage.getItem("theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
