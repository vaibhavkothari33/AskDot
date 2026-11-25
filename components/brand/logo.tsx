import Link from "next/link";
import { Dot } from "@/components/brand/dot";
import { productConfig } from "@/lib/config";

/** Dot and the name in lowercase. */
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="-my-2 inline-flex min-h-11 items-center gap-2 py-2 text-lg font-semibold"
    >
      <Dot blink className="size-7" />
      <span className="tracking-[-0.03em] lowercase">{productConfig.name}</span>
    </Link>
  );
}
