"use client";
import type { DeletionRequestListResponse } from "@/app/lib/courses";
import { DeletionRequestCard } from "./DeletionRequestCard";
import {
    Pagination,
    PaginationContent,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
  } from "@/components/ui/pagination";
import { useCallback, useEffect, useState } from "react";
import { Empty, EmptyContent, EmptyDescription, EmptyTitle } from "@/components/ui/empty";

const PAGE_LIMIT = 10;

export function DeletionRequestList() {
    const [data, setData] = useState<DeletionRequestListResponse | null>(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadRequests = useCallback(async (signal?: AbortSignal) => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({
                page: String(page),
                limit: String(PAGE_LIMIT),
            });
            const response = await fetch(
                `/api/dashboard/admin/deletion-requests?${params}`,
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
                        : "Не удалось загрузить заявки на удаление";
                throw new Error(message);
            }
            if (!body || typeof body !== "object" || !("items" in body)) {
                throw new Error("Не удалось загрузить заявки на удаление");
            }
            setData(body as DeletionRequestListResponse);
        } catch (err) {
            if (err instanceof DOMException && err.name === "AbortError") return;
            setError(
                err instanceof Error
                    ? err.message
                    : "Не удалось загрузить заявки на удаление",
            );
            setData(null);
        } finally {
            setLoading(false);
        }
    }, [page]);

    useEffect(() => {
        const controller = new AbortController();
        void loadRequests(controller.signal);
        return () => controller.abort();
    }, [loadRequests]);

    if (error) {
        return <Empty className="border border-dashed items-start">
            <EmptyContent className="items-start">
                <EmptyTitle className="text-left text-lg font-bold">Ошибка</EmptyTitle>
                <EmptyDescription className="text-left text-sm text-muted-foreground">
                    {error}
                </EmptyDescription>
            </EmptyContent>
        </Empty>
    }

    if (loading && !data) {
        return (
            <div className="flex flex-col gap-4">
                <h2 className="text-lg font-bold">
                    Запросы на удаление курсов
                </h2>
                <p className="text-sm text-muted-foreground">Загрузка заявок...</p>
            </div>
        );
    }

    if (!loading && (data?.items.length ?? 0) === 0) {
        return (
            <div className="flex flex-col gap-4">
                <h2 className="text-lg font-bold">
                    Запросы на удаление курсов
                </h2>
                <Empty>
                    <EmptyContent>
                        <EmptyTitle>Заявок нет</EmptyTitle>
                        <EmptyDescription>
                            Запросов на удаление курсов пока нет.
                        </EmptyDescription>
                    </EmptyContent>
                </Empty>
            </div>
        );
    }

    const pageCount = data?.pageCount ?? 1;
    return (
        <div className="flex flex-col gap-4 mt-2 ">
            <h2 
                className="text-lg font-bold"
            >
                Запросы на удаление курсов
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data?.items.map((request) => (
                    <DeletionRequestCard
                        key={request.id}
                        request={request}
                        onDeleted={() => {
                            if ((data?.items.length ?? 0) <= 1 && page > 1) {
                                setPage((current) => current - 1);
                                return;
                            }
                            void loadRequests();
                        }}
                        onRejected={() => {
                            void loadRequests();
                        }}
                    />
                ))}
            </div>
            {pageCount > 1 && (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                href="#"
                aria-disabled={page <= 1 || loading}
                className={
                  page <= 1 || loading ? "pointer-events-none opacity-50" : undefined
                }
                onClick={(event) => {
                  event.preventDefault();
                  if (page > 1 && !loading) setPage((current) => current - 1);
                }}
              />
            </PaginationItem>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map(
              (pageNumber) => (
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
              ),
            )}
            <PaginationItem>
              <PaginationNext
                href="#"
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
      )}
        </div>
        
    );
}
