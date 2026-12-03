import cloudinary from "../config/cloudinary";

function parseCloudinaryAsset(url: string): { publicId: string; resourceType: string } | null {
  try {
    const segments = new URL(url).pathname.split("/").filter(Boolean);
    const versionIndex = segments.findIndex((segment) => /^v\d+$/.test(segment));
    if (versionIndex === -1) return null;
    const resourceType = segments[1] || "image";
    return {
      publicId: segments.slice(versionIndex + 1).join("/"),
      resourceType,
    };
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
  const parsed = parseCloudinaryAsset(storedUrl);
  if (!parsed) return storedUrl;

  try {
    return cloudinary.url(parsed.publicId, {
      type: "authenticated",
      sign_url: true,
      expires_at: Math.round(Date.now() / 1000) + ttlSeconds,
      resource_type: parsed.resourceType === "raw" ? "raw" : "image",
    });
  } catch {
    return storedUrl;
  }
}

/**
 * Validates that a Cloudinary URL belongs to this account, is an authenticated
 * asset, and resides under the expected folder path.
 */
export function validateCloudinaryAssetUrl(
  url: string,
  expectedFolder: string,
  allowedResourceTypes: readonly string[] = ["image", "raw"]
): boolean {
  const cloudName = cloudinary.config().cloud_name;
  if (!cloudName) return false;

  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "res.cloudinary.com") return false;

    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments[0] !== cloudName) return false;
    if (!allowedResourceTypes.includes(segments[1])) return false;
    if (segments[2] !== "authenticated") return false;

    const remainingPath = segments.slice(3).join("/");
    return remainingPath.includes(expectedFolder);
  } catch {
    return false;
  }
}
