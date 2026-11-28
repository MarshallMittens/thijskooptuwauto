import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_SOURCE_PHOTO_BYTES, normalizePhotoInBrowser, sourcePhotoType } from "./browser-image";

describe("camera photo processing", () => {
  let decodeFails: boolean;
  let encoded: Blob | null;
  let snapshot: Blob | undefined;
  const drawImage = vi.fn();
  const revokeObjectURL = vi.fn();

  beforeEach(() => {
    decodeFails = false;
    encoded = new Blob([new Uint8Array([255, 216, 255, 217])], { type: "image/jpeg" });
    snapshot = undefined;
    drawImage.mockClear();
    revokeObjectURL.mockClear();
    class NativeImage {
      naturalWidth = 4000;
      naturalHeight = 3000;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(value: string) {
        if (value) queueMicrotask(() => { if (decodeFails) this.onerror?.(); else this.onload?.(); });
      }
    }
    vi.stubGlobal("window", { Image: NativeImage, setTimeout, clearTimeout });
    vi.stubGlobal("document", {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({ fillStyle: "", fillRect: vi.fn(), drawImage }),
        toBlob: (callback: (blob: Blob | null) => void) => callback(encoded),
      }),
    });
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => { snapshot = blob as Blob; return "blob:camera-test"; });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(revokeObjectURL);
  });

  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it("copies camera bytes into memory and returns a resized JPEG before reset", async () => {
    const original = new File([new Uint8Array([1, 2, 3])], "IMG_1234.HEIC", { type: "image/heic", lastModified: 1234 });
    const result = await normalizePhotoInBrowser(original);
    expect(snapshot).not.toBe(original);
    expect(await snapshot!.arrayBuffer()).toEqual(await original.arrayBuffer());
    expect(result.name).toBe("IMG_1234.jpg");
    expect(result.type).toBe("image/jpeg");
    expect(result.lastModified).toBe(1234);
    expect([...new Uint8Array(await result.arrayBuffer())]).toEqual([255, 216, 255, 217]);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 2400, 1800);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:camera-test");
  });

  it("accepts a valid photo extension when iOS omits its MIME type", async () => {
    const result = await normalizePhotoInBrowser(new File(["camera bytes"], "IMG_0001.JPG"));
    expect(snapshot!.type).toBe("image/jpeg");
    expect(result.name).toBe("IMG_0001.jpg");
  });

  it("does not override an explicit unsupported content type with the extension", async () => {
    expect(sourcePhotoType({ name: "photo.jpg", type: "text/plain" })).toBeNull();
    expect(sourcePhotoType({ name: "photo.svg", type: "" })).toBeNull();
    await expect(normalizePhotoInBrowser(new File(["text"], "photo.jpg", { type: "text/plain" }))).rejects.toThrow("Kies een JPEG");
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("handles camera MIME aliases and untyped Files app photos", () => {
    expect(sourcePhotoType({ name: "image", type: "image/jpg" })).toBe("image/jpeg");
    expect(sourcePhotoType({ name: "photo.HEIF", type: "application/octet-stream" })).toBe("image/heif");
  });

  it("shrinks a camera original over 10 MB instead of rejecting it before processing", async () => {
    const result = await normalizePhotoInBrowser(new File([new Uint8Array(11 * 1024 * 1024)], "camera.jpg", { type: "image/jpeg" }));
    expect(result.size).toBe(4);
    expect(result.type).toBe("image/jpeg");
  });

  it("bounds local input size without reading oversized or empty files", async () => {
    const large = new File(["x"], "large.jpg", { type: "image/jpeg" });
    Object.defineProperty(large, "size", { value: MAX_SOURCE_PHOTO_BYTES + 1 });
    const read = vi.spyOn(large, "arrayBuffer");
    await expect(normalizePhotoInBrowser(large)).rejects.toThrow("maximaal 40 MB");
    expect(read).not.toHaveBeenCalled();
    await expect(normalizePhotoInBrowser(new File([], "empty.jpg", { type: "image/jpeg" }))).rejects.toThrow("maximaal 40 MB");
  });

  it("reports an unreadable temporary camera file immediately", async () => {
    const original = new File(["bytes"], "camera.jpg", { type: "image/jpeg" });
    vi.spyOn(original, "arrayBuffer").mockRejectedValue(new Error("NotReadableError"));
    await expect(normalizePhotoInBrowser(original)).rejects.toThrow("kon niet worden ingelezen");
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("surfaces failed HEIC decoding and releases the object URL", async () => {
    decodeFails = true;
    await expect(normalizePhotoInBrowser(new File(["invalid"], "photo.heic", { type: "image/heic" }))).rejects.toThrow("kon niet worden verwerkt");
    expect(revokeObjectURL).toHaveBeenCalledOnce();
    expect(drawImage).not.toHaveBeenCalled();
  });

  it("does not store a file if the browser cannot encode its JPEG", async () => {
    encoded = null;
    await expect(normalizePhotoInBrowser(new File(["bytes"], "photo.jpg", { type: "image/jpeg" }))).rejects.toThrow("kon niet worden verwerkt");
    expect(revokeObjectURL).toHaveBeenCalledOnce();
  });
});
