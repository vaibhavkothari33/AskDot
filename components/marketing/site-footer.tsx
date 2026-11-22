import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { productConfig } from "@/lib/config";
import { cn } from "@/lib/utils";

export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("border-border mt-24 border-t", className)}>
      <div className="mx-auto grid w-full max-w-5xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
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
          <ul className="space-y-2">
            <li>
              <a href="#preview" className="hover:underline">
                Preview
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="hover:underline">
                How it works
              </a>
            </li>
            <li>
              <a href="#install" className="hover:underline">
                Install
              </a>
            </li>
          </ul>
        </nav>
        <nav aria-label="Account" className="text-sm">
          <p className="text-muted-foreground mb-3">Account</p>
          <ul className="space-y-2">
            <li>
              <Link href="/login" className="hover:underline">
                Sign in
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <p className="text-muted-foreground mx-auto w-full max-w-5xl px-4 pb-8 text-xs sm:px-6">
        © {productConfig.name}
      </p>
    </footer>
  );
}
