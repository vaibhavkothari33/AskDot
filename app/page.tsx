import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { productConfig } from "@/lib/config";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-10 px-4 py-16 sm:px-6 sm:py-24">
      <div className="flex flex-col items-start gap-5">
        <Badge>Coming soon</Badge>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          {productConfig.tagline}
        </h1>
        <p className="text-muted-foreground max-w-xl text-base sm:text-lg">
          No AI expertise required. Add your website, upload your documents, and paste one
          snippet.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button disabled>Get started</Button>
          <Button variant="outline" disabled>
            Learn more
          </Button>
        </div>
      </div>
      <Card>
        <CardTitle>Foundations in place</CardTitle>
        <CardDescription>
          Design tokens, UI primitives and server boundaries are ready for Phase 1.
        </CardDescription>
      </Card>
    </main>
  );
}
