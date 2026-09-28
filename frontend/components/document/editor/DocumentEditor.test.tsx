import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act, screen, fireEvent } from '@testing-library/react';
import type React from 'react';
import { DocumentEditor, type DocumentEditorConfig } from './DocumentEditor';
import { useToast } from '@/hooks/useToast';
import { ApiError } from '@/lib/api/api';

// --- Module mocks: everything around the editor's own state/save logic is stubbed out. ---

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/i18n/routing', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useToast', () => {
  const toast = { error: vi.fn(), success: vi.fn() };
  return { useToast: () => toast };
});
vi.mock('@/components/providers/AuthContext', () => {
  const auth = {
    user: { id: 'author', is_verified: true, is_superuser: false },
    loading: false,
    refreshUser: vi.fn(async () => auth.user),
    openAuthModal: vi.fn(),
  };
  return { useAuth: () => auth };
});
vi.mock('./EditorHeader', () => ({ EditorHeader: () => null }));
vi.mock('@/components/ui/ConfirmModal', () => ({
  ConfirmModal: ({ isOpen, onConfirm }: { isOpen: boolean; onConfirm: () => void }) => {
    if (isOpen) confirmHandle.current = onConfirm;
    return null;
  },
}));

// Each rendered section registers handles keyed by its id so tests can drive the editor
// the way a cell / drag grip would, without rendering the real cells.
type Partial_ = Record<string, unknown>;
const cells: Record<string, (partial: Partial_) => void> = {};
const grips: Record<string, { down: () => void; move: () => void; up: () => void }> = {};
const removers: Record<string, () => void> = {};
const latestData: Record<string, Record<string, unknown>> = {};
const confirmHandle: { current: (() => void) | null } = { current: null };

vi.mock('./DocumentCellRenderer', () => ({
  DocumentCellRenderer: ({ section, updateSectionData }: {
    section: { id: string; data: { id: string } };
    updateSectionData: (id: string, partial: Partial_) => void;
  }) => {
    cells[section.data.id] = partial => updateSectionData(section.id, partial);
    latestData[section.data.id] = section.data as unknown as Record<string, unknown>;
    return null;
  },
}));

const pointerEvent = { pointerType: 'mouse', button: 0, pointerId: 1, clientX: 0, clientY: 0, currentTarget: { setPointerCapture: () => {} } } as unknown as React.PointerEvent;

vi.mock('./SortableSection', () => ({
  SortableSection: ({ index, refId, children, onPointerDown, onPointerMove, onPointerUp, onRemove, sectionId }: {
    index: number; refId: string; sectionId: string; children: React.ReactNode;
    onPointerDown: (e: React.PointerEvent, index: number) => void;
    onPointerMove: (e: React.PointerEvent) => void;
    onPointerUp: (e: React.PointerEvent) => void;
    onRemove: (e: React.MouseEvent, id: string) => void;
  }) => {
    grips[refId] = {
      down: () => onPointerDown(pointerEvent, index),
      move: () => onPointerMove(pointerEvent),
      up: () => onPointerUp(pointerEvent),
    };
    removers[refId] = () => onRemove({ stopPropagation: () => {} } as React.MouseEvent, sectionId);
    return <div data-drop-index={index} data-ref={refId}>{children}</div>;
  },
}));

// --- Helpers ---

type Item = { id: string; item_type: string; description?: string; holds?: string[] };

function makeConfig() {
  const saveHolds = vi.fn(async (..._args: [string, string, Partial<Item>, AbortSignal?]) => ({}));
  const api = {
    updateName: vi.fn(async () => ({})),
    addSection: vi.fn(async (_id: string, _insertAt: number, data: Item) => data),
    deleteSection: vi.fn(async () => ({})),
    reorderSection: vi.fn(async () => ({})),
    updateText: vi.fn(async (..._args: [string, string, string, AbortSignal?]) => ({})),
    deleteDocument: vi.fn(async () => ({})),
  };
  const config = {
    namespace: 'BetaDocs',
    viewHref: '/beta/doc',
    unauthorizedRedirect: '/',
    deletedRedirect: '/',
    api,
    defaultItemFor: () => ({ item_type: 'desc' }),
    extraFieldSavers: [{ key: 'holds', matches: (p: Partial<Item>) => 'holds' in p, save: saveHolds }],
    deleteDialog: { titleKey: 't', messageKey: 'm', successKey: 's', failKey: 'f' },
  } as unknown as DocumentEditorConfig<Item>;
  return { config, api, saveHolds };
}

// Chosen so ids match the label the editor computes for each item ('S1' is the first
// scheme, 'T1' the first desc, etc.) — purely for test readability. The editor itself
// never assumes any relationship between an item's id and its computed label.
const initialItems: Item[] = [
  { id: 'S1', item_type: 'scheme', holds: [] },
  { id: 'S2', item_type: 'scheme', holds: [] },
  { id: 'T1', item_type: 'desc', description: '' },
  { id: 'T2', item_type: 'desc', description: '' },
];

