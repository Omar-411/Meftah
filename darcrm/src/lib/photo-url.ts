const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;

/**
 * A listing photo at the width it is displayed. Cloudinary links get an on-the-fly resize plus automatic format
 * (WebP/AVIF) and quality, so a card loads ~50 KB instead of the original. Other URLs (local files, data URLs,
 * stand-in images) are returned unchanged.
 */
export function sizedPhoto(url: string, width: number): string {
  const match = CLOUDINARY_UPLOAD.exec(url);
  if (!match) return url;
  return `${match[1]}f_auto,q_auto,c_limit,w_${Math.round(width)}/${match[2]}`;
}

/**
 * A listing photo for link previews (WhatsApp, Facebook, LinkedIn): 1200×630 JPEG, the size and format every crawler
 * reads. Non-Cloudinary URLs are returned unchanged; data URLs cannot be previewed, so they give null.
 */
export function sharePhoto(url: string): string | null {
  if (url.startsWith("data:")) return null;
  const match = CLOUDINARY_UPLOAD.exec(url);
  if (!match) return url;
  return `${match[1]}f_jpg,q_auto,c_fill,g_auto,w_1200,h_630/${match[2]}`;
}
