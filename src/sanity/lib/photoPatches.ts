/**
 * BatchPhotoInput 用的純計算邏輯。
 * 這裡刻意不 import 'sanity' —— 保持可以在 node 環境下單元測試,
 * 實際的 patch 由元件用 set / unset / insert 組出來。
 */

/** photos[] 陣列成員;只在意 _key,其餘欄位不影響計算。 */
export interface PhotoLike {
  _key?: string;
  [field: string]: unknown;
}

/** 搬移時要插在哪一筆的前面或後面。 */
export interface MoveTarget {
  anchorKey: string;
  position: 'before' | 'after';
}

/**
 * 算出把某張照片往上(-1)或往下(+1)搬一格時,應該錨定的鄰居。
 * 搬移的做法是「先把自己 unset,再相對鄰居 insert」,所以需要鄰居的 _key。
 * 已在邊界、找不到該筆、或鄰居沒有 _key 可錨定時回傳 null(代表不要動)。
 */
export function moveTarget(photos: PhotoLike[], key: string, direction: -1 | 1): MoveTarget | null {
  const index = photos.findIndex((photo) => photo._key === key);
  if (index === -1) return null;

  const neighbourIndex = index + direction;
  if (neighbourIndex < 0 || neighbourIndex >= photos.length) return null;

  const anchorKey = photos[neighbourIndex]._key;
  if (!anchorKey) return null;

  return { anchorKey, position: direction === -1 ? 'before' : 'after' };
}

/**
 * 把輸入框的原始字串整理成要寫回 title 的值。
 * 回傳 undefined 代表整個欄位該被清掉,而不是存一個空字串。
 */
export function captionValue(raw: string): string | undefined {
  return raw.trim() || undefined;
}
