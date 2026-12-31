import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'レンズ予報 | Lens Forecast',
  description:
    '場所・日付の天気・日射量・太陽高度から時間帯ごとの環境光（推定EV100）を算出し、各F値・マイレンズの撮影適性を◎/○/△で一目で判定するWebアプリ。',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
