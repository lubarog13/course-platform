import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  return new PrismaClient();
}

/**
 * После `prisma generate` Next HMR может оставить старый PrismaClient
 * в globalThis — без новых моделей вроде courseDeletionRequest.
 */
function getPrismaClient() {
  const cached = globalForPrisma.prisma;
  if (cached && "courseDeletionRequest" in cached) {
    return cached;
  }
  if (cached) {
    void cached.$disconnect();
  }
  return createPrismaClient();
}

export const prisma = getPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
