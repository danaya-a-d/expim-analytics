import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";

export function createPrismaClient(connectionString: string | undefined): PrismaClient {
  if (!connectionString) throw new Error("Не задана строка подключения к PostgreSQL");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

/** Для чтения: подходит и клиент, и открытая транзакция. */
export type Db = PrismaClient | Prisma.TransactionClient;
