import type { Metadata } from "next";
import { Geist_Mono, Outfit } from "next/font/google";
import { Notificacoes } from "@/components/notificacoes";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// Fonte do texto: Outfit (a mesma do TailAdmin). Geist Mono fica para números/código.
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "foodlilly",
  description: "Precificação inteligente para negócios de alimentação.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${outfit.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <TooltipProvider>{children}</TooltipProvider>
        <Notificacoes />
      </body>
    </html>
  );
}
