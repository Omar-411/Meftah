import { Logger } from "@nestjs/common";
import type { CloudinaryUploader } from "./cloudinary";

/**
 * Where listing photos live. The CRM photo picker sends new photos inline ("data:image/jpeg;base64,…");
 * a storage turns them into a permanent URL so the database only ever keeps links.
 */
export interface PhotoStorage {
  /** Stores an inline photo under `key` (e.g. "REF-1042/ph_abc") and returns its permanent URL. */
  store(dataUrl: string, key: string): Promise<string>;
  /** Deletes a photo this storage manages. Anything else (stand-ins, imported photos, other hosts) is left alone. */
  discard(url: string): Promise<void>;
}

/** Fails a save when photos cannot be stored: the HTTP layer answers 502 and nothing is written. */
export class PhotoStorageError extends Error {
  constructor(readonly cause: unknown) {
    super("Les photos n'ont pas pu être enregistrées. Réessayez dans un instant.");
    this.name = "PhotoStorageError";
  }
}

export const isInlinePhoto = (url: string) => url.startsWith("data:");

/** No external storage (local development, tests, CLOUDINARY_URL unset): inline photos stay in the database. */
export class InlinePhotoStorage implements PhotoStorage {
  async store(dataUrl: string) {
    return dataUrl;
  }
  async discard() {}
}

/**
 * Cloudinary, under its own folder ("newbridge/crm"). Only that folder is ever deleted from: photos published by
 * the Excel import ("newbridge/listings/…") are reused across imports, so the CRM must not remove them.
 */
export class CloudinaryPhotoStorage implements PhotoStorage {
  private readonly logger = new Logger("Photos");

  constructor(
    private readonly cloudinary: CloudinaryUploader,
    private readonly folder = "newbridge/crm",
  ) {}

  async store(dataUrl: string, key: string) {
    try {
      return (await this.cloudinary.uploadDataUrl(dataUrl, `${this.folder}/${key}`)).secureUrl;
    } catch (error) {
      this.logger.error(`Envoi de la photo ${key} impossible : ${error instanceof Error ? error.message : String(error)}`);
      throw new PhotoStorageError(error);
    }
  }

  async discard(url: string) {
    const publicId = this.cloudinary.publicIdOf(url);
    if (!publicId || !publicId.startsWith(`${this.folder}/`)) return;
    try {
      await this.cloudinary.destroy(publicId);
    } catch (error) {
      // Best effort: a leftover image costs a few KB, a failed save would lose the agent's work.
      this.logger.warn(`Photo ${publicId} non supprimée : ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