function deferredItem() {
  let resolve!: (v: Item) => void;
  const promise = new Promise<Item>((res) => { resolve = res; });
  return { promise, resolve };
}

const tick = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('DocumentEditor autosave', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('debounces hold saves per section and sends only the latest value', async () => {
    const { config, saveHolds } = makeConfig();
    render(<DocumentEditor documentId="doc" initialName="Doc" initialItems={initialItems} config={config} />);

    act(() => cells.S1({ holds: ['a'] }));
    act(() => cells.S2({ holds: ['x'] }));
    act(() => cells.S1({ holds: ['a', 'b'] }));
    await tick(1000);

    expect(saveHolds).toHaveBeenCalledTimes(2);
    const calls = saveHolds.mock.calls.map(([, itemId, partial]) => [itemId, partial]);
    expect(calls).toContainEqual(['S1', { holds: ['a', 'b'] }]);
    expect(calls).toContainEqual(['S2', { holds: ['x'] }]);
  });

  it('text edits in two sections within the debounce window are both saved', async () => {
    const { config, api } = makeConfig();
    render(<DocumentEditor documentId="doc" initialName="Doc" initialItems={initialItems} config={config} />);

    act(() => cells.T1({ description: 'first' }));
    await tick(300);
    act(() => cells.T2({ description: 'second' }));
    await tick(1000);

    const calls = api.updateText.mock.calls.map(([, itemId, text]) => [itemId, text]);
    expect(calls).toContainEqual(['T1', 'first']);
    expect(calls).toContainEqual(['T2', 'second']);
  });

  it('a pending hold save still targets the right section when it is moved before the save fires', async () => {
    const { config, api, saveHolds } = makeConfig();
    const { container } = render(<DocumentEditor documentId="doc" initialName="Doc" initialItems={initialItems} config={config} />);

    act(() => cells.S1({ holds: ['a'] }));

    // Move S1 (index 0) to the end (index 3) before the 1s debounce elapses.
    const target = container.querySelector<HTMLElement>('[data-drop-index="3"]')!;
    document.elementFromPoint = vi.fn(() => target);
    act(() => grips.S1.down());
    act(() => grips.S1.move());
    await act(async () => grips.S1.up());

    await tick(1000);
    expect(api.reorderSection).toHaveBeenCalledWith('doc', ['S2', 'T1', 'T2', 'S1']);
    expect(saveHolds).toHaveBeenCalledTimes(1);
    // Addressed by id, not position — the move can't make this land on the wrong section.
    expect(saveHolds.mock.calls[0][1]).toBe('S1');
  });

  it('a pending hold save is dropped when its section is deleted before it fires', async () => {
    const { config, api, saveHolds } = makeConfig();
    render(<DocumentEditor documentId="doc" initialName="Doc" initialItems={initialItems} config={config} />);

    act(() => cells.S1({ holds: ['a'] }));
    act(() => removers.S1());
    await act(async () => { confirmHandle.current!(); });

    await tick(1000);
    expect(api.deleteSection).toHaveBeenCalledWith('doc', 'S1');
    expect(saveHolds).not.toHaveBeenCalled();
  });
});


