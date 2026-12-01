import type { CrmListingPageQuery, CrmListingQuery, ListingRepository } from "../../application/ports";
import type { StaffScope } from "../../domain/auth/session";
import type { Listing, ListingPhoto } from "../../domain/listing/listing";
import { isInlinePhoto, type PhotoStorage } from "./photo-storage";

/**
 * Wraps the listing repository so every save, whatever the use case, stores new inline photos externally and keeps
 * only their URLs; photos dropped from a listing (or a deleted listing) are cleaned up from the storage.
 * Reads go straight through.
 */
export class PhotoStoringListingRepository implements ListingRepository {
  constructor(
    private readonly inner: ListingRepository,
    private readonly storage: PhotoStorage,
  ) {}

  list(scope: StaffScope, query: CrmListingQuery) {
    return this.inner.list(scope, query);
  }
  page(scope: StaffScope, query: CrmListingPageQuery) {
    return this.inner.page(scope, query);
  }
  findById(id: string) {
    return this.inner.findById(id);
  }
  findByRef(ref: string) {
    return this.inner.findByRef(ref);
  }
  nextRef() {
    return this.inner.nextRef();
  }

  async save(listing: Listing): Promise<Listing> {
    const previous = listing.id ? await this.inner.findById(listing.id) : null;
    const folder = listing.ref || listing.id || "nouveau";
    // Uploads first: if one fails, PhotoStorageError aborts the save and the listing stays as it was.
    const photos = await Promise.all(
      listing.photos.map(async (photo): Promise<ListingPhoto> => (isInlinePhoto(photo.url) ? { ...photo, url: await this.storage.store(photo.url, `${folder}/${photo.id}`) } : photo)),
    );
    const saved = await this.inner.save({ ...listing, photos });
    if (previous) await this.discardAll(droppedUrls(previous.photos, saved.photos));
    return saved;
  }

  async remove(id: string): Promise<void> {
    const previous = await this.inner.findById(id);
    await this.inner.remove(id);
    if (previous) await this.discardAll(previous.photos.map((photo) => photo.url));
  }

  private async discardAll(urls: readonly string[]) {
    await Promise.all(urls.map((url) => this.storage.discard(url)));
  }
}

/** URLs present before and gone now (a removed photo; reordering or renaming keeps the URL). */
export function droppedUrls(before: readonly ListingPhoto[], after: readonly ListingPhoto[]): string[] {
  const kept = new Set(after.map((photo) => photo.url));
  return before.map((photo) => photo.url).filter((url) => !kept.has(url));
}
