import type { Listing } from "../src/domain/listing/listing";
import { localPhotoUrls, parseFolderName, withFolderPhotos, type PhotoFolder } from "../src/infrastructure/import/photo-folders";
import { parseCloudinaryUrl, signParams } from "../src/infrastructure/media/cloudinary";

describe("photo folders", () => {
  it.each([
    ["NAL7021", "NAL7021", false],
    ["AAL4039 loué", "AAL4039", true],
    ["ADL6017 louee", "ADL6017", true],
    ["kAL5038 loué", "KAL5038", true],
    ["YAV6026 vendu", "YAV6026", true],
    ["BAL4078COLLAB loué", "BAL4078COLLAB", true],
    ["BS4025 LOCATION OU VENTE", "BS4025", false],
    ["NAL5031 COURTE", "NAL5031", false],
  ])("reads %s", (name, ref, closed) => {
    expect(parseFolderName(name)).toEqual({ ref, closed });
  });

  it("rejects a folder without a reference", () => {
    expect(parseFolderName("photos diverses")).toBeNull();
  });

  const listing = { ref: "NAL7021", title: "Appartement S+2", description: "", status: "available", photos: [{ id: "x", fileName: "illustration.jpg", url: "/x", alt: "" }] } as unknown as Listing;
  const folder = (closed: boolean): PhotoFolder => ({ ref: "NAL7021", folderName: "NAL7021", closed, images: ["/a/b.jfif", "/a/c.webp"], adText: "Texte de l'annonce" });

  it("replaces stand-in photos, normalizes extensions and fills an empty description", () => {
    const result = withFolderPhotos(listing, folder(false), localPhotoUrls(folder(false), "NAL7021", "/photos"));
    expect(result.photos.map((photo) => photo.url)).toEqual(["/photos/NAL7021/1.jpg", "/photos/NAL7021/2.webp"]);
    expect(result.description).toBe("Texte de l'annonce");
    expect(result.status).toBe("available");
  });

  it("closes a rented/sold property", () => {
    expect(withFolderPhotos(listing, folder(true), ["https://res.cloudinary.com/x/image/upload/v1/a.jpg"]).status).toBe("closed");
  });

  it("reads CLOUDINARY_URL and signs uploads like Cloudinary documents it", () => {
    expect(parseCloudinaryUrl("cloudinary://123456:s3cr%2Bet@demo")).toEqual({ apiKey: "123456", apiSecret: "s3cr+et", cloudName: "demo" });
    expect(() => parseCloudinaryUrl("cloudinary://<your_api_key>@demo")).toThrow();
    // Example from https://cloudinary.com/documentation/authentication_signatures
    expect(signParams({ eager: "w_400,h_300,c_pad|w_260,h_200,c_crop", public_id: "sample_image", timestamp: "1315060510" }, "abcd")).toBe(
      "bfd09f95f331f558cbd1320e67aa8d488770583e",
    );
  });
});
