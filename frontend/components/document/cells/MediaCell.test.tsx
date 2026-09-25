import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MediaCell } from './MediaCell';
import type { MediaItemLike } from '@/components/document/types';

const toast = { error: vi.fn(), success: vi.fn() };
vi.mock('@/hooks/useToast', () => ({ useToast: () => toast }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const INSTAGRAM = 'https://www.instagram.com/reel/C8QwN1dy0qR/?igsh=abc';

function openVideoForm() {
  fireEvent.click(screen.getByText('media_video_link'));
}

async function addVideo(url: string) {
  fireEvent.change(screen.getByPlaceholderText('media_video_placeholder'), { target: { value: url } });
  await act(async () => { fireEvent.click(screen.getByText('media_add_btn')); });
}

const imageFile = () => new File(['x'], 'wall.jpg', { type: 'image/jpeg' });

describe('MediaCell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('video links', () => {
    it('rejects unsupported links without calling the backend', async () => {
      const onVideoUpdate = vi.fn();
      render(<MediaCell isFocused onVideoUpdate={onVideoUpdate} />);
      openVideoForm();

      await addVideo('https://example.com/some-video');

      expect(toast.error).toHaveBeenCalledWith('media_err_video_link');
      expect(onVideoUpdate).not.toHaveBeenCalled();
    });

    it('saves an Instagram reel through the backend and embeds the URL it returns', async () => {
      const onVideoUpdate = vi.fn(async () => ({ video_url: 'https://www.instagram.com/reel/C8QwN1dy0qR/' }));
      const onChange = vi.fn();
      const { container } = render(<MediaCell isFocused onVideoUpdate={onVideoUpdate} onChange={onChange} />);
      openVideoForm();

      await addVideo(INSTAGRAM);

      expect(onVideoUpdate).toHaveBeenCalledWith(INSTAGRAM);
      expect(onChange).toHaveBeenCalledWith({
        item_type: 'media',
        content: { media_type: 'video', video_url: 'https://www.instagram.com/reel/C8QwN1dy0qR/', thumbnail_url: '', duration_seconds: 0 },
      });
      expect(container.querySelector('iframe')!.getAttribute('src')).toBe('https://www.instagram.com/reel/C8QwN1dy0qR/embed/');
    });

    it('keeps the form open and toasts when the backend rejects the link', async () => {
      const onVideoUpdate = vi.fn(async () => { throw new Error('INVALID_YOUTUBE_URL'); });
      const onChange = vi.fn();
      render(<MediaCell isFocused onVideoUpdate={onVideoUpdate} onChange={onChange} />);
      openVideoForm();

      await addVideo('https://youtu.be/dQw4w9WgXcQ');

      expect(toast.error).toHaveBeenCalledWith('media_err_video_save');
      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByPlaceholderText('media_video_placeholder')).toBeTruthy();
    });

    it('blocks clicks on the embedded player while the cell is not focused', () => {
      const initialData: MediaItemLike = {
        item_type: 'media',
        content: { media_type: 'video', video_url: 'https://youtu.be/dQw4w9WgXcQ', thumbnail_url: '', duration_seconds: 0 },
      } as MediaItemLike;
      const { container, rerender } = render(<MediaCell isFocused={false} initialData={initialData} />);
      expect(container.querySelector('iframe')!.className).toContain('pointer-events-none');

      rerender(<MediaCell isFocused initialData={initialData} />);
      expect(container.querySelector('iframe')!.className).not.toContain('pointer-events-none');
    });
  });

  describe('images', () => {
    it('uploads a picked image and shows it', async () => {
      const onMediaUpload = vi.fn(async () => ({ url: 'https://cdn/wall.webp', width: 800, height: 600 }));
      const onChange = vi.fn();
      const { container } = render(<MediaCell isFocused onMediaUpload={onMediaUpload} onChange={onChange} />);

      const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
      await act(async () => { fireEvent.change(input, { target: { files: [imageFile()] } }); });

      expect(onMediaUpload).toHaveBeenCalledWith(expect.any(File));
      expect(container.querySelector('img')!.getAttribute('src')).toBe('https://cdn/wall.webp');
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
        content: expect.objectContaining({ media_type: 'image', url: 'https://cdn/wall.webp' }),
      }));
    });

    it('rejects a dropped non-image file', async () => {
      const onMediaUpload = vi.fn();
      const { container } = render(<MediaCell isFocused onMediaUpload={onMediaUpload} />);
      const dropZone = container.querySelector('.border-dashed')!;

      await act(async () => {
        fireEvent.drop(dropZone, { dataTransfer: { files: [new File(['x'], 'notes.pdf', { type: 'application/pdf' })] } });
      });

      expect(toast.error).toHaveBeenCalledWith('media_err_image_type');
      expect(onMediaUpload).not.toHaveBeenCalled();
    });

    it.each([
      [new Error('ERR_ASPECT_RATIO'), 'err_aspect_ratio'],
      [new Error('network'), 'media_err_image_upload'],
    ])('maps upload failure %s to a toast', async (error, message) => {
      const onMediaUpload = vi.fn(async () => { throw error; });
      const { container } = render(<MediaCell isFocused onMediaUpload={onMediaUpload} />);

      const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
      await act(async () => { fireEvent.change(input, { target: { files: [imageFile()] } }); });

      expect(toast.error).toHaveBeenCalledWith(message);
      expect(container.querySelector('img')).toBeNull();
    });
  });

  it('"change / clear" empties the cell and emits an empty image item', () => {
    const onChange = vi.fn();
    const initialData = {
      item_type: 'media',
      content: { media_type: 'image', url: 'https://cdn/wall.webp', thumbnail_url: null, width: 800, height: 600, alt_text: '' },
    } as MediaItemLike;
    const { container } = render(<MediaCell isFocused initialData={initialData} onChange={onChange} />);

    fireEvent.click(screen.getByText('media_change_clear'));

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('media_upload_img')).toBeTruthy();
    expect(onChange).toHaveBeenCalledWith({
      item_type: 'media',
      content: { media_type: 'image', url: '', thumbnail_url: null, width: 0, height: 0, alt_text: '' },
    });
  });

  it('reports its status to the editor header only when focused', () => {
    const onStatusChange = vi.fn();
    const { rerender } = render(<MediaCell isFocused={false} onStatusChange={onStatusChange} />);
    expect(onStatusChange).not.toHaveBeenCalled();

    rerender(<MediaCell isFocused onStatusChange={onStatusChange} />);
    expect(onStatusChange).toHaveBeenLastCalledWith({ title: 'media_add_title', hint: 'media_add_hint' });

    rerender(<MediaCell isFocused={false} onStatusChange={onStatusChange} />);
    expect(onStatusChange).toHaveBeenLastCalledWith(null);
  });
});
