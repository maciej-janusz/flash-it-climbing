export async function processImage(
  file: File,
  maxWidth = 1920,
  maxAspectRatio = 5.0,
  quality = 0.85,
  outputType: "image/webp" | "image/jpeg" | "image/png" | "auto" = "image/webp"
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

        const aspectRatio = Math.max(width / height, height / width);
        if (aspectRatio > maxAspectRatio) {
          reject(new Error(`Zbyt szeroki lub wysoki obraz. Maksymalna proporcja to ${maxAspectRatio}:1`));
          return;
        }

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        
        if (!ctx) {
          reject(new Error("Failed to get canvas context"));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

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
