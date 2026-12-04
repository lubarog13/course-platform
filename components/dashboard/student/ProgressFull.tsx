"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  XAxis,
  YAxis,
  type LabelProps,
} from "recharts";

import type { CoursePointsStats } from "@/app/lib/dashboard";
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

const chartConfig = {
  pointsShare: {
    label: "Баллы",
    color: "var(--chart-2)",
  },
  label: {
    color: "var(--background)",
  },
} satisfies ChartConfig;

type ChartRow = {
  name: string;
  pointsShare: number;
  earnedPoints: number;
  maxPoints: number;
  pointsLabel: string;
};

function getPlotBox(props: LabelProps) {
  const { x = 0, parentViewBox } = props;
  const plot =
    parentViewBox && typeof parentViewBox === "object" && "width" in parentViewBox
      ? parentViewBox
      : null;
  return {
    left: Number(plot && "x" in plot ? plot.x : x),
    width: Math.max(0, Number(plot?.width ?? 0)),
  };
}

function PointsValueLabel(props: LabelProps) {
  const { x = 0, y = 0, width = 0, height = 0, value } = props;
  const barX = Number(x);
  const barY = Number(y);
  const barW = Number(width);
  const barH = Number(height);
  const { left } = getPlotBox(props);
  const inside = barW >= 56;
  const label = value != null && value !== "" ? String(value) : "0/0";

  return (
    <text
      x={inside ? barX + 8 : left + 8}
      y={barY + barH / 2}
      dominantBaseline="central"
      textAnchor="start"
      className={inside ? "fill-(--color-label)" : "fill-muted-foreground"}
      fontSize={12}
    >
      {label}
    </text>
  );
}

function CourseNameLabel(props: LabelProps) {
  const { y = 0, height = 0, value } = props;
  const barY = Number(y);
  const barH = Number(height);
  const { left, width } = getPlotBox(props);

  if (!value || width <= 0) return null;

  return (
    <foreignObject x={left} y={barY + barH + 4} width={width} height={28}>
      <div
        title={String(value)}
        className="mt-1 w-full truncate pl-2 text-left text-xs text-foreground"
      >
        {String(value)}
      </div>
    </foreignObject>
  );
}

export function ProgressFull({ stats }: { stats: CoursePointsStats }) {
  const chartData: ChartRow[] = stats.items.map((item) => {
    const maxPoints = Math.max(0.1, item.maxPoints);
    const earnedPoints = Math.max(0.1, item.earnedPoints);
    const pointsShare =
      maxPoints > 0 ? Math.min(100, (earnedPoints / maxPoints) * 100) : 0;

    return {
      name: item.name,
      pointsShare,
      earnedPoints,
      maxPoints,
      pointsLabel: `${earnedPoints}/${maxPoints}`,
    };
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Все курсы</CardTitle>
        <CardDescription>Полученные и максимальные баллы</CardDescription>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Нет записанных курсов
          </p>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto"
            style={{ height: Math.max(200, chartData.length * 64) }}
          >
            <BarChart
              accessibilityLayer
              data={chartData}
              layout="vertical"
              margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
            >
              <CartesianGrid horizontal={false} />
              <YAxis
                dataKey="name"
                type="category"
                tickLine={false}
                tickMargin={10}
                axisLine={false}
                hide
              />
              <XAxis
                dataKey="pointsShare"
                type="number"
                domain={[0, 100]}
                hide
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    indicator="line"
                    labelKey="name"
                    formatter={(_value, _name, item) => {
                      const row = item?.payload as ChartRow | undefined;
                      return row?.pointsLabel ?? "0/0";
                    }}
                  />
                }
              />
              <Bar
                dataKey="pointsShare"
                fill="var(--color-pointsShare)"
                radius={4}
                maxBarSize={28}
                background={{ fill: "var(--muted)", radius: 4 }}
              >
                <LabelList dataKey="pointsLabel" content={PointsValueLabel} />
                <LabelList dataKey="name" content={CourseNameLabel} />
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
