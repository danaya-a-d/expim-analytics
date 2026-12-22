import "dotenv/config";

/**
 * Тесты очищают таблицы, поэтому работают только с базой, имя которой
 * заканчивается на _test: перепутанный .env не должен стоить рабочих данных.
 */
export function getTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Не задана TEST_DATABASE_URL, см. .env.example");
  if (!/^\w+_test$/.test(new URL(url).pathname.slice(1))) {
    throw new Error("Имя базы в TEST_DATABASE_URL должно заканчиваться на _test");
  }
  return url;
}
