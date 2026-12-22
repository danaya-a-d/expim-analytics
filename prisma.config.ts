import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Миграции идут напрямую, минуя пул соединений, если для этого задан DIRECT_URL.
    // Не env(): он падает без переменной, а `prisma generate` база не нужна.
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || "",
  },
});
