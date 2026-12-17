"use client";

import type { RecentCertificateDto } from "@/app/lib/certificate";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { DownloadIcon } from "lucide-react";
import Link from "next/link";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("ru-RU");
}

export default function CertsTable({
  certs,
  days = 7,
  loading = false,
}: {
  certs: RecentCertificateDto[];
  days?: number;
  loading?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Новые сертификаты</CardTitle>
        <CardDescription>
          Выданы за последние {days}{" "}
          {days === 1 ? "день" : days < 5 ? "дня" : "дней"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
        ) : certs.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            За этот период сертификатов нет
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ФИО</TableHead>
                <TableHead>Курс</TableHead>
                <TableHead>Дата выдачи</TableHead>
                <TableHead>Ссылка</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {certs.map((cert) => (
                <TableRow key={cert.id}>
                  <TableCell>
                    <Link
                      href={`/user/profile/${cert.userId}`}
                      className="hover:underline"
                    >
                      {cert.fio}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/course/${cert.courseSlug}`}
                      className="hover:underline"
                    >
                      {cert.courseName}
                    </Link>
                  </TableCell>
                  <TableCell>{formatDate(cert.issuedAt)}</TableCell>
                  <TableCell>
                    {cert.fileUrl ? (
                      <a href={cert.fileUrl} target="_blank" rel="noopener noreferrer">
                        <Button variant="default" size="icon-lg">
                          <DownloadIcon className="size-4" />
                        </Button>
                      </a>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
