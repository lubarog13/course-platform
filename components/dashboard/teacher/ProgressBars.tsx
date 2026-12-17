"use client";

import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";

import type { TeacherStudentStatusStats } from "@/app/lib/dashboard";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { declOfNum } from "@/lib/utils";

const STATUS_LABELS = {
  waiting: "Заявка",
  inProgress: "Проходит",
  completed: "Завершил",
  expired: "Истек срок",
} as const;

const STATUS_COLORS = {
  waiting: "var(--chart-1)",
  inProgress: "var(--chart-2)",
  completed: "var(--chart-3)",
  expired: "var(--chart-4)",
} as const;

const chartConfig = {
  students: {
    label: "Студенты",
    color: "var(--chart-2)",
  },
  label: {
    color: "var(--background)",
  },
} satisfies ChartConfig;

export function ProgressBars({
  stats,
  isAdmin = false,
}: {
  stats: TeacherStudentStatusStats | null;
  isAdmin: boolean;
}) {
  const chartData =
    stats?.items.map((item) => ({
      status: STATUS_LABELS[item.key],
      students: item.value,
      fill: STATUS_COLORS[item.key],
    })) ?? [];
  const total = chartData.reduce((sum, item) => sum + item.students, 0);
    
  return (
    <Card>
      <CardHeader>
        <CardTitle>{isAdmin ? "Студенты всех курсов" : "Студенты ваших курсов"}</CardTitle>
        <CardDescription>
          {stats
            ? `${total} ${declOfNum(total, ["запись", "записи", "записей"])} ${isAdmin ? "на всех курсах" : "на ваших курсах"}`
            : "Загрузка…"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!stats ? (
          <div className="flex h-[220px] flex-col justify-center gap-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
            <BarChart
              accessibilityLayer
              data={chartData}
              layout="vertical"
              margin={{ right: 32, left: 8 }}
            >
              <CartesianGrid horizontal={false} />
              <YAxis
                dataKey="status"
                type="category"
                tickLine={false}
                tickMargin={8}
                axisLine={false}
                width={108}
              />
              <XAxis dataKey="students" type="number" hide domain={[0, "dataMax"]} />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent indicator="line" />}
              />
              <Bar
                dataKey="students"
                radius={4}
                maxBarSize={28}
                background={{ fill: "var(--muted)", radius: 4 }}
                fill="colorKey"
              >
                <LabelList
                  dataKey="students"
                  position="right"
                  offset={8}
                  className="fill-foreground"
                  fontSize={12}
                />
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
