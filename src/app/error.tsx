"use client";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="loading">
      <h1>Не удалось загрузить показатели</h1>
      <p>Проверьте, что база данных запущена, и попробуйте ещё раз.</p>
      <button type="button" className="button primary" onClick={() => retry()}>
        Загрузить снова
      </button>
    </main>
  );
}
