import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading install settings" className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64" />
      </div>
      <Skeleton className="h-10 w-96" />
      <div className="max-w-3xl space-y-6">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-12 w-full rounded-[10px]" />
          </Card>
        ))}
      </div>
    </div>
  );
}
