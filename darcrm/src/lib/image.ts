const MAX_SIDE = 1400;
const JPEG_QUALITY = 0.8;

/** Agency logo stamped on every photo picked in the CRM (trimmed copies of /logo.png and /logo_white.png). */
const WATERMARK_LIGHT = "/brand/watermark-white.png";
const WATERMARK_DARK = "/brand/watermark-dark.png";
/** Logo height as a share of the photo's shorter side, margin from the corner, and opacity. */
const WATERMARK_HEIGHT = 0.2;
const WATERMARK_MARGIN = 0.03;
const WATERMARK_OPACITY = 0.85;
/** Average corner luminance (0–255) above which the dark logo is used instead of the white one. */
const BRIGHT_CORNER = 175;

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

/** Bottom-right logo: white with a soft shadow on dark/medium photos, the coloured one on bright corners. */
async function stampLogo(context: CanvasRenderingContext2D, width: number, height: number): Promise<void> {
  const shorter = Math.min(width, height);
  const margin = Math.round(shorter * WATERMARK_MARGIN);
  const logoHeight = Math.round(shorter * WATERMARK_HEIGHT);

  // Both logos share the same proportions, so the light one sizes the box.
  const sizing = await loadLogo(WATERMARK_LIGHT);
  const logoWidth = Math.round((sizing.width / sizing.height) * logoHeight);
  const x = width - margin - logoWidth;
  const y = height - margin - logoHeight;

  const bright = averageLuminance(context, x, y, logoWidth, logoHeight) > BRIGHT_CORNER;
  const logo = bright ? await loadLogo(WATERMARK_DARK) : sizing;

  context.save();
  context.globalAlpha = WATERMARK_OPACITY;
  if (!bright) {
    context.shadowColor = "rgba(0, 0, 0, 0.45)";
    context.shadowBlur = Math.max(4, Math.round(logoHeight * 0.06));
  }
  context.drawImage(logo, x, y, logoWidth, logoHeight);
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
