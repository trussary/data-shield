import type { Metadata } from "next";
import { Be_Vietnam_Pro, Noto_Serif } from "next/font/google";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam",
  display: "swap",
});

const notoSerif = Noto_Serif({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-noto-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "DataShield VN — Trung tâm điều hành tuân thủ Luật 91/2025",
  description:
    "Một màn hình để biết hồ sơ bảo vệ dữ liệu cá nhân đang ở đâu, rủi ro nào cần xử lý và việc gì phải làm tiếp theo — Quét web, DPIA/TIA A05, Consent SHA-256, DSAR 48h, PII Shield và DPA.",
};

export const viewport = {
  themeColor: "#0B1220",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${beVietnamPro.variable} ${notoSerif.variable}`}>
      <body className="min-h-screen bg-[#F6F9FC] text-[#0F172A] antialiased selection:bg-[#2563EB]/15 selection:text-[#1E3A8A]">
        {children}
      </body>
    </html>
  );
}
