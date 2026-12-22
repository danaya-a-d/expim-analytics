import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Не env(): он падает без переменной, а `prisma generate` база не нужна.
    url: process.env.DATABASE_URL ?? "",
  },
});
