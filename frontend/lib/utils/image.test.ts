import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { processImage } from './image';

// jsdom neither decodes images nor rasterises canvases, so Image, the 2D context and
// toBlob are faked: tests set the "decoded" size and inspect what gets drawn/encoded.
let nextImage: { width: number; height: number; fail?: boolean };
let ctx: { fillRect: ReturnType<typeof vi.fn<(...args: number[]) => void>>; drawImage: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>; fillStyle: string };
let toBlob: ReturnType<typeof vi.fn<(cb: BlobCallback, type?: string, quality?: unknown) => void>>;
let lastCanvas: HTMLCanvasElement;

class FakeImage {
  width = 0;
  height = 0;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_url: string) {
    queueMicrotask(() => {
      if (nextImage.fail) return this.onerror?.();
      this.width = nextImage.width;
      this.height = nextImage.height;
      this.onload?.();
    });
  }
}

const file = (type = 'image/jpeg', name = 'photo.final.jpeg') => new File(['x'], name, { type });

describe('processImage', () => {
  beforeEach(() => {
    vi.stubGlobal('Image', FakeImage);
    URL.createObjectURL = vi.fn(() => 'blob:fake');
    URL.revokeObjectURL = vi.fn();
    ctx = { fillRect: vi.fn(), drawImage: vi.fn(), fillStyle: '' };
    toBlob = vi.fn((cb: BlobCallback, type?: string) => cb(new Blob(['out'], { type })));
    const captureCanvas = (canvas: HTMLCanvasElement) => {
      lastCanvas = canvas;
      return ctx as unknown as CanvasRenderingContext2D;
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
      return captureCanvas(this);
    } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, cb, type, quality) {
      toBlob(cb, type, quality);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('keeps an image within limits at its size and encodes it as WebP with a renamed extension', async () => {
    nextImage = { width: 1200, height: 800 };

    const out = await processImage(file());

    expect(lastCanvas.width).toBe(1200);
    expect(lastCanvas.height).toBe(800);
    expect(out.type).toBe('image/webp');
    expect(out.name).toBe('photo.final.webp');
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.85);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake');
  });

  it.each([
    [{ width: 4000, height: 2000 }, 1920, 960],
    [{ width: 1500, height: 3000 }, 960, 1920],
  ])('scales the longest edge of %j down to maxWidth', async (size, width, height) => {
    nextImage = size;

    await processImage(file());

    expect([lastCanvas.width, lastCanvas.height]).toEqual([width, height]);
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, size.width, size.height, 0, 0, width, height);
  });

  it.each([
    { width: 3100, height: 1000 },
    { width: 1000, height: 3100 },
  ])('rejects %j for exceeding the max aspect ratio', async (size) => {
    nextImage = size;

    await expect(processImage(file())).rejects.toThrow('ERR_ASPECT_RATIO');
  });

  it('centre-crops to a square before scaling when cropToSquare is set', async () => {
    nextImage = { width: 1600, height: 1000 };

    await processImage(file(), 500, 3, 0.8, 'image/webp', true);

    expect([lastCanvas.width, lastCanvas.height]).toEqual([500, 500]);
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 300, 0, 1000, 1000, 0, 0, 500, 500);
  });

  it('paints a white background except for PNG output', async () => {
    nextImage = { width: 100, height: 100 };

    await processImage(file(), 1920, 3, 0.85, 'image/png');
    expect(ctx.fillRect).not.toHaveBeenCalled();

    await processImage(file(), 1920, 3, 0.85, 'image/jpeg');
    expect(ctx.fillStyle).toBe('#FFFFFF');
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 100, 100);
  });

  it('"auto" keeps PNG as PNG and turns everything else into JPEG', async () => {
    nextImage = { width: 100, height: 100 };

    expect((await processImage(file('image/png', 'a.png'), 1920, 3, 0.85, 'auto')).type).toBe('image/png');
    expect((await processImage(file('image/heic', 'a.heic'), 1920, 3, 0.85, 'auto')).name).toBe('a.jpg');
  });

  it('labels the output with the type the browser actually produced', async () => {
    nextImage = { width: 100, height: 100 };
    toBlob.mockImplementationOnce((cb: BlobCallback) => cb(new Blob(['out'], { type: 'image/png' })));

    const out = await processImage(file());

    expect(out.type).toBe('image/png');
    expect(out.name).toBe('photo.final.png');
  });

  it('falls back to JPEG when the requested format cannot be encoded', async () => {
    nextImage = { width: 100, height: 100 };
    toBlob.mockImplementationOnce((cb: BlobCallback) => cb(null));

    const out = await processImage(file());

    expect(out.type).toBe('image/jpeg');
    expect(out.name).toBe('photo.final.jpg');
  });

  it('rejects when both the target and the JPEG fallback fail', async () => {
    nextImage = { width: 100, height: 100 };
    toBlob.mockImplementation((cb: BlobCallback) => cb(null));

    await expect(processImage(file())).rejects.toThrow('Canvas to Blob failed');
  });

  it('rejects images that fail to load or report zero size', async () => {
    nextImage = { width: 0, height: 0, fail: true };
    await expect(processImage(file())).rejects.toThrow('Failed to load image');

    nextImage = { width: 0, height: 100 };
    await expect(processImage(file())).rejects.toThrow('Invalid image dimensions');
  });
});
