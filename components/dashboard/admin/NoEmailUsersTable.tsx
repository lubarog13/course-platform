"use client";

import { useCallback, useEffect, useState } from "react";
import type { Role } from "@prisma/client";
import type {
  RecentUserDto,
  UnverifiedUserListResponse,
} from "@/app/lib/user";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { XCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

const PAGE_LIMIT = 10;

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

export default function NoEmailUsersTable() {
  const [data, setData] = useState<UnverifiedUserListResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingUser, setPendingUser] = useState<RecentUserDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
      });
      const response = await fetch(
        `/api/dashboard/admin/unverified-users?${params}`,
        { signal },
      );
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          body &&
          typeof body === "object" &&
          "error" in body &&
          typeof body.error === "string"
            ? body.error
            : "Не удалось загрузить пользователей";
        throw new Error(message);
      }
      if (!body || typeof body !== "object" || !("items" in body)) {
        throw new Error("Не удалось загрузить пользователей");
      }
      setData(body as UnverifiedUserListResponse);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить пользователей",
      );
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    const controller = new AbortController();
    void loadUsers(controller.signal);
    return () => controller.abort();
  }, [loadUsers]);

  async function deleteUser() {
    if (!pendingUser) return;
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/dashboard/admin/unverified-users/${pendingUser.id}`,
        { method: "DELETE" },
      );
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        toast.add({
          title: "Ошибка",
          description: body?.error ?? "Не удалось удалить пользователя",
          type: "error",
        });
        return;
      }
      toast.add({
        title: "Пользователь удалён",
        description: "Пользователю отправлено уведомление об удалении",
        type: "success",
      });
      setPendingUser(null);
      if ((data?.items.length ?? 0) <= 1 && page > 1) {
        setPage((current) => current - 1);
        return;
      }
      await loadUsers();
    } catch {
      toast.add({
        title: "Ошибка",
        description: "Не удалось удалить пользователя",
        type: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  const pageCount = data?.pageCount ?? 1;
  const from = data ? (data.page - 1) * data.limit + 1 : 0;
  const to = data ? Math.min(data.page * data.limit, data.total) : 0;

  return (
    <>
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Неподтверждённые учётные записи</CardTitle>
          <CardDescription>
            Пользователи без подтверждённой учётной записи
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <p className="py-6 text-center text-sm text-destructive">{error}</p>
          ) : loading && !data ? (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-8 w-full" />
              ))}
            </div>
          ) : (data?.items.length ?? 0) === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Нет пользователей без подтверждённой учётной записи
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ФИО</TableHead>
                  <TableHead>Дата регистрации</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Роль</TableHead>
                  <TableHead>Действие</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.items.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <a
                        href={`/user/profile/${user.id}`}
                        className="hover:underline"
                      >
                        {getFio(user.surname, user.name, user.patronymic)}
                      </a>
                    </TableCell>
                    <TableCell>{formatDate(user.createdAt)}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5">
                        <a
                          href={`mailto:${user.email}`}
                          className="hover:underline"
                        >
                          {user.email}
                        </a>
                        <XCircle className="size-3 text-red-500" />
                      </span>
                    </TableCell>
                    <TableCell>{roleLabel(user.role)}</TableCell>
                    <TableCell>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={deleting}
                        onClick={() => setPendingUser(user)}
                      >
                        Удалить
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {data && data.total > 0 ? (
          <CardFooter className="flex-col gap-3">
            <p className="text-muted-foreground text-sm">
              {from}–{to} из {data.total}
            </p>
            {pageCount > 1 ? (
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      text="Назад"
                      aria-disabled={page <= 1 || loading}
                      className={
                        page <= 1 || loading
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                      onClick={(event) => {
                        event.preventDefault();
                        if (page > 1 && !loading) {
                          setPage((current) => current - 1);
                        }
                      }}
                    />
                  </PaginationItem>
                  {Array.from(
                    { length: pageCount },
                    (_, index) => index + 1,
                  ).map((pageNumber) => (
                    <PaginationItem key={pageNumber}>
                      <PaginationLink
                        href="#"
                        isActive={pageNumber === page}
                        onClick={(event) => {
                          event.preventDefault();
                          if (!loading) setPage(pageNumber);
                        }}
                      >
                        {pageNumber}
                      </PaginationLink>
                    </PaginationItem>
                  ))}
                  <PaginationItem>
                    <PaginationNext
                      href="#"
                      text="Вперёд"
                      aria-disabled={page >= pageCount || loading}
                      className={
                        page >= pageCount || loading
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                      onClick={(event) => {
                        event.preventDefault();
                        if (page < pageCount && !loading) {
                          setPage((current) => current + 1);
                        }
                      }}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            ) : null}
          </CardFooter>
        ) : null}
      </Card>
      <AlertDialog
        open={pendingUser != null}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingUser(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить пользователя?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingUser
                ? `Учётная запись ${getFio(pendingUser.surname, pendingUser.name, pendingUser.patronymic)} (${pendingUser.email}) будет удалена. Это действие нельзя отменить.`
                : "Учётная запись будет удалена."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              disabled={deleting}
              onClick={() => setPendingUser(null)}
            >
              Отмена
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={() => void deleteUser()}
            >
              {deleting ? "Удаление..." : "Удалить"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
