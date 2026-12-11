/**
 * Warm a cover before it is needed.
 *
 * The detail hero is painted from the same file as the carousel card, and a
 * view transition cannot snapshot the incoming page until that image is ready.
 * Decoding a large WebP at click time therefore reads as a stall right before
 * the image starts to fly. Pointer intent buys us the frames to pay for it off
 * the critical path.
 */
const warmed = new Set<string>();

const DECODED_CACHE_LIMIT = 12;
const pinnedImages = new Set<string>();

export function pinDecodedImage(src: string): void {
  if (src) pinnedImages.add(src);
}

export function clearPinnedImages(): void {
  pinnedImages.clear();
}

function evictDecodedImages(cache: Map<string, HTMLImageElement>): void {
  while (cache.size > DECODED_CACHE_LIMIT) {
    let victim: string | null = null;
    for (const key of cache.keys()) {
      if (!pinnedImages.has(key)) {
        victim = key;
        break;
      }
    }
    if (victim === null) break;
    cache.delete(victim);
  }
}

class DecodedImageMap extends Map<string, HTMLImageElement> {
  override get(key: string): HTMLImageElement | undefined {
    const value = super.get(key);
    if (value !== undefined) {
      super.delete(key);
      super.set(key, value);
    }
    return value;
  }

  override set(key: string, value: HTMLImageElement): this {
    if (super.has(key)) super.delete(key);
    super.set(key, value);
    evictDecodedImages(this);
    return this;
  }
}

export const decodedImages: Map<string, HTMLImageElement> =
  new DecodedImageMap();

export function warmImage(
  src: string | undefined,
  priority: "high" | "low" | "auto" = "auto",
  srcSet?: string,
  sizes?: string,
) {
  if (!src || typeof Image === "undefined") return;
  // Variant and full warms are tracked separately: a card may warm its
  // responsive variant on mount, then a pointer-intent warm still upgrades
  // the shared decoded frame to the full file before a flight.
  const warmKey = `${src}|${srcSet ? "v" : "f"}`;
  if (warmed.has(warmKey)) return;
  warmed.add(warmKey);
  const img = new Image();
  const sameOrigin =
    !/^(https?:)?\/\//i.test(src) || src.startsWith(location.origin);
  if (!sameOrigin) img.crossOrigin = "anonymous";
  img.fetchPriority = priority;
  img.decoding = "async";
  if (srcSet) img.srcset = srcSet;
  if (sizes) img.sizes = sizes;
  const store = () => {
    if (img.naturalWidth > 0) decodedImages.set(src, img);
  };
  img.onload = store;
  img.src = src;
  if (img.complete && img.naturalWidth > 0) store();
  // `decode` rejects on a broken file; the card's own loader reports that.
  void img.decode?.().catch(() => undefined);
}

/**
 * Builds a width-descriptor srcset for a work cover WebP: the full-size file
 * plus its 1024w and 640w variants generated next to it. Cards display at a
 * fraction of the cover's 2048px width, so the browser picks the small file
 * and only pays for pixels it actually paints.
 */
export function coverSrcSet(src: string): string | undefined {
  if (!/\.webp$/i.test(src)) return undefined;
  const base = src.slice(0, -5);
  return `${base}-640.webp 640w, ${base}-1024.webp 1024w, ${base}-1280.webp 1280w, ${src} 2048w`;
}
