/** @type {import('next').NextConfig} */
const nextConfig = {
  // Mock photos are inline data URIs or external URLs; skip the optimizer so the browser loads them directly.
  images: { unoptimized: true },
  // Listing photos are downsized in the browser and sent with the form until the backend offers a file-upload endpoint.
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
    // Keep pages already visited in the browser's router cache, so going back to a CRM page (or to a filter seen a
    // moment ago) is instant instead of a new round trip. Server actions call revalidatePath, which empties this cache,
    // and the CRM's LiveUpdates still refreshes the current page every 30 s.
    staleTimes: { dynamic: 30, static: 180 },
  },
};

export default nextConfig;
