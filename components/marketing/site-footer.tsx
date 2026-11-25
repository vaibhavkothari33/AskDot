import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { productConfig } from "@/lib/config";
import { cn } from "@/lib/utils";

export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("border-border mt-24 border-t", className)}>
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-xl leading-snug font-medium tracking-tight">
            Your website answers questions.
            <span className="text-muted-foreground block">
              Even when you&rsquo;re asleep.
            </span>
          </p>
        </div>
        <nav aria-label="Product" className="text-sm">
          <p className="text-muted-foreground mb-3">Product</p>
          <ul className="-my-1">
            <li>
              <Link href="/#preview" className="inline-block py-2 hover:underline">
                Preview
              </Link>
            </li>
            <li>
              <Link href="/#how-it-works" className="inline-block py-2 hover:underline">
                How it works
              </Link>
            </li>
            <li>
              <Link href="/docs" className="inline-block py-2 hover:underline">
                Install guide
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label="Account" className="text-sm">
          <p className="text-muted-foreground mb-3">Account</p>
          <ul className="-my-1">
            <li>
              <Link href="/login" className="inline-block py-2 hover:underline">
                Sign in
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <p className="text-muted-foreground mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 px-4 pb-8 text-xs sm:px-6">
        <span>© {productConfig.name}</span>
        <Link href="/privacy" className="inline-block py-2 hover:underline">
          Privacy
        </Link>
        <Link href="/terms" className="inline-block py-2 hover:underline">
          Terms
        </Link>
      </p>
    </footer>
  );
}
