import { Button, Heading, Section, Text } from "react-email";
import { BaseLayout } from "./components/BaseLayout";

export type ResetPasswordEmailProps = {
  recipientName: string;
  resetUrl: string;
  expiresInHours?: number;
};

export function ResetPasswordEmail({
  recipientName,
  resetUrl,
  expiresInHours = 1,
}: ResetPasswordEmailProps) {
  return (
    <BaseLayout preview="Сброс пароля на Course Platform">
      <Heading as="h1" className="m-0 mb-4 text-2xl font-bold text-brand">
        Сброс пароля
      </Heading>

      <Text className="m-0 mb-4 text-base leading-7 text-brand">
        Здравствуйте, {recipientName}!
      </Text>

      <Text className="m-0 mb-6 text-base leading-7 text-brand">
        Мы получили запрос на сброс пароля. Ссылка действует{" "}
        {expiresInHours === 1 ? "1 час" : `${expiresInHours} часа`}. Если вы не
        запрашивали сброс, просто проигнорируйте это письмо.
      </Text>

      <Section className="mb-2">
        <Button
          href={resetUrl}
          className="bg-brand text-brand-foreground box-border inline-block rounded px-5 py-3 text-center text-sm font-semibold no-underline"
        >
          Задать новый пароль
        </Button>
      </Section>

      <Text className="mt-6 mb-0 text-sm leading-5 text-brand-muted">
        Если кнопка не работает, скопируйте ссылку в браузер:
        <br />
        {resetUrl}
      </Text>
    </BaseLayout>
  );
}

ResetPasswordEmail.PreviewProps = {
  recipientName: "Анна",
  resetUrl: "https://example.com/reset-password?token=preview-token",
  expiresInHours: 1,
} satisfies ResetPasswordEmailProps;

export default ResetPasswordEmail;
