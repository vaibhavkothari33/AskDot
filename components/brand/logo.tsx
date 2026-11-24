import Link from "next/link";
import { productConfig } from "@/lib/config";

/** Provisional mark: swap the SVG and name once branding is final. */
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="-my-2 inline-flex min-h-11 items-center gap-2 py-2 text-base font-semibold"
    >
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
        <rect width="24" height="24" rx="7" className="fill-foreground" />
        <path
          d="M7 9.5A2.5 2.5 0 0 1 9.5 7h5A2.5 2.5 0 0 1 17 9.5v3a2.5 2.5 0 0 1-2.5 2.5H12l-3 2.5V15a2.5 2.5 0 0 1-2-2.45z"
          className="fill-background"
        />
      </svg>
      {productConfig.name}
    </Link>
  );
}
