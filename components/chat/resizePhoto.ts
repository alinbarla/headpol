import { fitWithin, JPEG_QUALITY, MAX_PHOTO_BYTES, MAX_PHOTO_SIDE, MAX_PICK_BYTES } from "@/lib/chat/photo";

export class PhotoPickError extends Error {
  constructor(public reason: "type" | "big" | "decode") {
    super(reason);
  }
}

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };

async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      // "from-image" applies the EXIF rotation, so the picture stays upright
      // once the metadata is gone.
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Fall through to an <img> element.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => undefined };
  } catch {
    throw new PhotoPickError("decode");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/**
 * Redraws the picture on a canvas (max 1600 px on the long side) and exports
 * a JPEG. A canvas export carries no EXIF, so the location and camera data in
 * the original never leave the phone. The original file is never uploaded.
 */
export async function resizePhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new PhotoPickError("type");
  if (file.size > MAX_PICK_BYTES) throw new PhotoPickError("big");
  const decoded = await decode(file);
  try {
    for (const [side, quality] of [
      [MAX_PHOTO_SIDE, JPEG_QUALITY],
      [MAX_PHOTO_SIDE, 0.65],
      [1200, 0.65],
    ] as const) {
      const size = fitWithin(decoded.width, decoded.height, side);
      if (!size.width) throw new PhotoPickError("decode");
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext("2d");
      if (!context) throw new PhotoPickError("decode");
      context.fillStyle = "#ffffff"; // a transparent PNG would turn black in a JPEG
      context.fillRect(0, 0, size.width, size.height);
      context.drawImage(decoded.source, 0, 0, size.width, size.height);
      const blob = await toJpeg(canvas, quality);
      if (blob && blob.size <= MAX_PHOTO_BYTES) return blob;
    }
    throw new PhotoPickError("big");
  } finally {
    decoded.close();
  }
}
