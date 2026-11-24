import { Badge } from "@/components/ui/badge";

/** Static mock of the real product: a customer site with the widget open, and the source panel. */
export function WidgetPreview() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
      {/* Customer's website with the widget open */}
      <figure
        className="border-border bg-surface overflow-hidden rounded-[18px] border"
        aria-label="Example of the chat widget on a business website"
      >
        <div className="border-border bg-surface-muted flex items-center gap-2 border-b px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden>
            <i className="bg-border size-2.5 rounded-full" />
            <i className="bg-border size-2.5 rounded-full" />
            <i className="bg-border size-2.5 rounded-full" />
          </span>
          <span className="text-muted-foreground bg-surface border-border mx-auto rounded-full border px-4 py-0.5 text-xs">
            larkspur-bakery.example
          </span>
        </div>
        <div className="relative min-h-[26rem] p-6 sm:p-8">
          <div aria-hidden className="space-y-3">
            <div className="bg-surface-muted h-3 w-24 rounded-full" />
            <div className="bg-foreground/90 h-6 w-36 rounded-md" />
            <div className="bg-foreground/90 h-6 w-28 rounded-md" />
            <div className="bg-surface-muted h-3 w-32 rounded-full" />
            <div className="bg-surface-muted h-3 w-24 rounded-full" />
          </div>

          <div className="border-border bg-surface absolute right-4 bottom-4 left-4 rounded-2xl border sm:left-auto sm:w-80">
            <div className="border-border flex items-center gap-3 border-b px-4 py-3">
              <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full text-xs font-semibold">
                L
              </span>
              <div className="leading-tight">
                <p className="text-sm font-medium">Larkspur Bakery</p>
                <p className="text-muted-foreground text-xs">Usually replies instantly</p>
              </div>
            </div>
            <div className="space-y-3 px-4 py-4 text-sm">
              <p className="bg-surface-muted ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md px-3 py-2">
                Can I order a gluten-free birthday cake?
              </p>
              <div className="max-w-[92%]">
                <p className="reveal-line border-border w-fit rounded-2xl rounded-bl-md border px-3 py-2">
                  Yes. Gluten-free cakes need three days&rsquo; notice. You can order
                  online or call the shop.
                </p>
                <p className="text-muted-foreground mt-2 text-xs">
                  Source:{" "}
                  <span className="text-primary underline underline-offset-2">
                    Cakes and orders
                  </span>
                </p>
              </div>
            </div>
            <div className="border-border text-muted-foreground border-t px-4 py-3 text-sm">
              Ask a question…
            </div>
          </div>
        </div>
      </figure>

      {/* Dashboard: sources with honest status */}
      <figure
        className="border-border bg-surface flex flex-col rounded-[18px] border p-5 sm:p-6"
        aria-label="Example of the knowledge sources list in the dashboard"
      >
        <figcaption className="mb-4">
          <p className="text-base font-semibold">Knowledge</p>
          <p className="text-muted-foreground text-sm">
            What your assistant can answer from.
          </p>
        </figcaption>
        <ul className="divide-border divide-y text-sm">
          {[
            {
              name: "larkspur-bakery.example",
              meta: "24 pages",
              status: "Completed",
              tone: "success",
            },
            {
              name: "wedding-menu.pdf",
              meta: "Reading document",
              status: "Processing",
              tone: "primary",
            },
            {
              name: "Delivery and opening hours",
              meta: "Written FAQ",
              status: "Completed",
              tone: "success",
            },
            {
              name: "old-prices.pdf",
              meta: "Could not read file",
              status: "Failed",
              tone: "danger",
            },
          ].map((s) => (
            <li key={s.name} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{s.name}</p>
                <p className="text-muted-foreground text-xs">{s.meta}</p>
              </div>
              <Badge tone={s.tone as "success" | "primary" | "danger"}>{s.status}</Badge>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground border-border mt-auto border-t pt-4 text-xs">
          Retry or remove a failed source at any time.
        </p>
      </figure>
    </div>
  );
}
