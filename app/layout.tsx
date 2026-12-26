import type { Metadata, Viewport } from 'next';
import { Outfit, Plus_Jakarta_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-outfit',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F7F7F5',
};

export const metadata: Metadata = {
  title: 'CutSpell — Visual Word-Inside-Word Spelling Teacher',
  description:
    'Master everyday and tricky English spellings with animated cut-tile word separation, hidden-word memory cues, spaced repetition review, and interactive tests.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'CutSpell',
  },
  openGraph: {
    title: 'CutSpell — Visual Word-Inside-Word Spelling Teacher',
    description:
      'Master everyday and tricky English spellings with animated cut-tile word separation, hidden-word memory cues, spaced repetition review, and interactive tests.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CutSpell — Visual Word-Inside-Word Spelling Teacher',
    description:
      'Master everyday and tricky English spellings with animated cut-tile word separation, hidden-word memory cues, spaced repetition review, and interactive tests.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${outfit.variable} ${plusJakarta.variable} ${ibmPlexMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="font-sans bg-[#F7F7F5] text-[#11131B] antialiased selection:bg-[#B2A0FA]/40"
      >
        {children}
      </body>
    </html>
  );
}
