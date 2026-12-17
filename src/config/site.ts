export const siteConfig = {
  name: 'Compri',
  title: 'Compri サポート',
  description: '価格比較アプリ Compri の公式サポート・法務サイトです。',
  language: 'ja',
  draft: true,
  lastUpdated: '2026年12月17日',
  lastUpdatedISO: '2026-12-17',
  lastUpdatedEn: 'December 17, 2026',
  operatorName: '三浦 悠雅',
  // 英語のページに出す運営者名。
  operatorNameEn: 'Yuga Miura',
  tradeName: '',
  supportEmail: 'compri.support@gmail.com',
  publicSiteUrl: 'https://compri.jp',
  // 公開したらアプリのURLを入れる。トップのボタンが「App Storeで入手」に切り替わる。
  appStoreUrl: '',
} as const;

export const unresolvedItems = [
  '運営者の正式表記',
  '問い合わせ用メールアドレス',
  '対象年齢と未成年者の扱い',
  '準拠法と合意管轄',
] as const;
