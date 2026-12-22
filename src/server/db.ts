import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";

export function createPrismaClient(connectionString: string | undefined): PrismaClient {
  if (!connectionString) throw new Error("Не задана строка подключения к PostgreSQL");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

/** Для чтения: подходит и клиент, и открытая транзакция. */
export type Db = PrismaClient | Prisma.TransactionClient;

const globalForPrisma = globalThis as typeof globalThis & { prisma?: PrismaClient };

/**
 * Один клиент на приложение. globalThis переживает горячую перезагрузку модулей
 * в dev, иначе каждая правка открывала бы новый пул соединений. Создаётся при
 * первом обращении: `next build` импортирует модуль, а база ему не нужна.
 */
export function getPrisma(): PrismaClient {
  return (globalForPrisma.prisma ??= createPrismaClient(process.env.DATABASE_URL));
}
