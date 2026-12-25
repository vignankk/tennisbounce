import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "COURT 01 — Tennis",
  description: "A fast, playable 3D tennis experience. Challenge the AI or play locally with a friend.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
