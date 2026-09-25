import { describe, it, expect, vi, afterEach } from 'vitest';
import { slugify, toExportableImageUrl, sliceCanvas } from './pdfExport';

describe('slugify', () => {
  it.each([
    ['Marie-Rose 6A', 'marie-rose-6a'],
    ['Zażółć gęślą jaźń', 'zazolc-gesla-jazn'],
    ['  --Beta!! (v2)--  ', 'beta-v2'],
    ['Café Crème', 'cafe-creme'],
    ['Wielki Łuk', 'wielki-luk'],
  ])('%j -> %j', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('falls back to "document" when nothing usable is left', () => {
    expect(slugify('')).toBe('document');
    expect(slugify('!!!')).toBe('document');
  });
});

describe('toExportableImageUrl', () => {
  // jsdom serves the page from http://localhost:3000 (vitest default origin).
  const origin = window.location.origin;

  it('leaves same-origin and relative URLs untouched', () => {
    expect(toExportableImageUrl(`${origin}/media/a.webp`)).toBe(`${origin}/media/a.webp`);
    expect(toExportableImageUrl('/media/a.webp')).toBe('/media/a.webp');
  });

  it('routes cross-origin URLs through /media-proxy, keeping path and query', () => {
    expect(toExportableImageUrl('http://localhost:9000/flashit/betas/a.webp?v=2'))
      .toBe(`${origin}/media-proxy/flashit/betas/a.webp?v=2`);
  });
});

describe('sliceCanvas', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('copies the requested horizontal strip into a new canvas', () => {
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
    const source = document.createElement('canvas');
    source.width = 800;
    source.height = 3000;

    const strip = sliceCanvas(source, 1200, 500);

    expect(strip.width).toBe(800);
    expect(strip.height).toBe(500);
    expect(drawImage).toHaveBeenCalledWith(source, 0, 1200, 800, 500, 0, 0, 800, 500);
  });

  it('throws when a 2D context is unavailable', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(() => sliceCanvas(document.createElement('canvas'), 0, 10)).toThrow('Canvas 2D context unavailable');
  });
});
