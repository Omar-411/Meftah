const MAX_SIDE = 1400;
const JPEG_QUALITY = 0.8;

/** Agency logo stamped on every photo picked in the CRM (trimmed copies of /logo.png and /logo_white.png). */
const WATERMARK_LIGHT = "/brand/watermark-white.png";
const WATERMARK_DARK = "/brand/watermark-dark.png";
/**
 * Watermark: a large translucent logo in the centre (with a soft blurred halo) plus a faint diagonal pattern of small
 * logos over the whole photo, so cropping or retouching one spot does not remove it.
 */
const CENTER_HEIGHT = 0.42; // share of the photo's shorter side
const CENTER_OPACITY = 0.42;
const TILE_HEIGHT = 0.1;
const TILE_OPACITY = 0.1;
const TILE_GAP = 1.6; // space between tiles, in tile widths/heights
const TILE_ANGLE = -Math.PI / 6;
/** Average luminance (0–255) of the centre above which the dark logo is used instead of the white one. */
const BRIGHT_AREA = 175;

const logoCache = new Map<string, Promise<ImageBitmap>>();

function loadLogo(src: string): Promise<ImageBitmap> {
  let logo = logoCache.get(src);
  if (!logo) {
    logo = fetch(src)
      .then((response) => {
        if (!response.ok) throw new Error(`Logo introuvable (${response.status}).`);
        return response.blob();
      })
      .then((blob) => createImageBitmap(blob));
    logo.catch(() => logoCache.delete(src)); // retry on the next photo
    logoCache.set(src, logo);
  }
  return logo;
}

function averageLuminance(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number): number {
  const { data } = context.getImageData(Math.max(0, Math.floor(x)), Math.max(0, Math.floor(y)), Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
  let total = 0;
  for (let i = 0; i < data.length; i += 4) total += 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!;
  return total / (data.length / 4);
}

async function stampLogo(context: CanvasRenderingContext2D, width: number, height: number): Promise<void> {
  const shorter = Math.min(width, height);
  const [light, dark] = await Promise.all([loadLogo(WATERMARK_LIGHT), loadLogo(WATERMARK_DARK)]);
  const ratio = light.width / light.height; // both logos share the same proportions

  // Centre logo: white with a dark halo on most photos, the coloured one on a bright centre (white wall, sky).
  const centerHeight = Math.round(shorter * CENTER_HEIGHT);
  const centerWidth = Math.round(centerHeight * ratio);
  const x = Math.round((width - centerWidth) / 2);
  const y = Math.round((height - centerHeight) / 2);
  const bright = averageLuminance(context, x, y, centerWidth, centerHeight) > BRIGHT_AREA;

  // Faint repeated pattern first, so the centre logo sits on top of it.
  const tileHeight = Math.max(24, Math.round(shorter * TILE_HEIGHT));
  const tileWidth = Math.round(tileHeight * ratio);
  const stepX = Math.round(tileWidth * (1 + TILE_GAP));
  const stepY = Math.round(tileHeight * (1 + TILE_GAP));
  const reach = Math.hypot(width, height); // covers the corners once rotated
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate(TILE_ANGLE);
  context.globalAlpha = TILE_OPACITY;
  const tile = bright ? dark : light;
  for (let row = 0, ty = -reach / 2; ty < reach / 2; ty += stepY, row += 1) {
    const offset = row % 2 === 0 ? 0 : stepX / 2; // staggered rows
    for (let tx = -reach / 2 - offset; tx < reach / 2; tx += stepX) context.drawImage(tile, tx, ty, tileWidth, tileHeight);
  }
  context.restore();

  context.save();
  context.globalAlpha = CENTER_OPACITY;
  context.shadowColor = bright ? "rgba(255, 255, 255, 0.6)" : "rgba(0, 0, 0, 0.55)";
  context.shadowBlur = Math.max(8, Math.round(centerHeight * 0.08));
  context.drawImage(bright ? dark : light, x, y, centerWidth, centerHeight);
  context.restore();
}

/**
 * Downsizes a picked photo in the browser, stamps the agency logo on it and returns a JPEG data URI.
 * The logo is baked into the pixels, so it follows the photo everywhere (site, Cloudinary, WhatsApp shares).
 * TODO(backend): replace with a direct upload to the storage endpoint (see docs/API_CONTRACT.md, "Photos")
 * and keep only the returned URL in the listing.
 */
export function fileToDataUrl(file: File): Promise<string> {
  return stampedDataUrl(file);
}

/**
 * Same treatment for a photo already on a listing (Cloudinary, /photos/…, data URL): downloads it, stamps the logo
 * and returns the new JPEG data URI, which replaces the old URL when the listing is saved.
 */
export async function urlToWatermarkedDataUrl(url: string): Promise<string> {
  const response = await fetch(url, { mode: "cors", cache: "no-store" });
  if (!response.ok) throw new Error(`Photo inaccessible (${response.status}).`);
  return stampedDataUrl(await response.blob());
}

async function stampedDataUrl(source: Blob): Promise<string> {
  const bitmap = await createImageBitmap(source);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas indisponible.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  await stampLogo(context, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
}
