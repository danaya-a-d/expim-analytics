import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // По умолчанию dev-сервер принимает только localhost: на 127.0.0.1 страница
  // открывалась, но кнопки не работали. На production не влияет.
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
