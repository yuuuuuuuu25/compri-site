export const siteConfig = {
  name: 'Compri',
  title: 'Compri サポート',
  description: '価格比較アプリ Compri の公式サポート・法務サイトです。',
  language: 'ja',
  draft: true,
  lastUpdated: '2026年10月22日',
  lastUpdatedISO: '2026-10-22',
  lastUpdatedEn: 'October 22, 2026',
  operatorName: '',
  tradeName: '',
  supportEmail: '',
  publicSiteUrl: 'https://compri.jp',
  // 公開したらアプリのURLを入れる。トップのボタンが「App Storeで入手」に切り替わる。
  appStoreUrl: '',
  minimumAge: '',
  governingLaw: '',
  jurisdiction: '',
} as const;

export const unresolvedItems = [
  '運営者の正式表記',
  '問い合わせ用メールアドレス',
  '対象年齢と未成年者の扱い',
  '準拠法と合意管轄',
] as const;
