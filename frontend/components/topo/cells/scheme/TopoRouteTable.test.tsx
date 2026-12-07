import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { useState } from 'react';
import { TopoRouteTable } from './TopoRouteTable';
import type { TopoLine, TopoScheme } from '@/types/topo';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key, useLocale: () => 'en' }));
vi.mock('@/components/ui/Toast', () => ({ showToast: vi.fn() }));
vi.mock('@/components/ui/ConfirmModal', () => ({
  ConfirmModal: ({ isOpen, onConfirm }: { isOpen: boolean; onConfirm: () => void }) =>
    isOpen ? <button onClick={onConfirm}>confirm-remove</button> : null,
}));
vi.mock('@/lib/api/routebaseApi', () => ({ routebaseApi: { getRoutesByCrag: vi.fn(), createRoute: vi.fn() } }));
vi.mock('@/lib/api/topoApi', () => ({ topoApi: { updateSchemeLines: vi.fn(), updateSchemeLineMetadata: vi.fn() } }));
vi.mock('@/lib/api/metadataApi', () => ({ metadataApi: { getTags: vi.fn() } }));

import { showToast } from '@/components/ui/Toast';
import { routebaseApi } from '@/lib/api/routebaseApi';
import { topoApi } from '@/lib/api/topoApi';
import { metadataApi } from '@/lib/api/metadataApi';

const routes = [
  { id: 'r1', name: 'Marie-Rose', grade: '6a', type: 'lead', crag_id: 'c1', crag_name: 'Jura' },
  { id: 'r2', name: 'Pilar', grade: '7a', type: 'lead', crag_id: 'c1', crag_name: 'Jura' },
  { id: 'r3', name: 'Rysa', grade: '5c', type: 'lead', crag_id: 'c1', crag_name: 'Jura' },
];

const line = (id: string, routeId: string, number: number): TopoLine => ({
  id,
  route_id: routeId,
  number,
  points: [],
  metadata: { length: null, safety: null, formations: [], styles: [], bolts_count: null },
});

const makeScheme = (lines: TopoLine[]): TopoScheme => ({
  item_type: 'scheme', id: 'scheme-1', image_url: 'img', thumbnail_url: null, height: 100, width: 100, lines,
});

// Owns the scheme like TopoSchemeCell does, so optimistic updates and reverts are visible.
function Harness({ initial, onSelectRoute = vi.fn() }: { initial: TopoScheme; onSelectRoute?: (id: string | null) => void }) {
  const [scheme, setScheme] = useState(initial);
  return (
    <TopoRouteTable
      topoId="t1"
      itemId="scheme-1"
      cragId="c1"
      scheme={scheme}
      activeRouteId="l1"
      onSelectRoute={onSelectRoute}
      onSchemeUpdated={setScheme}
      // Pass-through stand-in for the editor's save queue: what reaches it is what the
      // table asked to save, and a rejection is a save the queue gave up on.
      saveField={(_key, run) => run(new AbortController().signal)}
    />
  );
}

async function renderTable(lines: TopoLine[], onSelectRoute?: (id: string | null) => void) {
  const utils = render(<Harness initial={makeScheme(lines)} onSelectRoute={onSelectRoute} />);
  await act(async () => {}); // let the crag routes / tags load
  return utils;
}

const rows = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('tbody tr')).filter(r => r.querySelectorAll('td').length > 1);
const rowSummary = (container: HTMLElement) =>
  rows(container).map(r => `${r.querySelector('td')!.textContent}:${r.querySelectorAll('td')[1].querySelector('span')!.textContent}`);

