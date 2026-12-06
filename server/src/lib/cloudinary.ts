import { createHash } from "node:crypto";
import { config } from "../config.js";
import { ApiError } from "./http.js";

const DATA_URL_PATTERN = /^data:(image\/(?:png|jpe?g|webp|avif));base64,([a-z0-9+/=]+)$/i;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

interface CloudinaryUploadResponse {
  secure_url?: string;
  public_id?: string;
  width?: number;
  height?: number;
  error?: { message?: string };
}

export interface UploadedImage {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    config.cloudinaryCloudName && config.cloudinaryApiKey && config.cloudinaryApiSecret,
  );
}

function signParams(params: Record<string, string | number>): string {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(`${payload}${config.cloudinaryApiSecret}`).digest("hex");
}

function extensionFor(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/avif") return "avif";
  return "jpg";
}

export async function uploadProductImage(dataUrl: string): Promise<UploadedImage> {
  if (!isCloudinaryConfigured()) {
    throw new ApiError(
      503,
      "Image uploads are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.",
      "uploads_unconfigured",
    );
  }

  const match = DATA_URL_PATTERN.exec(dataUrl.trim());
  if (!match) {
    throw new ApiError(400, "Upload a PNG, JPG, WEBP, or AVIF image", "invalid_image");
  }

  const mime = match[1]!.toLowerCase();
  const buffer = Buffer.from(match[2]!, "base64");
  if (buffer.length === 0) {
    throw new ApiError(400, "The uploaded image is empty", "invalid_image");
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new ApiError(413, "Images must be 8 MB or smaller", "image_too_large");
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = config.cloudinaryFolder;
  const signature = signParams({ folder, timestamp });

  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(buffer)], { type: mime }),
    `product.${extensionFor(mime)}`,
  );
  form.append("api_key", config.cloudinaryApiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudinaryCloudName)}/image/upload`,
      { method: "POST", body: form },
    );
  } catch {
    throw new ApiError(
      502,
      "Could not reach Cloudinary. Check your network and credentials.",
      "upload_failed",
    );
  }

  const payload = (await response.json().catch(() => null)) as CloudinaryUploadResponse | null;
  if (!response.ok || !payload?.secure_url || !payload.public_id) {
    throw new ApiError(
      502,
      payload?.error?.message ?? `Cloudinary upload failed with status ${response.status}`,
      "upload_failed",
    );
  }

  return {
    url: payload.secure_url,
    publicId: payload.public_id,
    width: payload.width,
    height: payload.height,
  };
}

export async function deleteProductImage(publicId: string): Promise<void> {
  if (!publicId || !isCloudinaryConfigured()) return;

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signParams({ invalidate: "true", public_id: publicId, timestamp });

  const form = new FormData();
  form.append("public_id", publicId);
  form.append("invalidate", "true");
  form.append("api_key", config.cloudinaryApiKey);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);

  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudinaryCloudName)}/image/destroy`,
      { method: "POST", body: form },
    );
  } catch {
    throw new ApiError(502, "Could not reach Cloudinary to delete the image", "delete_failed");
  }

  const payload = (await response.json().catch(() => null)) as {
    result?: string;
    error?: { message?: string };
  } | null;

  if (!response.ok) {
    throw new ApiError(
      502,
      payload?.error?.message ?? `Cloudinary delete failed with status ${response.status}`,
      "delete_failed",
    );
  }
  if (payload?.result && payload.result !== "ok" && payload.result !== "not found") {
    throw new ApiError(502, `Cloudinary delete returned "${payload.result}"`, "delete_failed");
  }
}
