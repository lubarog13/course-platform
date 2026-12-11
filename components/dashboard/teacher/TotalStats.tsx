"use client";

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { declOfNum } from "@/lib/utils";
import { BookOpenIcon, CircleStar, UserRound, SquareText, MessagesSquare, ThumbsUp, SendToBack, Edit2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
type TotalStatsProps = {
    days: number;
    courses: number;
    lessons: number;
    comments: number;
    certificates: number;
    students: number;
    reviews: number;
    drafts: number;
}

export default function TotalStats({days, courses, lessons, comments, certificates, students, reviews, drafts}: TotalStatsProps) {
  return <Card>
    <CardHeader>
        <CardTitle>
            Ваша статистика в цифрах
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
                        {courses > 1 ? 'загружено вами на платформу' : 'загружено вами на платформу'}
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
                        {lessons > 1 ? 'опубликованы вами' : 'опубликованы вами'}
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
                        {certificates > 1 ? 'получено вашими студентами' : 'получено вашими студентами'}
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
                        {reviews > 1 ? 'оставили вами на курсы' : 'оставили вами на курс'}
                    </ItemDescription>
                </ItemContent>
            </Item>
            <Item className="rounded-none border-b-gray-200 dark:border-b-gray-700">
                <ItemMedia>
                    <UserRound className="w-4 h-4" />
                </ItemMedia>
                <ItemContent>
                <ItemTitle>
                    {students} {declOfNum(students, ['студент', 'студента', 'студентов'])}
                </ItemTitle>
                    <ItemDescription>
                        {students > 1 ? 'записались на ваши курсы' : 'записались на ваши курсы'}
                    </ItemDescription>
                </ItemContent>
            </Item>
            <Item className="rounded-none border-b-gray-200 dark:border-b-gray-700">
                <ItemMedia>
                    <Edit2Icon className="w-4 h-4" />
                </ItemMedia>
                <ItemContent>
                <ItemTitle>
                    {drafts} {declOfNum(drafts, ['черновик', 'черновика', 'черновиков'])}
                </ItemTitle>
                    <ItemDescription>
                       вы пока не опубликовали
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
                        оставили к вашим курсам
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