# レンズ予報アプリ（Lens Forecast）

**本番 URL**: https://lens-forecast.vercel.app

指定した場所・日付の天気・日射量・太陽高度から、時間帯ごとの環境光（推定 EV100 値）を算出し、各 F 値（または登録済みマイレンズ）の撮影適性を **「◎ 最適 / ○ 使える / ND 白飛び注意 / △ 厳しいカモ」** で一目で判定するモバイルファースト Web アプリです。

## 主な特徴

- **サーバーレス・DB レス・API キー不要**: Open-Meteo API と `suncalc`（クライアント計算）のみで構成。
- **低負荷バックエンド**: Next.js Route Handler で Open-Meteo の予報レスポンスを 30 分キャッシュ（`next: { revalidate: 1800 }`）するのみ。EV 計算・レンズ判定はすべてクライアント側の純粋関数で実行。
- **撮影当日の朝 5 秒で判断できる UI**:
  - 上部固定ヘッダー（地名検索 / 現在地取得 / マイレンズ設定 / 今日・明日・明後日タブ / 5 シーン切替）
  - 今日の持ち出しおすすめ 1 行サマリーカード（雨天時は防塵防滴注意を自動付与）
  - 05時〜23時の横スクロールマトリクス表（左端レンズ列固定・ゴールデン/ブルー/夜間ハイライト・雨天水滴ドット）
  - セルタップでカメラ液晶風の推奨設定（F 値 / SS / ISO）と環境光データをボトムシート表示
  - `localStorage` によるマイレンズ管理（登録・編集・削除・デフォルト汎用 F 値への切替）と前回地点の保存

## 技術スタック

- **Framework**: Next.js (App Router, TypeScript)
- **Styling**: Tailwind CSS v4
- **Icons**: `lucide-react`
- **Astronomy**: `suncalc`
- **Weather / Geocoding**: Open-Meteo Forecast API / Geocoding API
- **Test**: Vitest

## セットアップ & 起動

```bash
npm install
npm run dev
```

ブラウザで `http://localhost:3000` を開きます。環境変数や API キーは不要です。

## スクリプト

| コマンド | 内容 |
| --- | --- |
| `npm run dev` | 開発サーバー起動 |
| `npm run build` | プロダクションビルド |
| `npm run start` | プロダクションサーバー起動 |
| `npm test` | ユニットテスト実行（Vitest） |
| `npm run typecheck` | TypeScript 型チェック（`tsc --noEmit`） |
| `npm run lint` | ESLint 実行 |

## ディレクトリ構成

```text
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                     # メイン画面
│   └── api/
│       ├── forecast/route.ts        # Open-Meteo予報取得＋30分キャッシュ
│       └── geocode/route.ts         # Open-Meteo地名検索プロキシ（日本語2文字補完対応）
├── types/
│   └── forecast.ts                  # 共通型定義
├── lib/
│   ├── presets.ts                   # シーン別基準値・デフォルトレンズ・標準段数定数
│   ├── sun-utils.ts                 # SunCalcラッパー（太陽高度・時間帯フェーズ算出）
│   ├── ev-calculator.ts             # 日射量・太陽高度 → 推定EV100算出
│   ├── lens-evaluator.ts            # EV値 × レンズ × シーン → 判定・推奨設定算出
│   ├── summary-generator.ts         # 「今日の持ち出しおすすめ」サマリー生成
│   └── weather-utils.ts             # WMO天気コード日本語ラベル変換
├── hooks/
│   ├── useMyLenses.ts               # localStorageでマイレンズ管理
│   ├── useLocation.ts               # 現在地(Geolocation) / 検索 / 前回地点の保存
│   └── useForecast.ts               # /api/forecast のフェッチ管理
└── components/
    ├── LocationHeader.tsx           # 場所選択・日付タブ・シーン切替バー
    ├── TodaySummaryCard.tsx         # 今日の持ち出しおすすめ1行サマリー
    ├── ForecastMatrix.tsx           # 時間帯 × レンズのマトリクス表
    ├── CellDetailSheet.tsx          # セルタップ時のボトムシート詳細
    ├── MyLensModal.tsx              # マイレンズ登録・編集・削除モーダル
    ├── LocationSearchModal.tsx      # 地名検索モーダル
    └── WeatherIcon.tsx              # WMO天気コード対応アイコン
```

## データ出典

- Weather & Geocoding: [Open-Meteo](https://open-meteo.com/)
- Sun position: [SunCalc](https://github.com/mourner/suncalc)
