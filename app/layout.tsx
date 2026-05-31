import type { Metadata, Viewport } from "next";
import "./globals.css";

const TITLE = "AI Data Extractor — unstructured text → schema-validated JSON";
const DESCRIPTION =
  "A production-grade LLM structured-extraction service. Unstructured text in, schema-validated JSON out — function-calling, a Zod-driven re-prompt reliability loop, per-request cost logging, and a graceful no-key mock mode.";

export const metadata: Metadata = {
  title: {
    default: TITLE,
    template: "%s · AI Data Extractor",
  },
  description: DESCRIPTION,
  applicationName: "AI Data Extractor",
  authors: [{ name: "AI / LLM Integration Engineer" }],
  keywords: [
    "LLM integration",
    "structured output",
    "function calling",
    "JSON schema validation",
    "Zod",
    "OpenAI",
    "Anthropic",
    "Next.js",
    "data extraction",
  ],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    siteName: "AI Data Extractor",
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#07080c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
