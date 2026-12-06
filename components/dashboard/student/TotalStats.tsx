"use client";

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { declOfNum } from "@/lib/utils";
import { BookOpenIcon, CircleStar, MessageCircleIcon, SquareText, MessagesSquare, ThumbsUp, SendToBack } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
type TotalStatsProps = {
    days: number;
    courses: number;
    lessons: number;
    comments: number;
    certificates: number;
    messages: number;
    reviews: number;
    enrollmentRequests: number;
}

export default function TotalStats({days, courses, lessons, comments, certificates, messages, reviews, enrollmentRequests}: TotalStatsProps) {
  return <Card>
    <CardHeader>
        <CardTitle>
            Ваше обучение в цифрах
        </CardTitle>
        <CardDescription>
           Вы с нами уже {days} {declOfNum(days, ['день', 'дня', 'дней'])} 🥳 <br />
           За это время вы:
        </CardDescription>
    </CardHeader>
    <CardContent>
        <ItemGroup className="gap-0">
            <Item className="rounded-none border-b-gray-200 dark:border-b-gray-700">
                <ItemMedia>
                    <SquareText className="w-4 h-4" />
                </ItemMedia>
                <ItemContent>
                <ItemTitle>
                    {courses} {declOfNum(courses, ['курс', 'курса', 'курсов'])}
                </ItemTitle>
                    <ItemDescription>
                        {courses > 1 ? 'пройдено вами на платформе' : 'пройден вами на платформе'}
                    </ItemDescription>
                </ItemContent>
            </Item>
            <Item className="rounded-none border-b-gray-200 dark:border-b-gray-700">
                <ItemMedia>
                    <BookOpenIcon className="w-4 h-4" />
                </ItemMedia>
                <ItemContent>
                <ItemTitle>
                    {lessons} {declOfNum(lessons, ['урок', 'урока', 'уроков'])}
                </ItemTitle>
                    <ItemDescription>
                        {lessons > 1 ? 'просмотрено вами' : 'просмотрено вами'}
                    </ItemDescription>
                </ItemContent>
            </Item>
            {certificates > 0 && (
                <Item className="rounded-none border-b-gray-200 dark:border-b-gray-700">
                    <ItemMedia>
                        <CircleStar className="w-4 h-4" />
                    </ItemMedia>
                    <ItemContent>
                    <ItemTitle>
                        {certificates} {declOfNum(certificates, ['сертификат', 'сертификата', 'сертификатов'])}
                    </ItemTitle>
                    <ItemDescription>
                        {certificates > 1 ? 'получено вами' : 'получен вами'}
                    </ItemDescription>
                    </ItemContent>
                </Item>
            )}
            <Item className="rounded-none border-b-gray-200 dark:border-b-gray-700">
                <ItemMedia>
                    <ThumbsUp className="w-4 h-4" />
                </ItemMedia>
                <ItemContent>
                <ItemTitle>
                    {reviews} {declOfNum(reviews, ['отзыв', 'отзыва', 'отзывов'])}
                </ItemTitle>
                    <ItemDescription>
                        {reviews > 1 ? 'вы оставили на курсы' : 'вы оставили на курс'}
                    </ItemDescription>
                </ItemContent>
            </Item>
            <Item className="rounded-none border-b-gray-200 dark:border-b-gray-700">
                <ItemMedia>
                    <MessageCircleIcon className="w-4 h-4" />
                </ItemMedia>
                <ItemContent>
                <ItemTitle>
                    {messages} {declOfNum(messages, ['сообщение', 'сообщения', 'сообщений'])}
                </ItemTitle>
                    <ItemDescription>
                        {messages > 1 ? 'вы отправили другим пользователям' : 'вы отправили другому пользователю'}
                    </ItemDescription>
                </ItemContent>
            </Item>
            <Item className="rounded-none border-b-gray-200 dark:border-b-gray-700">
                <ItemMedia>
                    <SendToBack className="w-4 h-4" />
                </ItemMedia>
                <ItemContent>
                <ItemTitle>
                    {enrollmentRequests} {declOfNum(enrollmentRequests, ['запрос', 'запроса', 'запросов'])}
                </ItemTitle>
                    <ItemDescription>
                        {enrollmentRequests > 1 ? 'запросов вы отправили для зачисления' : 'запрос вы отправили для зачисления'}
                    </ItemDescription>
                </ItemContent>
            </Item>
            <Item>
                <ItemMedia>
                    <MessagesSquare className="w-4 h-4" />
                </ItemMedia>
                <ItemContent>
                <ItemTitle>
                    {comments} {declOfNum(comments, ['комментарий', 'комментария', 'комментариев'])}
                </ItemTitle>
                    <ItemDescription>
                        вы оставили
                    </ItemDescription>
                </ItemContent>
            </Item>
        </ItemGroup>
    </CardContent>
    <CardFooter>
        <Link href="/courses/user">
            <Button>
                Продолжить учиться 🚀
            </Button>
        </Link>
    </CardFooter>
  </Card>
}