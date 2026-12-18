"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { RecentCertificateDto } from "@/app/lib/certificate";
import type { RecentUserDto } from "@/app/lib/user";
import CertsTable from "./admin/CertsTable";
import StudentsTable from "./admin/StudentsTable";

const RECENT_DAYS = 100;

export default function AdminDashboard() {
  const [students, setStudents] = useState<RecentUserDto[]>([]);
  const [certs, setCerts] = useState<RecentCertificateDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [certsLoading, setCertsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [certsError, setCertsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadUsers() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `/api/dashboard/admin/users?days=${RECENT_DAYS}`,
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
        const items =
          body &&
          typeof body === "object" &&
          "items" in body &&
          Array.isArray(body.items)
            ? (body.items as RecentUserDto[])
            : [];
        if (!cancelled) setStudents(items);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Не удалось загрузить пользователей",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    async function loadCerts() {
      setCertsLoading(true);
      setCertsError(null);
      try {
        const response = await fetch(
          `/api/dashboard/admin/certificates?days=${RECENT_DAYS}`,
        );
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const message =
            body &&
            typeof body === "object" &&
            "error" in body &&
            typeof body.error === "string"
              ? body.error
              : "Не удалось загрузить сертификаты";
          throw new Error(message);
        }
        const items =
          body &&
          typeof body === "object" &&
          "items" in body &&
          Array.isArray(body.items)
            ? (body.items as RecentCertificateDto[])
            : [];
        if (!cancelled) setCerts(items);
      } catch (err) {
        if (!cancelled) {
          setCertsError(
            err instanceof Error
              ? err.message
              : "Не удалось загрузить сертификаты",
          );
        }
      } finally {
        if (!cancelled) setCertsLoading(false);
      }
    }

    void loadUsers();
    void loadCerts();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {error ? (
          <p className="text-sm text-destructive md:col-span-2">{error}</p>
        ) : (
          <StudentsTable
            students={students}
            days={RECENT_DAYS}
            loading={loading}
          />
        )}
        <div className="mx-auto mt-0 w-full max-w-sm rounded-lg border-t-2 border-primary-400 p-4 shadow-md bg-card dark:text-white">
          <div className="flex justify-between pb-4">
            <p className="text-xl font-bold">Ссылки</p>
          </div>
          <ul className="flex flex-col pl-1">
            <li className="border-b py-2 dark:border-gray-600">
              <Link href="/courses" className="dark:text-gray-300">
                Все курсы
              </Link>
            </li>
            <li className="border-b py-2 dark:border-gray-600">
              <Link href="/user/enrollments" className="dark:text-gray-300">
                Заявки на запись
              </Link>
            </li>
            <li className="border-b py-2 dark:border-gray-600">
              <Link href="/user/messages" className="dark:text-gray-300">
                Сообщения
              </Link>
            </li>
            <li className="border-b py-2 dark:border-gray-600">
              <Link href="/user/certificates" className="dark:text-gray-300">
                Сертификаты
              </Link>
            </li>
            <li className="border-b py-2 dark:border-gray-600">
              <Link href="/editor?type=course" className="dark:text-gray-300">
                Редактор курсов
              </Link>
            </li>
            <li className="py-2 dark:border-gray-600">
              <Link href="/editor?type=lesson" className="dark:text-gray-300">
                Редактор уроков
              </Link>
            </li>
          </ul>
        </div>
      </div>
      {certsError ? (
        <p className="text-sm text-destructive">{certsError}</p>
      ) : (
        <CertsTable certs={certs} days={RECENT_DAYS} loading={certsLoading} />
      )}
      {/*4. Последние активные неодобренные заявки */}
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Последние обновленные курсы</h2>
        {/*5. Последние обновленные курсы 10 штук */}
      </div>
      <div className="flex gap-3">
        {/* 6. Последние сообщения от пользователей */}
        {/* 7. Пользователи без подтвержденной учетной записи */}
      </div>
      {/* 8. Заявки на запись */}
      {/* 9. Заявки на продление сроков */}
      {/* 10. Жалобы */}
      {/* 11. Список удаленных курсов */}
      {/* 11. Список курсов без владельца */}
    </div>
  );
}