describe('TopoRouteTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(routebaseApi.getRoutesByCrag).mockResolvedValue(routes as never);
    vi.mocked(metadataApi.getTags).mockResolvedValue([]);
    vi.mocked(topoApi.updateSchemeLines).mockResolvedValue(undefined as never);
    vi.mocked(topoApi.updateSchemeLineMetadata).mockResolvedValue(undefined as never);
  });

  it('lists lines ordered by number with their route names', async () => {
    const { container } = await renderTable([line('l2', 'r2', 2), line('l1', 'r1', 1)]);

    expect(rowSummary(container)).toEqual(['1:Marie-Rose', '2:Pilar']);
  });

  it('adds an existing crag route as the next numbered line', async () => {
    const { container } = await renderTable([line('l1', 'r1', 1)]);

    fireEvent.click(screen.getByText('scheme_btn_create'));
    const modalRoutes = screen.getByPlaceholderText('scheme_search_route').closest('div')!.parentElement!.parentElement!;
    expect(within(modalRoutes).queryByText('Marie-Rose')).toBeNull(); // already on the scheme
    await act(async () => { fireEvent.click(within(modalRoutes).getByText('Pilar')); });

    expect(rowSummary(container)).toEqual(['1:Marie-Rose', '2:Pilar']);
    const [, , savedLines] = vi.mocked(topoApi.updateSchemeLines).mock.calls[0];
    expect(savedLines.map(l => [l.route_id, l.number])).toEqual([['r1', 1], ['r2', 2]]);
  });

  it('reverts an added line when saving fails', async () => {
    vi.mocked(topoApi.updateSchemeLines).mockRejectedValue(new Error('network'));
    const { container } = await renderTable([line('l1', 'r1', 1)]);

    fireEvent.click(screen.getByText('scheme_btn_create'));
    await act(async () => { fireEvent.click(screen.getByText('Pilar')); });

    expect(rowSummary(container)).toEqual(['1:Marie-Rose']);
    expect(showToast).toHaveBeenCalledWith('scheme_err_save_line', 'error');
  });

  it('removes a line, renumbers the rest and deselects it if active', async () => {
    const onSelectRoute = vi.fn();
    const { container } = await renderTable([line('l1', 'r1', 1), line('l2', 'r2', 2), line('l3', 'r3', 3)], onSelectRoute);

    fireEvent.click(rows(container)[0].querySelector('td:last-child button')!);
    await act(async () => { fireEvent.click(screen.getByText('confirm-remove')); });

    expect(rowSummary(container)).toEqual(['1:Pilar', '2:Rysa']);
    expect(onSelectRoute).toHaveBeenCalledWith(null);
    expect(topoApi.updateSchemeLines).toHaveBeenCalledTimes(1);
  });

  it('restores the original numbering when removing a line fails', async () => {
    vi.mocked(topoApi.updateSchemeLines).mockRejectedValue(new Error('network'));
    const { container } = await renderTable([line('l1', 'r1', 1), line('l2', 'r2', 2), line('l3', 'r3', 3)]);

    fireEvent.click(rows(container)[0].querySelector('td:last-child button')!);
    await act(async () => { fireEvent.click(screen.getByText('confirm-remove')); });

    expect(showToast).toHaveBeenCalledWith('scheme_err_delete', 'error');
    expect(rowSummary(container)).toEqual(['1:Marie-Rose', '2:Pilar', '3:Rysa']);
  });

  it('saves length on blur, clamping negatives and skipping unchanged values', async () => {
    const { container } = await renderTable([line('l1', 'r1', 1)]);
    const [lengthInput] = rows(container)[0].querySelectorAll<HTMLInputElement>('input[type="number"]');

    fireEvent.focusOut(lengthInput, { target: { value: '' } });
    expect(topoApi.updateSchemeLineMetadata).not.toHaveBeenCalled();

    await act(async () => { fireEvent.focusOut(lengthInput, { target: { value: '-5' } }); });
    expect(lengthInput.value).toBe('0');

    await act(async () => { fireEvent.focusOut(lengthInput, { target: { value: '25' } }); });
    expect(topoApi.updateSchemeLineMetadata).toHaveBeenLastCalledWith('t1', 'scheme-1', 'l1', expect.objectContaining({ length: 25 }), expect.any(AbortSignal));
  });

  describe('fast add', () => {
    async function fastAdd(name: string, type: 'lead' | 'boulder' = 'lead', grade = '6a') {
      fireEvent.click(screen.getByText('scheme_btn_create'));
      fireEvent.change(screen.getByPlaceholderText('scheme_route_name'), { target: { value: name } });
      const [gradeSelect, typeSelect] = screen.getAllByRole('combobox');
      fireEvent.change(typeSelect, { target: { value: type } });
      fireEvent.change(gradeSelect, { target: { value: grade } });
      const createButtons = screen.getAllByText('scheme_btn_create');
      await act(async () => { fireEvent.click(createButtons[createButtons.length - 1]); });
    }

    it('creates a boulder with an uppercase grade and adds it to the scheme', async () => {
      vi.mocked(routebaseApi.createRoute).mockResolvedValue({ success: true, id: 'r9' });
      const { container } = await renderTable([]);

      await fastAdd('  Nowy Problem ', 'boulder', '7a');

      expect(routebaseApi.createRoute).toHaveBeenCalledWith({ name: 'Nowy Problem', grade: '7A', type: 'boulder', crag_id: 'c1' });
      expect(rowSummary(container)).toEqual(['1:Nowy Problem']);
      expect(showToast).toHaveBeenCalledWith('scheme_success_added', 'success');
    });

    it('reuses an existing crag route with the same name instead of creating a duplicate', async () => {
      const { container } = await renderTable([]);

      await fastAdd('marie-rose');

      expect(routebaseApi.createRoute).not.toHaveBeenCalled();
      expect(showToast).toHaveBeenCalledWith('scheme_err_route_exists', 'error');
      expect(rowSummary(container)).toEqual(['1:Marie-Rose']);
    });

    it('reports a server-side duplicate and adds nothing', async () => {
      vi.mocked(routebaseApi.createRoute).mockResolvedValue({ success: false, error: 'ROUTE_ALREADY_EXISTS' });
      const { container } = await renderTable([]);

      await fastAdd('Something New');

      expect(showToast).toHaveBeenCalledWith('scheme_err_route_exists', 'error');
      expect(rows(container)).toHaveLength(0);
    });
  });
});
