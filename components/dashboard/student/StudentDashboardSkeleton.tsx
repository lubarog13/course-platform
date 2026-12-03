import type { ReactNode } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const dashboardGridClass = "grid grid-cols-1 gap-4 md:grid-cols-[1fr_2fr]";

function AnalyticsCard({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-28" />
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function StudentDashboardSkeleton() {
  return (
    <div className={dashboardGridClass} aria-busy="true" aria-live="polite">
      <span className="sr-only">Загрузка статистики</span>
      <div className="flex flex-col gap-4">
        <AnalyticsCard>
          <div className="flex flex-col items-center gap-4">
            <Skeleton className="size-[220px] max-w-full rounded-full" />
            <div className="flex flex-wrap justify-center gap-2">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-4 w-24" />
              ))}
            </div>
          </div>
        </AnalyticsCard>
        <AnalyticsCard>
          <div className="flex flex-col gap-3">
            {["w-full", "w-4/5", "w-3/5", "w-2/5"].map((width) => (
              <div key={width} className="flex flex-col gap-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className={`h-3 rounded-full ${width}`} />
              </div>
            ))}
          </div>
        </AnalyticsCard>
      </div>
      <div className="flex flex-col gap-4">
        <AnalyticsCard>
          <div className="flex flex-col gap-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-2 w-full rounded-full" />
              </div>
            ))}
          </div>
        </AnalyticsCard>
        <AnalyticsCard>
          <div className="flex h-40 items-end gap-3">
            {["h-16", "h-32", "h-24", "h-40", "h-12", "h-28"].map((height) => (
              <Skeleton key={height} className={`w-full rounded-md ${height}`} />
            ))}
          </div>
        </AnalyticsCard>
        <AnalyticsCard>
          <Skeleton className="h-9 w-full max-w-sm" />
        </AnalyticsCard>
        <AnalyticsCard>
          <div className="flex flex-col gap-4">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex flex-col gap-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            ))}
          </div>
        </AnalyticsCard>
      </div>
    </div>
  );
}

export { dashboardGridClass };
