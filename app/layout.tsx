import type { Metadata, Viewport } from 'next';
import { Rubik } from 'next/font/google';
import './globals.css';

const rubik = Rubik({ subsets: ['latin'], variable: '--font-rubik', display: 'swap' });

export const metadata: Metadata = {
  title: 'POS (Point of Sale) ADA CELL',
  description: 'Point of Sale konter HP & pulsa - stok, transaksi, laba, dan kontrol owner.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f172a',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={rubik.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
