import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FactoryPulse',
  description: 'Dashboard zur Produktionsüberwachung mit simulierten Maschinen',
};

// The frame around every page
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="de">
      <body className="min-h-screen bg-slate-100">{children}</body>
    </html>
  );
}
