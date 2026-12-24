
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Night Fishing",
  description: "Nightbot 라이브 낚시 게임",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
