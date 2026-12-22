import type { Metadata } from "next";
import { Golos_Text } from "next/font/google";
import "./globals.css";

const golos = Golos_Text({ variable: "--font-golos", subsets: ["cyrillic", "latin"] });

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
