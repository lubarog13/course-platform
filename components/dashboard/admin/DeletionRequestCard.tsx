"use client";
import { useState } from "react";
import type { DeletionRequestDto } from "@/app/lib/courses";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import Link from "next/link";
import dayjs from "dayjs";
import { UserCircle, ClipboardClock, GraduationCap, UserGroup, MessageCircle, Trash2, Undo2, ChevronDown, CircleOff, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { toast } from "@/components/ui/toast";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function DeletionRequestCard({
  request,
  onDeleted,
  onRejected,
}: {
  request: DeletionRequestDto;
  onDeleted?: () => void;
  onRejected?: () => void;
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const response = await fetch(`/api/course/${request.courseId}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        toast.add({
          title: "Ошибка",
          description: data?.error ?? "Не удалось удалить курс",
          type: "error",
        });
        return;
      }
      toast.add({
        title: "Курс удален",
        description: "Курс успешно удален",
        type: "success",
      });
      setIsDeleteDialogOpen(false);
      onDeleted?.();
    } catch {
      toast.add({
        title: "Ошибка",
        description: "Не удалось удалить курс",
        type: "error",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleReject = async () => {
    setIsRejecting(true);
    try {
      const response = await fetch(
        `/api/dashboard/admin/deletion-requests/${request.id}`,
        { method: "PATCH" },
      );
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        toast.add({
          title: "Ошибка",
          description: data?.error ?? "Не удалось отклонить заявку",
          type: "error",
        });
        return;
      }
      toast.add({
        title: "Заявка отклонена",
        description: "Преподавателю отправлено сообщение об отклонении",
        type: "success",
      });
      onRejected?.();
    } catch {
      toast.add({
        title: "Ошибка",
        description: "Не удалось отклонить заявку",
        type: "error",
      });
    } finally {
      setIsRejecting(false);
    }
  };
    return (
    <>
    <Card className={cn(request.status !== "pending" && "bg-muted")}>
        <CardHeader className="flex items-center justify-between gap-2">
            <div>
            <CardTitle><Link href={`/courses/${request.course.slug}`}>{request.course.name}</Link></CardTitle>
            <CardDescription className="flex items-center gap-2">
                {request.status === "dropped" && <CircleOff className="w-3 h-3 text-red-500" />}
                {request.status === "enrolled" && <CircleCheck className="w-3 h-3 text-green-500" />}
                {request.status === "pending" ? "Запрошено" : request.status === "enrolled" ? "Удалено" : "Отклонено"} {dayjs(
                    request.status === "pending" ? request.createdAt : request.reviewedAt).format("DD.MM.YYYY HH:mm")}
            </CardDescription>
            </div>
                {request.status === "pending" && (<>
                    <Tooltip>

                <TooltipTrigger render={
                <Button variant="outline" size="icon" aria-label="Отклонить заявку" onClick={() => {
                void handleReject();
              }} disabled={isRejecting || isDeleting}>
                <Undo2 className="w-4 h-4" />
                </Button>
            } />
            <TooltipContent>
              Отклонить заявку
            </TooltipContent>
          </Tooltip>
          </>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
            <p className="flex gap-2">
                <UserCircle className="w-4 h-4" />
                <a href={`/users/profile/${request.requestedById}`}><span className="font-medium">Преподаватель: </span>
                {request.user.name} {request.user.surname} {request.user.patronymic}
                </a>
            </p>
            <p className="flex items-center gap-2">
                <UserGroup className="w-4 h-4" />
                <span className="font-medium">Активных студентов:</span>
                {request.activeEnrollmentsCount}
            </p>
            <p className="flex items-center gap-2">
                <ClipboardClock className="w-4 h-4" />
                <span className="font-medium">Заявки на курс:</span>
                {request.usersCount}
            </p>
            <p className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4" />
                <span className="font-medium">Выдано сертификатов:</span>
                {request.certificatesCount}
            </p>
            <Collapsible>
                <CollapsibleTrigger render={
                    <Button variant="ghost" className="w-full justify-start mt-2">
                        Причина удаления: <ChevronDown className="w-4 h-4" />
                    </Button>
                } />
                <CollapsibleContent className="mt-2">{request.reason}</CollapsibleContent>
            </Collapsible>
        </CardContent>
        {request.status === "pending" && (
        <CardFooter className="gap-2">
            <Button
            className="flex-1"
                variant="destructive"
                onClick={() => setIsDeleteDialogOpen(true)}
                disabled={isDeleting}
            >
                <Trash2 className="w-4 h-4" />
                <span className="font-medium">{isDeleting ? "Удаление..." : "Удалить курс"}</span>
            </Button>
            <Tooltip>
                <TooltipTrigger render={<Link href={`/user/messages?receiverId=${request.requestedById}`}>
                <Button variant="outline" size="icon">
                    <MessageCircle className="w-4 h-4" />
                </Button>
            </Link>} />
            <TooltipContent>
                Написать преподавателю
            </TooltipContent>
            </Tooltip>
        </CardFooter>
        )}
    </Card>
    <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Подтвердите удаление курса</AlertDialogTitle>
          <AlertDialogDescription>
            Вы уверены, что хотите удалить курс {request.course.name}? Восстановление курса невозможно.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>Отмена</Button>
          <Button variant="destructive" onClick={() => void handleDelete()} disabled={isDeleting || isRejecting}>
            {isDeleting ? "Удаление..." : isRejecting ? "Отклонение..." : "Удалить"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
