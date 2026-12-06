import type { ReactNode } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const dashboardGridClass = "grid grid-cols-1 gap-4 md:grid-cols-[1fr_2fr]";

function AnalyticsCard({ children }: { children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-56" />
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function HorizontalBars({ widths }: { widths: string[] }) {
  return (
    <div className="flex flex-col gap-4">
      {widths.map((width) => (
        <div key={width} className="flex flex-col gap-2">
          <Skeleton className={`h-6 rounded-md ${width}`} />
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </div>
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
          <HorizontalBars widths={["w-full", "w-4/5", "w-3/5", "w-2/5"]} />
        </AnalyticsCard>
        <AnalyticsCard>
          <div className="flex flex-col gap-4">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="size-4 shrink-0" />
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-40" />
                </div>
              </div>
            ))}
          </div>
        </AnalyticsCard>
      </div>
      <div className="flex flex-col gap-4">
        <AnalyticsCard>
          <HorizontalBars widths={["w-2/5", "w-full", "w-3/5"]} />
        </AnalyticsCard>
        <AnalyticsCard>
          <div className="mb-3 hidden grid-cols-[minmax(0,1fr)_7rem_6.5rem] gap-3 sm:grid">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="mx-auto h-3 w-12" />
            <Skeleton className="mx-auto h-3 w-14" />
          </div>
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_6.5rem]"
              >
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-48 max-w-full" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-4 w-12 sm:mx-auto" />
                <Skeleton className="hidden h-4 w-16 sm:mx-auto sm:block" />
              </div>
            ))}
          </div>
        </AnalyticsCard>
        <div className="w-full p-4">
          <Skeleton className="h-9 w-full max-w-xs" />
        </div>
        <AnalyticsCard>
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-4 gap-3">
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3 w-10" />
              <Skeleton className="h-3 w-14" />
              <Skeleton className="h-3 w-16" />
            </div>
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="grid grid-cols-4 gap-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        </AnalyticsCard>
      </div>
    </div>
  );
}

export { dashboardGridClass };
