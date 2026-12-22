import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { getTestDatabaseUrl } from "./test-database";

/** Создаёт тестовую базу, если её нет, и применяет миграции. */
export default async function setup(): Promise<void> {
  const url = getTestDatabaseUrl();
  const name = new URL(url).pathname.slice(1);

  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";
  const client = new Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [name],
    );
    // Имя проверено регулярным выражением в getTestDatabaseUrl.
    if (!rowCount) await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }

  execFileSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    // DIRECT_URL важнее DATABASE_URL: без подмены миграции ушли бы в базу из .env.
    { env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url }, stdio: "pipe" },
  );
}
