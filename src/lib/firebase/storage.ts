const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return "Only JPG, PNG, and WebP images are allowed.";
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return "Image must be smaller than 5 MB.";
  }
  return null;
}

async function compressImageToBlob(
  file: File
): Promise<{ blob: Blob; dataUrlFallback: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });

  const compressedDataUrl = await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 960;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });

  const res = await fetch(compressedDataUrl);
  const blob = await res.blob();
  return { blob, dataUrlFallback: compressedDataUrl };
}

/**
 * Compresses an image in the browser and uploads it to Firebase Storage via
 * the authenticated `/api/media/upload` endpoint. Falls back to a compact
 * JPEG data URL only when Firebase Storage is not configured on the server.
 */
export async function uploadIssuePhoto(
  file: File,
  folder: "before" | "after",
  onProgress?: (percent: number) => void,
  options?: { issueId?: string }
): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  onProgress?.(20);
  const { blob } = await compressImageToBlob(file);
  onProgress?.(55);

  const formData = new FormData();
  formData.append("file", blob, "photo.jpg");

  if (options?.issueId) {
    formData.append("imageType", folder);
    formData.append("issueId", options.issueId);
  } else {
    formData.append("imageType", "draft");
  }

  const res = await fetch("/api/media/upload", {
    method: "POST",
    body: formData,
  });

  const data = await res.json().catch(() => null);
  if (res.status === 503 && data?.code === "storage_not_configured") {
    throw new Error(
      "Cloud image storage is currently unavailable. Your selected photo has been kept so you can retry."
    );
  }

  if (!res.ok || !data?.success || !data?.url) {
    throw new Error(
      data?.error ||
        "Failed to upload image. Your selected photo has been kept so you can retry."
    );
  }

  onProgress?.(100);
  return String(data.url);
}
