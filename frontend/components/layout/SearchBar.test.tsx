import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import type React from 'react';
import { SearchBar } from './SearchBar';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/i18n/routing', () => ({
  Link: ({ href, children, onClick }: { href: string; children: React.ReactNode; onClick?: () => void }) => (
    <a href={href} onClick={(e) => { e.preventDefault(); onClick?.(); }}>{children}</a>
  ),
}));
vi.mock('@/lib/api/routebaseApi', () => ({
  routebaseApi: { searchRoutes: vi.fn(), searchCrags: vi.fn() },
}));
import { routebaseApi } from '@/lib/api/routebaseApi';

const searchRoutes = vi.mocked(routebaseApi.searchRoutes);
const searchCrags = vi.mocked(routebaseApi.searchCrags);

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => { resolve = res; });
  return { promise, resolve };
}

const route = (id: string, name: string) => ({ id, name, crag_name: 'Jura', grade: '6a' }) as never;
const crag = (id: string, name: string) => ({ id, name, area: 'Jura', country_name: 'Poland' }) as never;

const tick = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

async function openAndType(value: string) {
  fireEvent.click(screen.getByText('placeholder_all').closest('button')!);
  fireEvent.change(screen.getByPlaceholderText('placeholder_routes'), { target: { value } });
}

describe('SearchBar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as never;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('asks for at least two characters and does not search before that', async () => {
    render(<SearchBar />);
    await openAndType('a');
    await tick(300);

    expect(screen.getByText('min_chars')).toBeTruthy();
    expect(searchRoutes).not.toHaveBeenCalled();
  });

  it('debounces typing and searches routes with the trimmed query', async () => {
    searchRoutes.mockResolvedValue([route('r1', 'Marie-Rose')]);
    render(<SearchBar />);
    await openAndType('mar');
    fireEvent.change(screen.getByPlaceholderText('placeholder_routes'), { target: { value: ' marie ' } });

    await tick(299);
    expect(searchRoutes).not.toHaveBeenCalled();
    await tick(1);

    expect(searchRoutes).toHaveBeenCalledTimes(1);
    expect(searchRoutes).toHaveBeenCalledWith('marie');
    expect(screen.getByText('Marie-Rose').closest('a')!.getAttribute('href')).toBe('/route/r1');
  });

  it('switching to crags searches crags and points "add" at add-crag with the query', async () => {
    searchRoutes.mockResolvedValue([]);
    searchCrags.mockResolvedValue([crag('c1', 'Rzędkowice')]);
    render(<SearchBar />);
    await openAndType('rzed');
    await tick(300);

    fireEvent.click(screen.getAllByText('tab_crags')[0]);
    await tick(0);

    expect(searchCrags).toHaveBeenCalledWith('rzed');
    expect(screen.getByText('Rzędkowice').closest('a')!.getAttribute('href')).toBe('/crag/c1');
    expect(screen.getByText('add_crag').closest('a')!.getAttribute('href')).toBe('/add-crag?name=rzed');
  });

  it('shows the empty state when nothing matches or the request fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    searchRoutes.mockRejectedValue(new Error('network'));
    render(<SearchBar />);
    await openAndType('zzz');
    await tick(300);

    expect(screen.getByText('try_different')).toBeTruthy();
  });

  it('ignores a slow response for a query the user has already replaced', async () => {
    const slow = deferred<never[]>();
    searchRoutes
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce([route('r2', 'Newer result')]);
    render(<SearchBar />);

    await openAndType('ma');
    await tick(300);
    fireEvent.change(screen.getByPlaceholderText('placeholder_routes'), { target: { value: 'marie' } });
    await tick(300);
    expect(screen.getByText('Newer result')).toBeTruthy();

    await act(async () => slow.resolve([route('r1', 'Stale result')]));

    expect(screen.queryByText('Stale result')).toBeNull();
    expect(screen.getByText('Newer result')).toBeTruthy();
  });

  it('does not render route results in the crags tab when the tab switches mid-request', async () => {
    const slowRoutes = deferred<never[]>();
    searchRoutes.mockReturnValueOnce(slowRoutes.promise);
    searchCrags.mockResolvedValue([crag('c1', 'Rzędkowice')]);
    render(<SearchBar />);

    await openAndType('rz');
    await tick(300);
    fireEvent.click(screen.getAllByText('tab_crags')[0]);
    await tick(0);
    await act(async () => slowRoutes.resolve([route('r1', 'A route')]));

    expect(screen.queryByText('A route')).toBeNull();
    expect(screen.getByText('Rzędkowice')).toBeTruthy();
  });

  it('closes after picking a result', async () => {
    searchRoutes.mockResolvedValue([route('r1', 'Marie-Rose')]);
    render(<SearchBar />);
    await openAndType('marie');
    await tick(300);

    fireEvent.click(screen.getByText('Marie-Rose'));

    expect(screen.queryByPlaceholderText('placeholder_routes')).toBeNull();
  });

  it('closes on a click outside', async () => {
    render(<SearchBar />);
    await openAndType('ma');

    fireEvent.mouseDown(document.body);

    expect(screen.queryByPlaceholderText('placeholder_routes')).toBeNull();
  });

  it('toggles with Cmd/Ctrl+K only when it owns the shortcut', () => {
    const { unmount } = render(<SearchBar />);
    fireEvent.keyDown(document, { key: 'k', metaKey: true });
    expect(screen.queryByPlaceholderText('placeholder_routes')).toBeNull();
    unmount();

    render(<SearchBar enableShortcut />);
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    const input = screen.getByPlaceholderText('placeholder_routes');
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(document, { key: 'k', metaKey: true });
    expect(screen.queryByPlaceholderText('placeholder_routes')).toBeNull();
  });
});
