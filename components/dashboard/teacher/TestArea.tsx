"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import type { TeacherTestDifficultyStats } from "@/app/lib/dashboard";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";

const chartConfig = {
  maxScore: {
    label: "Максимум",
    color: "var(--chart-1)",
  },
  averageScore: {
    label: "Средний",
    color: "var(--chart-5)",
  },
  medianScore: {
    label: "Медиана",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

export function TestArea({
  stats,
  loading = false,
}: {
  stats: TeacherTestDifficultyStats | null;
  loading?: boolean;
}) {
  const chartData =
    stats?.items.map((item) => ({
      lesson: item.name,
      shortLabel: `Т${item.sortOrder}`,
      maxScore: item.maxScore,
      averageScore: item.averageScore,
      medianScore: item.medianScore,
      studentCount: item.studentCount,
      partName: item.partName,
    })) ?? [];

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Сложность тестов</CardTitle>
        <CardDescription>
          {stats
            ? `${stats.courseName}: максимум, средний и медианный балл`
            : "Максимум, средний и медианный балл по тестам курса"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex h-[260px] flex-col justify-end gap-3">
            <Skeleton className="h-40 w-full" />
            <div className="flex justify-center gap-4">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-20" />
            </div>
          </div>
        ) : !stats || chartData.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            В курсе пока нет тестов с данными
          </p>
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto h-[280px] w-full">
            <AreaChart
              accessibilityLayer
              data={chartData}
              margin={{ left: 8, right: 12, top: 8 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={36}
                allowDecimals={false}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    indicator="line"
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload as
                        | { lesson?: string; partName?: string }
                        | undefined;
                      if (!row?.lesson) return "";
                      return row.partName
                        ? `${row.lesson} · ${row.partName}`
                        : row.lesson;
                    }}
                  />
                }
              />
              <Area
                dataKey="maxScore"
                type="natural"
                fill="var(--color-maxScore)"
                fillOpacity={0.15}
                stroke="var(--color-maxScore)"
                strokeWidth={2}
              />
              <Area
                dataKey="averageScore"
                type="natural"
                fill="var(--color-averageScore)"
                fillOpacity={0.25}
                stroke="var(--color-averageScore)"
                strokeWidth={2}
              />
              <Area
                dataKey="medianScore"
                type="natural"
                fill="var(--color-medianScore)"
                fillOpacity={0.2}
                stroke="var(--color-medianScore)"
                strokeWidth={2}
              />
              <ChartLegend content={<ChartLegendContent />} />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
