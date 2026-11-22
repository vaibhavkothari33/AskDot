import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading knowledge" className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64" />
      </div>
      <Skeleton className="h-10 w-56" />
      <Card className="space-y-4">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-9 w-72 rounded-lg" />
        <Skeleton className="h-12 w-full rounded-[10px]" />
      </Card>
      <Skeleton className="h-40 w-full rounded-[14px]" />
    </div>
  );
}
