"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { coursePartFormSchema, CoursePartFormValues, toCoursePartFormValues } from "./courseForm";
import { Resolver, useForm } from "react-hook-form";
import { useEffect, useState } from "react";
import { Item, ItemContent, ItemTitle, ItemActions } from "@/components/ui/item";
import { Button } from "@/components/ui/button";
import { PencilIcon, SquareArrowUpRightIcon } from "lucide-react";
import { TrashIcon } from "lucide-react";
import { useSortable } from "@dnd-kit/react/sortable";
import type { CoursePartEditData } from "@/app/lib/courseParts";
import { coursePartPublishLabel, deriveCoursePartPublishStatus } from "@/app/lib/coursePartPublish";
import { Badge } from "../ui/badge";
import { Field, FieldError, FieldLabel } from "../ui/field";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { SubmitHandler } from "react-hook-form";
import { toast } from "../ui/toast";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";

export default function CoursePartEdit({ part, index, onSaved, onDeleted, onUnpublished, partId = undefined }: { part: CoursePartEditData, index: number, onSaved: (part: CoursePartEditData) => void, onDeleted: (part: CoursePartEditData) => void, onUnpublished?: (part: CoursePartEditData) => void, partId?: number | undefined }) {
    const [isEditing, setIsEditing] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [deleteBlocked, setDeleteBlocked] = useState<string | null>(null);
    const [canUnpublish, setCanUnpublish] = useState(false);
    const { ref } = useSortable({ id: part.id ?? index, index });
    const persisted = part.id != null && part.id > 0;
    const publishLabel = coursePartPublishLabel(part);

    useEffect(() => {
        if (partId === part.id) {
            setIsEditing(true);
        }
    }, [partId]);

    useEffect(() => {
        if (!part.name?.length) {
            setIsEditing(true);
        }
    }, [part.name]);
    
    const form = useForm<CoursePartFormValues>({
        resolver: zodResolver(coursePartFormSchema) as Resolver<CoursePartFormValues>,
        mode: "onSubmit",
        reValidateMode: "onChange",
        defaultValues: toCoursePartFormValues(part),
    });

    const {
        register,
        handleSubmit,
        reset,
        setValue,
        getValues,
        control,
        watch,
        formState: { errors, isDirty },
    } = form;

    const onSubmit: SubmitHandler<CoursePartFormValues> = (data) => {
        onSaved({
          ...part,
          ...data,
          id: part.id,
          sortOrder: part.sortOrder ?? data.sortOrder,
        });
        setIsEditing(false);
        reset(data);
      };
    
      const handleCancel = () => {
        reset(toCoursePartFormValues(part));
        setIsEditing(false);
        if (!part.name?.length) {
          onDeleted(part);
          return;
        }
      };

      const openEditLesson = () => {
        window.open(`/editor?type=lesson&coursePartId=${part.id}`, "_blank");
      };

      const closeDeleteDialog = () => {
        setIsDeleteDialogOpen(false);
        setDeleteBlocked(null);
        setCanUnpublish(false);
      };

      const deletePart = async () => {
        if (!persisted) {
          closeDeleteDialog();
          onDeleted(part);
          return;
        }
        setDeleting(true);
        try {
          const response = await fetch(`/api/course-part/${part.id}`, {
            method: "DELETE",
          });
          const body = (await response.json().catch(() => null)) as {
            error?: string;
            canUnpublish?: boolean;
          } | null;
          if (response.status === 409) {
            setDeleteBlocked(body?.error ?? "Часть курса нельзя удалить");
            setCanUnpublish(Boolean(body?.canUnpublish));
            return;
          }
          if (!response.ok) {
            throw new Error(body?.error ?? "Не удалось удалить часть курса");
          }
          closeDeleteDialog();
          toast.add({
            title: "Часть курса удалена",
            description: "Часть курса и её уроки удалены",
            type: "success",
          });
          onDeleted(part);
        } catch (error) {
          toast.add({
            title: "Ошибка",
            description:
              error instanceof Error ? error.message : "Не удалось удалить часть курса",
            type: "error",
          });
        } finally {
          setDeleting(false);
        }
      };

      const unpublishPart = async () => {
        if (!persisted) return;
        setDeleting(true);
        try {
          const response = await fetch(`/api/course-part/${part.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ publishedAt: null }),
          });
          const body = (await response.json().catch(() => null)) as {
            error?: string;
            lessons?: { publishedAt?: Date | string | null }[];
          } | null;
          if (!response.ok) {
            throw new Error(body?.error ?? "Не удалось снять часть курса с публикации");
          }
          closeDeleteDialog();
          toast.add({
            title: "Часть курса снята с публикации",
            description: "Студенты больше не увидят уроки этой части. Её можно удалить позже.",
            type: "success",
          });
          onUnpublished?.({
            ...part,
            ...deriveCoursePartPublishStatus(body?.lessons ?? []),
            publishedAt: null,
          });
        } catch (error) {
          toast.add({
            title: "Ошибка",
            description:
              error instanceof Error
                ? error.message
                : "Не удалось снять часть курса с публикации",
            type: "error",
          });
        } finally {
          setDeleting(false);
        }
      };

  return (
    <>
    <AlertDialog
      open={isDeleteDialogOpen}
      onOpenChange={(open) => {
        setIsDeleteDialogOpen(open);
        if (!open) {
          setDeleteBlocked(null);
          setCanUnpublish(false);
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {deleteBlocked ? "Часть курса нельзя удалить" : "Удалить часть курса"}
          </AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogDescription>
          {deleteBlocked
            ? deleteBlocked
            : `Вы уверены, что хотите удалить часть курса ${part.name || "без названия"}? Уроки этой части тоже будут удалены.`}
        </AlertDialogDescription>
        <AlertDialogFooter>
          <Button
            variant="outline"
            disabled={deleting}
            onClick={closeDeleteDialog}
          >
            Отмена
          </Button>
          {deleteBlocked && canUnpublish ? (
            <Button
              variant="secondary"
              disabled={deleting}
              onClick={() => void unpublishPart()}
            >
              {deleting ? "Снятие…" : "Снять с публикации"}
            </Button>
          ) : deleteBlocked ? null : (
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={() => void deletePart()}
            >
              {deleting ? "Удаление…" : "Удалить"}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    {isEditing ? (
        <div className="flex flex-col gap-4 bg-background rounded-md border border-border shadow-sm p-4 mt-2">
            <Field>
                <FieldLabel>Название <span className="text-destructive text-sm">*</span></FieldLabel>
                <Input {...register("name")} />
                <FieldError errors={[errors.name]} />
            </Field>
            <Field>
                <FieldLabel>Описание</FieldLabel>
                <Textarea {...register("description")} />
                <FieldError errors={[errors.description]} />
            </Field>
            <Field data-invalid={!!errors.deadlineDays || undefined}>
                <FieldLabel htmlFor="deadlineDays">Срок выполнения курса (необязательно)</FieldLabel>
                <Input
                id="deadlineDays"
                type="number"
                min={0}
                className="h-11"
                placeholder="Значение в днях"
                {...register("deadlineDays", {
                setValueAs: (value) => {
                    if (value === "" || value == null) return null;
                    const parsed = Number(value);
                    return Number.isNaN(parsed) ? Number.NaN : parsed;
                },
                })}
                aria-invalid={!!errors.deadlineDays}
            /><FieldError errors={[errors.deadlineDays]} />
      </Field>
      <div className="flex items-center gap-2">
            <Button type="button" onClick={() => void handleSubmit(onSubmit)()}>
              Сохранить
            </Button>
            <Button type="button" variant="outline" onClick={handleCancel}>
              Отмена
            </Button>
          </div>
        </div>
    ) : (
        <Item className="rounded-md border-border shadow-sm" ref={ref}>
          <ItemContent>
            <ItemTitle className="flex-wrap">
              {index + 1}. {part.name}
              {publishLabel ? (
                <Badge variant="outline" className="text-xs text-muted-foreground">
                  {publishLabel}
                </Badge>
              ) : null}
            </ItemTitle>
          </ItemContent>
          <ItemActions>
            <Button type="button" variant="ghost" size="icon" onClick={() => setIsEditing(true)}>
              <PencilIcon className="w-4 h-4 text-muted-foreground" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setDeleteBlocked(null);
                setCanUnpublish(false);
                setIsDeleteDialogOpen(true);
              }}
            >
              <TrashIcon className="w-4 h-4 text-muted-foreground" />
            </Button>
            <Button className="text-blue-500 border-blue-500" type="button" variant="outline" onClick={() => openEditLesson()}>
              Добавить урок <SquareArrowUpRightIcon className="size-4" />
            </Button>
          </ItemActions>
        </Item>
    )}
    </>
  );
}
