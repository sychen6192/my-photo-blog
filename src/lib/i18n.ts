/** Interface text. To add a language, copy one block and translate the values. */

const en = {
  skip: 'Skip to content',
  darkTheme: 'Dark theme',
  albums: 'Albums',
  about: 'About',
  /** In the menu, where space is short. */
  aboutShort: 'About',
  photos: (n: number) => (n === 1 ? '1 photo' : `${n} photos`),
  viewPhotos: (n: number) => (n === 1 ? 'View the photo' : `View ${n} photos`),
  nextAlbum: 'Next album',
  photoAlt: (album: string, n: number) => `${album}, photo ${n}`,
  previous: 'Previous photo',
  next: 'Next photo',
  close: 'Close',
  zoom: 'Zoom',
  loadFailed: 'This photo could not be loaded.',
  wholeAlbum: (album: string) => `See all of ${album}`,
  exposure: 'Exposure',
  camera: 'Camera',
  lens: 'Lens',
  taken: 'Taken',
  place: 'Place',
  copyLink: 'Copy link',
  linkCopied: 'Link copied',
  requestUse: 'Ask to use this photo',
  licence: 'Using these photographs',
  notice: (owner: string) =>
    `All photographs are copyright ${owner}. Please ask before you copy, publish or reuse one.`,
  equipment: 'Equipment',
  source: 'Source code',
  sourceText: 'The code behind this gallery is open source.',
  feed: 'RSS feed',
  notFound: 'Page not found',
  notFoundText: 'It may have moved, or the address may be mistyped.',
  seeAlbums: 'See all albums',
  noAlbums: 'No albums yet',
  noAlbumsText: 'Publish your first album and build the site again.',
  noPhotos: 'This album has no photos yet.',
};

export type Strings = typeof en;

const ja: Strings = {
  skip: '本文へ移動',
  darkTheme: 'ダークテーマ',
  albums: 'アルバム',
  about: 'このサイトについて',
  aboutShort: 'About',
  photos: (n) => `${n}枚`,
  viewPhotos: (n) => `${n}枚の写真を見る`,
  nextAlbum: '次のアルバム',
  photoAlt: (album, n) => `${album}、${n}枚目の写真`,
  previous: '前の写真',
  next: '次の写真',
  close: '閉じる',
  zoom: '拡大',
  loadFailed: '写真を読み込めませんでした。',
  wholeAlbum: (album) => `「${album}」をすべて見る`,
  exposure: '撮影データ',
  camera: 'カメラ',
  lens: 'レンズ',
  taken: '撮影日',
  place: '撮影地',
  copyLink: 'リンクをコピー',
  linkCopied: 'コピーしました',
  requestUse: 'この写真の利用を相談する',
  licence: '写真の利用について',
  notice: (owner) =>
    `掲載している写真の著作権は ${owner} にあります。転載や複製、二次利用の前にご相談ください。`,
  equipment: '使用機材',
  source: 'ソースコード',
  sourceText: 'このサイトのコードはオープンソースで公開しています。',
  feed: 'RSS フィード',
  notFound: 'ページが見つかりません',
  notFoundText: '移動したか、アドレスが間違っている可能性があります。',
  seeAlbums: 'アルバム一覧を見る',
  noAlbums: 'アルバムはまだありません',
  noAlbumsText: '最初のアルバムを公開してから、サイトをもう一度ビルドしてください。',
  noPhotos: 'このアルバムにはまだ写真がありません。',
};

const zhTW: Strings = {
  skip: '跳到主要內容',
  darkTheme: '暗色主題',
  albums: '相簿',
  about: '關於',
  aboutShort: '關於',
  photos: (n) => `${n} 張`,
  viewPhotos: (n) => `看 ${n} 張照片`,
  nextAlbum: '下一本相簿',
  photoAlt: (album, n) => `${album}，第 ${n} 張照片`,
  previous: '上一張',
  next: '下一張',
  close: '關閉',
  zoom: '放大',
  loadFailed: '這張照片載入失敗。',
  wholeAlbum: (album) => `看完整的「${album}」`,
  exposure: '拍攝參數',
  camera: '相機',
  lens: '鏡頭',
  taken: '拍攝日期',
  place: '拍攝地點',
  copyLink: '複製連結',
  linkCopied: '已複製連結',
  requestUse: '詢問使用這張照片',
  licence: '照片使用',
  notice: (owner) => `所有照片的著作權屬於 ${owner}。轉載、複製或再利用前，請先詢問。`,
  equipment: '使用器材',
  source: '原始碼',
  sourceText: '這個網站的程式碼是開源的。',
  feed: 'RSS 訂閱',
  notFound: '找不到這一頁',
  notFoundText: '頁面可能搬走了，或網址打錯了。',
  seeAlbums: '看所有相簿',
  noAlbums: '還沒有相簿',
  noAlbumsText: '發布第一本相簿，再重新建置網站。',
  noPhotos: '這本相簿還沒有照片。',
};

const languages = { en, ja, 'zh-TW': zhTW };

export type Locale = keyof typeof languages;

export function strings(locale: Locale): Strings {
  return languages[locale];
}

/** `2026-10-11T18:23:05` in the local style. The time zone is the camera's own, so none is applied. */
export function formatDate(iso: string, locale: Locale, style: 'month' | 'day'): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    ...(style === 'day' && { day: 'numeric' }),
    timeZone: 'UTC',
  }).format(date);
}

/** `2026.12` or `2026.12.23`, alike in every language. For the small print beside photos. */
export function shortDate(iso: string, style: 'month' | 'day'): string {
  const [date] = /^\d{4}(-\d\d){0,2}/.exec(iso) ?? [''];
  return date.slice(0, style === 'day' ? 10 : 7).replaceAll('-', '.');
}

/** Open Graph wants `ja_JP`, not `ja`. */
export function openGraphLocale(locale: Locale): string {
  return { en: 'en_US', ja: 'ja_JP', 'zh-TW': 'zh_TW' }[locale];
}
