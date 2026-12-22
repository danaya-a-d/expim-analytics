"use client";

import { useSearchParams } from "next/navigation";

/** Переключатель, который хранится в URL, но не требует похода на сервер. */
export function useUrlChoice<T extends string>(
  name: string,
  options: readonly T[],
): [T, (value: T) => void] {
  const current = useSearchParams().get(name);
  const value = options.find((option) => option === current) ?? options[0];

  function setValue(next: T) {
    const params = new URLSearchParams(window.location.search);
    if (next === options[0]) params.delete(name);
    else params.set(name, next);
    const query = params.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }

  return [value, setValue];
}
