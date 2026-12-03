import cloudinary from "../config/cloudinary";

function extractPublicId(url: string): string | null {
  try {
    const segments = new URL(url).pathname.split("/").filter(Boolean);
    const versionIndex = segments.findIndex((segment) => /^v\d+$/.test(segment));
    if (versionIndex === -1) return null;
    return segments.slice(versionIndex + 1).join("/");
  } catch {
    return null;
  }
}

/**
 * Generates a short-lived signed Cloudinary delivery URL for an authenticated asset.
 * Returns the original value unchanged if the URL is null or cannot be parsed.
 */
export function signCloudinaryAssetUrl(
  storedUrl: string | null | undefined,
  ttlSeconds = 60 * 15
): string | null {
  if (!storedUrl) return null;
  const publicId = extractPublicId(storedUrl);
  if (!publicId) return storedUrl;

  try {
    return cloudinary.url(publicId, {
      type: "authenticated",
      sign_url: true,
      expires_at: Math.round(Date.now() / 1000) + ttlSeconds,
      resource_type: "image",
    });
  } catch {
    return storedUrl;
  }
}
