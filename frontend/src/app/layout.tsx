import type { Metadata } from 'next';
import { Barlow, Barlow_Semi_Condensed } from 'next/font/google';
import './globals.css';

export const metadata: Metadata = {
  title: 'FactoryPulse',
  description: 'Dashboard zur Produktionsüberwachung mit simulierten Maschinen',
};

// next/font downloads the fonts during the build and serves them from our own address,
// so the browser of a visitor never contacts Google. globals.css uses the two variables.
const barlow = Barlow({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-barlow',
});
const barlowSemiCondensed = Barlow_Semi_Condensed({
  subsets: ['latin'],
  weight: '600',
  variable: '--font-barlow-semi-condensed',
});

// The frame around every page
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="de" className={`${barlow.variable} ${barlowSemiCondensed.variable}`}>
      <body className="min-h-screen bg-bg text-ink">{children}</body>
    </html>
  );
}
