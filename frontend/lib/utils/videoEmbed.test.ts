import { describe, it, expect } from 'vitest';
import { parseVideoUrl } from './videoEmbed';

describe('parseVideoUrl', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?t=10', 'https://www.youtube.com/embed/dQw4w9WgXcQ'],
    ['https://vimeo.com/76979871', 'https://player.vimeo.com/video/76979871'],
  ])('embeds landscape video %s', (url, embedUrl) => {
    expect(parseVideoUrl(url)).toMatchObject({ embedUrl, orientation: 'landscape' });
  });

  it.each([
    ['https://www.instagram.com/reel/C8QwN1dy0qR/', 'https://www.instagram.com/reel/C8QwN1dy0qR/embed/'],
    ['https://www.instagram.com/reel/C8QwN1dy0qR/?igsh=MWx0bG9k', 'https://www.instagram.com/reel/C8QwN1dy0qR/embed/'],
    ['https://instagram.com/reels/C8QwN1dy0qR', 'https://www.instagram.com/reel/C8QwN1dy0qR/embed/'],
    ['https://m.instagram.com/p/C8Qw-N1_y0q/', 'https://www.instagram.com/p/C8Qw-N1_y0q/embed/'],
    ['https://www.instagram.com/some.climber/reel/C8QwN1dy0qR/', 'https://www.instagram.com/reel/C8QwN1dy0qR/embed/'],
    ['  https://www.instagram.com/p/C8QwN1dy0qR/  ', 'https://www.instagram.com/p/C8QwN1dy0qR/embed/'],
  ])('embeds Instagram %s', (url, embedUrl) => {
    expect(parseVideoUrl(url)).toEqual({ provider: 'instagram', embedUrl, orientation: 'portrait' });
  });

  it.each([
    'https://www.instagram.com/some.climber/',
    'https://www.instagram.com/stories/some.climber/123/',
    'https://evil.com/reel/C8QwN1dy0qR/',
    'https://example.com/video',
    'not a url',
  ])('rejects %s', (url) => {
    expect(parseVideoUrl(url)).toBeNull();
  });
});
