import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Golos Text, лицензия OFL: fonts/OFL.txt. Файл в репозитории, чтобы сборка не зависела от Google Fonts.
const golos = localFont({
  src: "./fonts/GolosText.woff2",
  weight: "400 900",
  variable: "--font-golos",
});

export const metadata: Metadata = {
  title: "EXPIM: прибыль и остатки",
  description: "Управленческая аналитика продаж на Ozon и Wildberries",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={golos.variable}>
      <body>{children}</body>
    </html>
  );
}
