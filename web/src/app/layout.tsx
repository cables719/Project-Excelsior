import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Excelsior | Fitness Command Center",
  description: "Training, body, nutrition, recovery, and coaching in one personal command center.",
  icons: {
    icon: '/logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className="antialiased font-sans bg-[#050505] text-white"
      >
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
