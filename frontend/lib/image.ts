export async function processImage(
  file: File,
  maxWidth = 1920,
  maxAspectRatio = 5.0,
  quality = 0.8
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

        // Match backend logic: only resize if width exceeds maxWidth
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        // If no resizing needed, and we just want to compress, or we keep original
        // For simplicity, we draw to canvas to ensure orientation and compression
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        
        if (!ctx) {
          reject(new Error("Failed to get canvas context"));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Try to keep original type (e.g. image/png), fallback to jpeg
        const outType = file.type === "image/png" ? "image/png" : "image/jpeg";

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("Canvas to Blob failed"));
              return;
            }
            const processedFile = new File([blob], file.name, {
              type: outType,
              lastModified: Date.now(),
            });
            resolve(processedFile);
          },
          outType,
          quality
        );
      };
      img.onerror = (error) => reject(new Error("Failed to load image"));
    };
    reader.onerror = (error) => reject(new Error("Failed to read file"));
  });
}
