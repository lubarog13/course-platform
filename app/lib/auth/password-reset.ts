import { SignJWT, jwtVerify } from "jose";
import { createElement } from "react";
import { prisma } from "@/app/lib/prisma";
import { getAppBaseUrl, sendTransactionalEmail } from "@/app/lib/email";
import { hashPassword } from "@/app/lib/auth/password";
import { ResetPasswordEmail } from "@/emails/reset-password";

const TOKEN_PURPOSE = "password-reset";
const EXPIRES_IN_HOURS = 1;

function getSecretKey() {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET не задан");
  }
  return new TextEncoder().encode(secret);
}

/** Короткий «отпечаток» текущего хеша — токен станет недействителен после смены пароля. */
function passwordFingerprint(passwordHash: string): string {
  return passwordHash.slice(-24);
}

export async function createPasswordResetToken(params: {
  userId: number;
  email: string;
  passwordHash: string;
}): Promise<string> {
  return new SignJWT({
    purpose: TOKEN_PURPOSE,
    email: params.email,
    fp: passwordFingerprint(params.passwordHash),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(params.userId))
    .setIssuedAt()
    .setExpirationTime(`${EXPIRES_IN_HOURS}h`)
    .sign(getSecretKey());
}

export async function verifyPasswordResetToken(
  token: string,
): Promise<{ userId: number; email: string; fp: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (payload.purpose !== TOKEN_PURPOSE) return null;
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.fp !== "string"
    ) {
      return null;
    }
    const userId = Number(payload.sub);
    if (!Number.isFinite(userId)) return null;
    return { userId, email: payload.email, fp: payload.fp };
  } catch {
    return null;
  }
}

export async function sendPasswordResetEmail(user: {
  id: number;
  email: string;
  name: string;
  passwordHash: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const token = await createPasswordResetToken({
    userId: user.id,
    email: user.email,
    passwordHash: user.passwordHash,
  });
  const resetUrl = `${getAppBaseUrl()}/reset-password?token=${encodeURIComponent(token)}`;

  return sendTransactionalEmail({
    to: user.email,
    subject: "Сброс пароля",
    react: createElement(ResetPasswordEmail, {
      recipientName: user.name,
      resetUrl,
      expiresInHours: EXPIRES_IN_HOURS,
    }),
  });
}

/**
 * Всегда «успех» снаружи: не раскрываем, есть ли аккаунт с таким email.
 * Ошибку отправки логируем; пользователю показываем нейтральный текст.
 */
export async function requestPasswordReset(
  email: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
  });

  if (!user) {
    return { ok: true };
  }

  const result = await sendPasswordResetEmail({
    id: user.id,
    email: user.email,
    name: user.name,
    passwordHash: user.passwordHash,
  });

  if (!result.ok) {
    console.error("Не удалось отправить письмо сброса пароля:", result.error);
    return {
      ok: false,
      error: "Не удалось отправить письмо. Попробуйте позже.",
    };
  }

  return { ok: true };
}

export async function resetPasswordWithToken(params: {
  token: string;
  password: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = await verifyPasswordResetToken(params.token);
  if (!parsed) {
    return { ok: false, error: "Ссылка недействительна или устарела" };
  }

  const user = await prisma.user.findFirst({
    where: { id: parsed.userId, deletedAt: null },
  });
  if (!user || user.email !== parsed.email) {
    return { ok: false, error: "Ссылка недействительна или устарела" };
  }
  if (passwordFingerprint(user.passwordHash) !== parsed.fp) {
    return {
      ok: false,
      error: "Ссылка уже использована. Запросите сброс пароля снова.",
    };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: hashPassword(params.password),
      // Доказали владение почтой — подтверждаем, если ещё не было
      emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
      updatedAt: new Date(),
    },
  });

  return { ok: true };
}
