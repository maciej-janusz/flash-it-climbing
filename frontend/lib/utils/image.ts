// Client-side conversion is a bandwidth optimisation, not a guarantee: canvas.toBlob
// silently falls back to PNG on browsers that cannot encode the requested type, and the
// code below honestly labels whatever it gets back. The backend re-encodes every upload
// to WebP regardless, so a fallback here costs upload bandwidth but never storage.
export const IMAGE_LIMITS = {
  AVATAR: {
    maxWidth: 500,
    maxAspectRatio: 3.0, // Before cropping
    quality: 0.8,
    format: "image/webp" as const,
    cropToSquare: true,
  },
  MEDIA: {
    maxWidth: 1920,
    maxAspectRatio: 3.0,
    quality: 0.85,
    format: "image/webp" as const,
    cropToSquare: false,
  },
  SCHEME: {
    maxWidth: 1920,
    maxAspectRatio: 3.0,
    quality: 0.85,
    format: "image/webp" as const,
    cropToSquare: false,
  }
};

export async function processImage(
  file: File,
  maxWidth = IMAGE_LIMITS.MEDIA.maxWidth,
  maxAspectRatio = IMAGE_LIMITS.MEDIA.maxAspectRatio,
  quality = IMAGE_LIMITS.MEDIA.quality,
  outputType: "image/webp" | "image/jpeg" | "image/png" | "auto" = IMAGE_LIMITS.MEDIA.format,
  cropToSquare = false
): Promise<File> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let width = img.width;
      let height = img.height;

      if (width === 0 || height === 0) {
        reject(new Error("Invalid image dimensions"));
        return;
      }

      let sX = 0, sY = 0, sW = width, sH = height;

      // Reject if aspect ratio exceeds maxAspectRatio instead of cropping
      if (width / height > maxAspectRatio || height / width > maxAspectRatio) {
        reject(new Error("ERR_ASPECT_RATIO"));
        return;
      }

      if (cropToSquare) {
        const size = Math.min(width, height);
        sX += (width - size) / 2;
        sY += (height - size) / 2;
        sW = size;
        sH = size;
        width = size;
        height = size;
      }

      // Limit the longest edge to maxWidth
      if (width > maxWidth || height > maxWidth) {
        if (width > height) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * maxWidth) / height);
          height = maxWidth;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      
      if (!ctx) {
        reject(new Error("Failed to get canvas context"));
        return;
      }

      // Fill white background for JPEG / WebP conversions
      if (outputType !== "image/png") {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
      }

      ctx.drawImage(img, sX, sY, sW, sH, 0, 0, width, height);

      let targetFormat = outputType;
      if (outputType === "auto") {
        targetFormat = file.type === "image/png" ? "image/png" : "image/jpeg";
      }

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            // Fallback to JPEG if target format (e.g. WebP) blob creation fails
            canvas.toBlob(
              (fallbackBlob) => {
                if (!fallbackBlob) {
                  reject(new Error("Canvas to Blob failed"));
                  return;
                }
                const oldName = file.name.replace(/\.[^/.]+$/, "");
                const processedFile = new File([fallbackBlob], `${oldName}.jpg`, {
                  type: "image/jpeg",
                  lastModified: Date.now(),
                });
                resolve(processedFile);
              },
              "image/jpeg",
              quality
            );
            return;
          }

          const actualType = blob.type || targetFormat;
          const ext = actualType === "image/webp" ? ".webp" : actualType === "image/png" ? ".png" : ".jpg";
          const oldName = file.name.replace(/\.[^/.]+$/, "");
          const newFileName = `${oldName}${ext}`;

          const processedFile = new File([blob], newFileName, {
            type: actualType,
            lastModified: Date.now(),
          });
          resolve(processedFile);
        },
        targetFormat,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to load image"));
    };

    img.src = objectUrl;
  });
}