describe('DocumentEditor structural failures', () => {
  const toast = useToast();
  const network = () => new Error('network');
  const dropped = () => new ApiError('SECTION_NOT_FOUND', 400);
  const refs = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLElement>('[data-drop-index]')).map(el => el.dataset.ref);

  function renderEditor() {
    const { config, api } = makeConfig();
    const utils = render(<DocumentEditor documentId="doc" initialName="Doc" initialItems={initialItems} config={config} />);
    return { ...utils, api };
  }

  async function deleteSection(ref: string) {
    act(() => removers[ref]());
    await act(async () => { confirmHandle.current!(); });
  }

  async function dragToEnd(container: HTMLElement, ref: string) {
    const target = container.querySelector<HTMLElement>('[data-drop-index="3"]')!;
    document.elementFromPoint = vi.fn(() => target);
    act(() => grips[ref].down());
    act(() => grips[ref].move());
    await act(async () => grips[ref].up());
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(toast.error).mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('add', () => {
    const addText = async () => { await act(async () => { fireEvent.click(screen.getByText('btn_text')); }); };

    it('shows the new section with its live-computed label immediately, even while the add is retried', async () => {
      const { container, api } = renderEditor();
      api.addSection
        .mockRejectedValueOnce(network())
        .mockImplementationOnce(async (_id, _order, data) => data);

      await addText();
      // Computed from position, not the server response — appears right away as the 3rd
      // text-type section, and doesn't change once the (retried) add actually lands.
      expect(refs(container)).toEqual(['S1', 'S2', 'T1', 'T2', 'T3']);

      await tick(5000);
      expect(api.addSection).toHaveBeenCalledTimes(2);
      expect(refs(container)).toEqual(['S1', 'S2', 'T1', 'T2', 'T3']);
      expect(toast.error).not.toHaveBeenCalledWith('section_add_failed');
    });

    it('keeps edits made before the add lands and saves them to the new section', async () => {
      const { api } = renderEditor();
      const gate = deferredItem();
      api.addSection.mockImplementationOnce(() => gate.promise);

      const idsBefore = new Set(Object.keys(cells));
      await addText();
      const newId = Object.keys(cells).find(id => !idsBefore.has(id))!;

      act(() => cells[newId]({ description: 'typed early' }));
      await tick(1000);
      expect(api.updateText).not.toHaveBeenCalled(); // held behind the add

      await act(async () => { gate.resolve({ id: newId, item_type: 'desc', description: '' }); });
      await tick(0);

      expect(api.updateText).toHaveBeenCalledWith('doc', newId, 'typed early', expect.anything());
      // The server's empty description must not overwrite what was typed meanwhile.
      expect(latestData[newId]).toMatchObject({ description: 'typed early' });
    });

    it('removes the section again and toasts when the add is rejected', async () => {
      const { container, api } = renderEditor();
      api.addSection.mockRejectedValueOnce(dropped());

      await addText();

      expect(refs(container)).toEqual(['S1', 'S2', 'T1', 'T2']);
      expect(toast.error).toHaveBeenCalledWith('section_add_failed');
    });

    it('disables adding at the 100-section limit', async () => {
      const { config, api } = makeConfig();
      const full: Item[] = Array.from({ length: 100 }, (_, i) => ({ id: `T${i + 1}`, item_type: 'desc', description: '' }));
      render(<DocumentEditor documentId="doc" initialName="Doc" initialItems={full} config={config} />);

      const button = screen.getByText('btn_text').closest('button')!;
      expect(button.disabled).toBe(true);
      expect(button.title).toBe('section_limit_reached');

      await act(async () => { fireEvent.click(button); });
      expect(api.addSection).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('removes the section immediately and keeps it removed while the delete is retried', async () => {
      const { container, api } = renderEditor();
      api.deleteSection.mockRejectedValueOnce(network());

      await deleteSection('S2');
      expect(refs(container)).toEqual(['S1', 'T1', 'T2']);

      await tick(5000);
      expect(api.deleteSection).toHaveBeenCalledTimes(2);
      expect(api.deleteSection).toHaveBeenLastCalledWith('doc', 'S2');
      expect(refs(container)).toEqual(['S1', 'T1', 'T2']);
      expect(toast.error).not.toHaveBeenCalledWith('section_delete_failed');
    });

    it('puts the section back in place and toasts when the delete is rejected', async () => {
      const { container, api } = renderEditor();
      api.deleteSection.mockRejectedValueOnce(dropped());

      await deleteSection('S2');

      expect(refs(container)).toEqual(['S1', 'S2', 'T1', 'T2']);
      expect(toast.error).toHaveBeenCalledWith('section_delete_failed');
    });

    it('leaves the UI as is on a conflict, which is reported by the conflict toast', async () => {
      const { container, api } = renderEditor();
      api.deleteSection.mockRejectedValueOnce(new ApiError('DOCUMENT_VERSION_CONFLICT', 409));

      await deleteSection('S2');

      expect(refs(container)).toEqual(['S1', 'T1', 'T2']);
      expect(toast.error).toHaveBeenCalledWith('content_save_conflict');
      expect(toast.error).not.toHaveBeenCalledWith('section_delete_failed');
    });
  });

  describe('reorder', () => {
    it('keeps the new order while the reorder is retried', async () => {
      const { container, api } = renderEditor();
      api.reorderSection.mockRejectedValueOnce(network());

      await dragToEnd(container, 'S1');
      await tick(5000);

      expect(api.reorderSection).toHaveBeenCalledTimes(2);
      // Ids reordered to [S2, T1, T2, S1], but labels are computed by position among
      // same-type siblings, so the now-first scheme section reads "S1" regardless of
      // which underlying item it is — this is the reorder-relabeling the feature exists for.
      expect(refs(container)).toEqual(['S1', 'T1', 'T2', 'S2']);
      expect(toast.error).not.toHaveBeenCalledWith('section_reorder_failed');
    });

    it('restores the previous order and toasts when the reorder is rejected', async () => {
      const { container, api } = renderEditor();
      api.reorderSection.mockRejectedValueOnce(dropped());

      await dragToEnd(container, 'S1');

      expect(refs(container)).toEqual(['S1', 'S2', 'T1', 'T2']);
      expect(toast.error).toHaveBeenCalledWith('section_reorder_failed');
    });
  });
});
