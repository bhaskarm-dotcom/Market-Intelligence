import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'India Market Intelligence', description: 'Market monitoring dashboard' };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body suppressHydrationWarning>{children}</body></html>;
}
