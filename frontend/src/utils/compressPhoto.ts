import { PHOTO_RULES } from "../config";

// High, because the server compresses the photo again and does the real saving.
const QUALITY = 0.9;

function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

// Shrinks a photo before it's uploaded. Drawing it also turns it upright.
export async function compressPhoto(file: File): Promise<Blob> {
  if (file.size > PHOTO_RULES.maxFileBytes) {
    throw new Error(`Photos can be at most ${PHOTO_RULES.maxFileBytes / 1024 / 1024} MB.`);
  }

  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error("This file can't be read. Use a JPEG, PNG or WebP photo.");
  }

  const scale = Math.min(1, PHOTO_RULES.maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Your browser couldn't prepare this photo.");
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  let blob = await encode(canvas, "image/webp");
  if (blob?.type !== "image/webp") {
    // Safari can't encode WebP and returns a much larger PNG without saying so. JPEG has
    // no transparency, so put white behind the photo first.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    blob = await encode(canvas, "image/jpeg");
  }
  if (!blob) {
    throw new Error("Your browser couldn't prepare this photo.");
  }
  if (blob.size > PHOTO_RULES.maxUploadBytes) {
    throw new Error("This photo is too big, even after shrinking it.");
  }
  return blob;
}
