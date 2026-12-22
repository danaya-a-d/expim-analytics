import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

/** Все IPv4-адреса этого компьютера: 127.0.0.1, локальная сеть, VPN. */
const ownAddresses = Object.values(networkInterfaces())
  .flatMap((addresses) => addresses ?? [])
  .filter(({ family }) => family === "IPv4")
  .map(({ address }) => address);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // По умолчанию dev-сервер принимает только localhost: по IP-адресу страница
  // открывалась, но кнопки не работали. На production не влияет.
  allowedDevOrigins: ownAddresses,
};

export default nextConfig;
