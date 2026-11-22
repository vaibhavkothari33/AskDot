import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      className="mx-auto max-w-2xl space-y-6"
      aria-busy="true"
      aria-label="Loading assistant"
    >
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64" />
      </div>
      <Card className="space-y-3">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-11 w-32 rounded-[10px]" />
      </Card>
      <Card className="space-y-4">
        <Skeleton className="h-12 w-full rounded-[10px]" />
        <Skeleton className="h-28 w-full rounded-[10px]" />
        <Skeleton className="h-28 w-full rounded-[10px]" />
      </Card>
    </div>
  );
}
