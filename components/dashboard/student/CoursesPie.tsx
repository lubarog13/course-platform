"use client";

import { Pie, PieChart } from "recharts";

import type { CoursePieStats } from "@/app/lib/dashboard";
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

const chartConfig = {
  value: {
    label: "Курсы",
  },
  completed: {
    label: "Курсы пройдены",
    color: "var(--chart-1)",
  },
  certificate: {
    label: "Сертификат получен",
    color: "var(--chart-2)",
  },
  inProgress: {
    label: "В процессе",
    color: "var(--chart-3)",
  },
  waiting: {
    label: "Ожидают записи",
    color: "var(--chart-4)",
  },
  expired: {
    label: "Просрочены",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

function formatRange(from: string | null, to: string | null) {
  const format = (value: string) => new Date(value).toLocaleDateString("ru-RU");
  if (from && to) return `${format(from)} — ${format(to)}`;
  if (from) return `с ${format(from)}`;
  if (to) return `по ${format(to)}`;
  return "За всё время";
}

export function CoursesPie({ stats }: { stats: CoursePieStats }) {
  const items = stats.items;
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const chartData = items
    .filter((item) => item.value > 0)
    .map((item) => ({
      status: item.key,
      value: item.value,
      fill: `var(--color-${item.key})`,
    }));

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle>Статус курсов</CardTitle>
        <CardDescription>{formatRange(stats.from, stats.to)}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        {total === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            Нет курсов за выбранный период
          </p>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square max-h-[300px]"
          >
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent nameKey="status" hideLabel />} />
              <Pie data={chartData} dataKey="value" nameKey="status" />
              <ChartLegend
                content={<ChartLegendContent nameKey="status" />}
                className="-translate-y-2 flex-wrap gap-2 *:basis-1/3 *:justify-center"
              />
            </PieChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
