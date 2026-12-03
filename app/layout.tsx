import type { Metadata } from 'next';
import './globals.css';


export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Acme Web Studio — websites, hosting & DNS',
  description:
    'We design and build websites, and manage hosting and DNS for them. See our work, pricing, and get in touch.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  other: {
    'color-scheme': 'light',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <meta name="color-scheme" content="light" />
        <meta name="theme-color" content="#f5fbff" />
      </head>
      <body
        className={`flex min-h-screen flex-col bg-canvas font-sans text-ink antialiased`}
      >
        {children}
      </body>
    </html>
  );
}