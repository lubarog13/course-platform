"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReportListResponse } from "@/app/lib/messages";
import { ReportCard } from "./ReportCard";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

const PAGE_LIMIT = 9;

export default function ReportsList() {
  const [data, setData] = useState<ReportListResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
      });
      const response = await fetch(`/api/report?${params}`, { signal });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          body &&
          typeof body === "object" &&
          "error" in body &&
          typeof body.error === "string"
            ? body.error
            : "Не удалось загрузить жалобы";
        throw new Error(message);
      }
      if (!body || typeof body !== "object" || !("items" in body)) {
        throw new Error("Не удалось загрузить жалобы");
      }
      setData(body as ReportListResponse);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Не удалось загрузить жалобы");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    const controller = new AbortController();
    void loadReports(controller.signal);
    return () => controller.abort();
  }, [loadReports]);

  if (error) {
    return (
      <Empty className="border border-dashed items-start">
        <EmptyContent className="items-start">
          <EmptyTitle className="text-left text-lg font-bold">Ошибка</EmptyTitle>
          <EmptyDescription className="text-left text-sm text-muted-foreground">
            {error}
          </EmptyDescription>
        </EmptyContent>
      </Empty>
    );
  }

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-bold">Жалобы</h2>
        <p className="text-sm text-muted-foreground">Загрузка жалоб...</p>
      </div>
    );
  }

  if (!loading && (data?.items.length ?? 0) === 0) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-bold">Жалобы</h2>
        <Empty>
          <EmptyContent>
            <EmptyTitle>Жалоб нет</EmptyTitle>
            <EmptyDescription>Новых жалоб пока нет.</EmptyDescription>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  const pageCount = data?.pageCount ?? 1;

  return (
    <div className="flex flex-col gap-4 mt-2 border-t pt-4">
      <h2 className="text-lg font-bold">Жалобы</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data?.items.map((message) => (
          <ReportCard key={message.id} message={message} />
        ))}
      </div>
      {pageCount > 1 && (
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
      )}
    </div>
  );
}
