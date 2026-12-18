"use client";

import type { RecentUserDto } from "@/app/lib/user";
import type { Role } from "@prisma/client";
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
import { getFio } from "@/lib/utils";
import { CheckCircle, XCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

function roleLabel(role: Role) {
  switch (role) {
    case "student":
      return "Студент";
    case "teacher":
      return "Преподаватель";
    case "admin":
      return "Администратор";
  }
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("ru-RU");
}

export default function StudentsTable({
  students,
  days = 7,
  loading = false,
}: {
  students: RecentUserDto[];
  days?: number;
  loading?: boolean;
}) {
  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle>Новые пользователи</CardTitle>
        <CardDescription>
          Зарегистрированы за последние {days}{" "}
          {days === 1 ? "день" : days < 5 ? "дня" : "дней"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
        ) : students.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            За этот период регистраций нет
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ФИО</TableHead>
                <TableHead>Дата регистрации</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Телефон</TableHead>
                <TableHead>Роль</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => (
                <TableRow key={student.id}>
                  <TableCell>
                    <a href={`/user/profile/${student.id}`} className="hover:underline">{getFio(student.surname, student.name, student.patronymic)}</a>
                  </TableCell>
                  <TableCell>{formatDate(student.createdAt)}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5">
                      <a href={`mailto:${student.email}`} className="hover:underline">{student.email}</a>
                      {student.emailVerifiedAt ? (
                        <CheckCircle className="size-3 text-green-500" />
                      ) : (
                        <XCircle className="size-3 text-red-500" />
                      )}
                    </span>
                  </TableCell>
                  <TableCell>{student.phone ? (
                    <a href={`tel:${student.phone}`} className="hover:underline">{student.phone}</a>
                  ) : "—"}</TableCell>
                  <TableCell>{roleLabel(student.role)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
