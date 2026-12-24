"use client";

import Link from "next/link";
import dayjs from "dayjs";
import { MessageCircle } from "lucide-react";
import type { MessageDto } from "@/app/lib/messages";
import MarkdownContent from "@/components/base/MarkdownContent";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getFio } from "@/lib/utils";

function reportTitle(content: string) {
  const heading = content.match(/^#\s+(.+)$/m);
  return heading?.[1]?.trim() || "Жалоба";
}

export function ReportCard({ message }: { message: MessageDto }) {
  const senderName = getFio(
    message.sender.surname,
    message.sender.name,
    message.sender.patronymic,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{reportTitle(message.content)}</CardTitle>
        <CardDescription>
          {senderName} · {dayjs(message.sentAt).format("DD.MM.YYYY HH:mm")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <MarkdownContent nodes={message.content} compact />
      </CardContent>
      <CardFooter>
        <Link
          href={`/user/messages?receiverId=${message.sender.id}`}
          className="w-full"
        >
          <Button variant="outline" className="w-full">
            <MessageCircle className="size-4" />
            Перейти в чат
          </Button>
        </Link>
      </CardFooter>
    </Card>
  );
}
