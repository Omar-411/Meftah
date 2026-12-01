import type { ListingRepository } from "../src/application/ports";
import type { Listing } from "../src/domain/listing/listing";
import { CloudinaryUploader } from "../src/infrastructure/media/cloudinary";
import { CloudinaryPhotoStorage, PhotoStorageError, type PhotoStorage } from "../src/infrastructure/media/photo-storage";
import { droppedUrls, PhotoStoringListingRepository } from "../src/infrastructure/media/photo-storing-listing-repository";

const photo = (id: string, url: string) => ({ id, fileName: `${id}.jpg`, url, alt: "" });
const listing = (photos: Listing["photos"]) => ({ id: "lst_1", ref: "REF-1", photos }) as unknown as Listing;

function memoryRepository(initial: Listing | null): ListingRepository & { current: Listing | null } {
  const repo = {
    current: initial,
    list: async () => [],
    page: async () => ({ items: [], total: 0, page: 1, pageSize: 20 }),
    findById: async () => repo.current,
    findByRef: async () => repo.current,
    nextRef: async () => "REF-2",
    save: async (value: Listing) => (repo.current = value),
    remove: async () => void (repo.current = null),
  };
  return repo;
}

describe("PhotoStoringListingRepository", () => {
  it("leaves the listing untouched when a photo cannot be stored", async () => {
    const before = listing([photo("a", "https://cdn/a.jpg")]);
    const inner = memoryRepository(before);
    const failing: PhotoStorage = {
      store: async () => {
        throw new PhotoStorageError(new Error("down"));
      },
      discard: async () => {},
    };
    const repository = new PhotoStoringListingRepository(inner, failing);
    await expect(repository.save(listing([photo("b", "data:image/jpeg;base64,AAAA")]))).rejects.toBeInstanceOf(PhotoStorageError);
    expect(inner.current).toBe(before);
  });

  it("only reports photos whose URL disappeared (reordering is not a removal)", () => {
    const a = photo("a", "https://cdn/a.jpg");
    const b = photo("b", "https://cdn/b.jpg");
    expect(droppedUrls([a, b], [b, a])).toEqual([]);
    expect(droppedUrls([a, b], [b])).toEqual(["https://cdn/a.jpg"]);
  });
});

describe("Cloudinary photo storage", () => {
  const cloudinary = new CloudinaryUploader({ cloudName: "demo", apiKey: "k", apiSecret: "s" });

  it("reads the public id from our delivery URLs only", () => {
    expect(cloudinary.publicIdOf("https://res.cloudinary.com/demo/image/upload/v1712/newbridge/crm/REF-1/ph_a.jpg")).toBe("newbridge/crm/REF-1/ph_a");
    expect(cloudinary.publicIdOf("https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1712/newbridge/listings/NAL7021/1.webp")).toBe("newbridge/listings/NAL7021/1");
    expect(cloudinary.publicIdOf("https://res.cloudinary.com/other/image/upload/v1/x.jpg")).toBeNull();
    expect(cloudinary.publicIdOf("data:image/jpeg;base64,AAAA")).toBeNull();
  });

  it("never deletes photos outside its own folder (imported photos are shared across imports)", async () => {
    const destroyed: string[] = [];
    const spy = Object.assign(Object.create(cloudinary) as CloudinaryUploader, { destroy: async (id: string) => void destroyed.push(id) });
    const storage = new CloudinaryPhotoStorage(spy);
    await storage.discard("https://res.cloudinary.com/demo/image/upload/v1/newbridge/listings/NAL7021/1.jpg");
    await storage.discard("https://example.com/vue.jpg");
    await storage.discard("https://res.cloudinary.com/demo/image/upload/v1/newbridge/crm/REF-1/ph_a.jpg");
    expect(destroyed).toEqual(["newbridge/crm/REF-1/ph_a"]);
  });
});
