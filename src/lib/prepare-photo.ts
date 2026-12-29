import { MAX_CHOSEN_IMAGE_BYTES, requestImageError } from "./request-images";

/** As large as the app keeps clients' photos, so a stylist can zoom in on the hair. */
const MAX_SIDE = 3200;
/** The second is for the rare photo that's still too large to send. */
const QUALITIES = [0.85, 0.7];

/**
 * Gets a photo ready to send: a JPG no larger than a stylist needs, turned the right way up. It's
 * drawn again, so what the camera wrote in the file, such as where it was taken, isn't sent.
 */
export async function prepareRequestImage(
  chosen: File,
): Promise<{ file: File; error?: undefined } | { file?: undefined; error: string }> {
  const problem = requestImageError(chosen, MAX_CHOSEN_IMAGE_BYTES);
  if (problem) return { error: problem };

  let file = chosen;
  try {
    for (const quality of QUALITIES) {
      file = (await redraw(chosen, quality)) ?? chosen;
      if (!requestImageError(file)) break;
    }
  } catch {
    return { error: "This photo couldn’t be opened. Choose another one." };
  }
  const error = requestImageError(file);
  return error ? { error } : { file };
}

/** Null when this browser doesn't let pages read what they draw. Throws if it isn't a photo. */
async function redraw(photo: File, quality: number): Promise<File | null> {
  const url = URL.createObjectURL(photo);
  const canvas = document.createElement("canvas");
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) return null;
    // A JPG has no clear parts, and would show them in black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Some privacy settings hand back noise in place of the picture.
    if (context.getImageData(0, 0, 1, 1).data.some((value) => value !== 255)) return null;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (blob?.type !== "image/jpeg") return null;
    // Under the name they know it by. Only its type matters from here.
    return new File([blob], photo.name, { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
    // Safari holds on to a canvas's memory until it's resized.
    canvas.width = canvas.height = 0;
  }
}
