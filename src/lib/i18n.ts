/** Interface text. To add a language, copy one block and translate the values. */

const en = {
  skip: 'Skip to content',
  darkTheme: 'Dark theme',
  /** The three ways to look at the gallery, in the header. */
  allPhotos: 'Photos',
  grid: 'Grid',
  albums: 'Albums',
  about: 'About',
  /** At the bottom of every page, where space is short. */
  aboutShort: 'About',
  photos: (n: number) => (n === 1 ? '1 photo' : `${n} photos`),
  /** Which photo of an album it is. */
  position: (n: number, total: number) => `Photo ${n} of ${total}`,
  photoAlt: (album: string, n: number) => `${album}, photo ${n}`,
  previous: 'Previous photo',
  next: 'Next photo',
  close: 'Close',
  cameraData: 'Camera data',
  loadFailed: 'This photo could not be loaded.',
  album: 'Album',
  camera: 'Camera',
  lens: 'Lens',
  photoCount: 'Photos',
  topCamera: 'Top camera',
  topLens: 'Top lens',
  recentAlbum: 'Recent album',
  exposure: 'Exposure',
  /** A focal length as it would be on 35mm film. */
  equivalent: (focal: string) => `${focal} equiv.`,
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
  feed: 'RSS',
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
  allPhotos: '写真',
  grid: '一覧',
  albums: 'アルバム',
  about: 'このサイトについて',
  aboutShort: 'About',
  photos: (n) => `${n}枚`,
  position: (n, total) => `${n} / ${total}枚`,
  photoAlt: (album, n) => `${album}、${n}枚目の写真`,
  previous: '前の写真',
  next: '次の写真',
  close: '閉じる',
  cameraData: '撮影情報',
  loadFailed: '写真を読み込めませんでした。',
  album: 'アルバム',
  camera: 'カメラ',
  lens: 'レンズ',
  photoCount: '写真',
  topCamera: 'よく使うカメラ',
  topLens: 'よく使うレンズ',
  recentAlbum: '最新のアルバム',
  exposure: '撮影データ',
  equivalent: (focal) => `換算${focal}`,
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
  feed: 'RSS',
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
  allPhotos: '照片',
  grid: '一覽',
  albums: '相簿',
  about: '關於',
  aboutShort: '關於',
  photos: (n) => `${n} 張`,
  position: (n, total) => `第 ${n} / ${total} 張`,
  photoAlt: (album, n) => `${album}，第 ${n} 張照片`,
  previous: '上一張',
  next: '下一張',
  close: '關閉',
  cameraData: '拍攝資訊',
  loadFailed: '這張照片載入失敗。',
  album: '相簿',
  camera: '相機',
  lens: '鏡頭',
  photoCount: '照片',
  topCamera: '最常用的相機',
  topLens: '最常用的鏡頭',
  recentAlbum: '最新的相簿',
  exposure: '拍攝參數',
  equivalent: (focal) => `等效 ${focal}`,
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
  feed: 'RSS',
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

/**
 * `2026.12` or `2026.12.23`, alike in every language. For the small print beside photos.
 * The time zone is the camera's own, so none is applied.
 */
export function shortDate(iso: string, style: 'month' | 'day'): string {
  const [date] = /^\d{4}(-\d\d){0,2}/.exec(iso) ?? [''];
  return date.slice(0, style === 'day' ? 10 : 7).replaceAll('-', '.');
}

/** Open Graph wants `ja_JP`, not `ja`. */
export function openGraphLocale(locale: Locale): string {
  return { en: 'en_US', ja: 'ja_JP', 'zh-TW': 'zh_TW' }[locale];
}
