import { MAX_PHOTO_BYTES } from "../applications/schema";

// Ask iOS to return a JPEG rather than an original HEIC camera file.
export const CAMERA_PHOTO_ACCEPT = "image/jpeg";
export const LIBRARY_PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
export const MAX_SOURCE_PHOTO_BYTES = 40 * 1024 * 1024;

const photoTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const typesByExtension: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif",
};

export function sourcePhotoType(file: Pick<File, "type" | "name">): string | null {
  const mime = file.type.trim().toLowerCase();
  if (photoTypes.has(mime)) return mime;
  if (mime === "image/jpg" || mime === "image/pjpeg") return "image/jpeg";
  if (mime && mime !== "application/octet-stream") return null;
  return typesByExtension[file.name.split(".").at(-1)?.toLowerCase() ?? ""] ?? null;
}

export async function normalizePhotoInBrowser(file: File): Promise<File> {
  const mediaType = sourcePhotoType(file);
  if (!mediaType) throw new Error("Kies een JPEG-, PNG-, WebP- of HEIC-foto.");
  if (file.size < 1 || file.size > MAX_SOURCE_PHOTO_BYTES) {
    throw new Error("Kies een foto van maximaal 40 MB. Grote foto’s worden automatisch verkleind.");
  }

  let source: File;
  try {
    // Materialize the temporary camera file before its input can be reset.
    source = new File([await file.arrayBuffer()], file.name, { type: mediaType, lastModified: file.lastModified });
  } catch {
    throw new Error("Deze foto kon niet worden ingelezen. Maak de foto opnieuw of kies hem uit je foto’s.");
  }

  const objectUrl = URL.createObjectURL(source);
  const image = new window.Image();
  let timer: number | undefined;
  try {
    // Use the same native decoder as Safari's image preview, including orientation.
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("photo_decode_failed"));
      timer = window.setTimeout(() => reject(new Error("photo_decode_timeout")), 30_000);
      image.src = objectUrl;
    });
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("photo_decode_failed");
    window.clearTimeout(timer);

    return await encodePhoto(image, image.naturalWidth, image.naturalHeight, file.name, file.lastModified);
  } catch {
    throw new Error("Deze foto kon niet worden verwerkt. Maak een nieuwe foto of kies een JPEG-, PNG- of WebP-foto.");
  } finally {
    window.clearTimeout(timer);
    image.onload = null;
    image.onerror = null;
    image.src = "";
    URL.revokeObjectURL(objectUrl);
  }
}

/** Draw only the video frame. The camera controls and illustration are separate DOM elements. */
export function captureCameraFrame(video: HTMLVideoElement, name: string) {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight || video.paused) {
    throw new Error("camera_not_ready");
  }
  return encodePhoto(video, video.videoWidth, video.videoHeight, name, Date.now());
}

async function encodePhoto(source: HTMLVideoElement | HTMLImageElement, width: number, height: number, name: string, lastModified: number) {
  const scale = Math.min(1, 2400 / width, 2400 / height);
  const canvas = document.createElement("canvas");
  try {
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("photo_canvas_unavailable");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (!blob?.size || blob.type !== "image/jpeg" || blob.size > MAX_PHOTO_BYTES) {
      throw new Error("photo_encoding_failed");
    }
    return new File([blob], name.replace(/\.[^.]+$/, "") + ".jpg", { type: blob.type, lastModified });
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
