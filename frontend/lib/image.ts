export const IMAGE_LIMITS = {
  AVATAR: {
    maxWidth: 500,
    maxAspectRatio: 5.0, // Before cropping
    quality: 0.8,
    format: "image/webp" as const,
    cropToSquare: true,
  },
  MEDIA: {
    maxWidth: 1920,
    maxAspectRatio: 5.0,
    quality: 0.85,
    format: "image/webp" as const,
    cropToSquare: false,
  },
  SCHEME: {
    maxWidth: 1920,
    maxAspectRatio: 5.0,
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
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width === 0 || height === 0) {
          reject(new Error("Invalid image dimensions"));
          return;
        }

        const originalAspectRatio = Math.max(width / height, height / width);
        if (originalAspectRatio > maxAspectRatio) {
          reject(new Error(`Invalid aspect ratio. Max: ${maxAspectRatio}:1`));
          return;
        }

        let sX = 0, sY = 0, sW = width, sH = height;
        if (cropToSquare) {
          const size = Math.min(width, height);
          sX = (width - size) / 2;
          sY = (height - size) / 2;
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

        ctx.drawImage(img, sX, sY, sW, sH, 0, 0, width, height);

        let finalType = outputType;
        if (outputType === "auto") {
          finalType = file.type === "image/png" ? "image/png" : "image/jpeg";
        }
        
        // Generate new filename with correct extension
        const ext = finalType === "image/webp" ? ".webp" : finalType === "image/png" ? ".png" : ".jpg";
        const oldName = file.name.replace(/\.[^/.]+$/, "");
        const newFileName = `${oldName}${ext}`;

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("Canvas to Blob failed"));
              return;
            }
            const processedFile = new File([blob], newFileName, {
              type: finalType,
              lastModified: Date.now(),
            });
            resolve(processedFile);
          },
          finalType,
          quality
        );
      };
      img.onerror = (error) => reject(new Error("Failed to load image"));
    };
    reader.onerror = (error) => reject(new Error("Failed to read file"));
  });
}
