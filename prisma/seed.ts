import "dotenv/config";
import { createPrismaClient } from "@/server/db";
import { seedDatabase } from "@/server/seed-data";

const prisma = createPrismaClient(process.env.DATABASE_URL);

prisma
  .$transaction((tx) => seedDatabase(tx))
  .then(() => console.log("Сид загружен"))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
