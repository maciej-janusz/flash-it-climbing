import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useChat } from './useChat';
import type { Message } from '@/types/chat';

vi.mock('@/lib/api/chatApi', () => ({ chatApi: { getMessages: vi.fn() } }));
import { chatApi } from '@/lib/api/chatApi';

class FakeSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static instances: FakeSocket[] = [];

  readyState = FakeSocket.CONNECTING;
  sent: Record<string, unknown>[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;

  constructor(public url: string) {
    FakeSocket.instances.push(this);
  }
  send(data: string) { this.sent.push(JSON.parse(data)); }
  // A real socket fires onclose asynchronously after close(); tests trigger it via serverClose().
  close() { this.readyState = FakeSocket.CLOSED; queueMicrotask(() => this.onclose?.()); }

  open() { this.readyState = FakeSocket.OPEN; this.onopen?.(); }
  receive(payload: unknown) { this.onmessage?.({ data: JSON.stringify(payload) }); }
  serverClose() { this.readyState = FakeSocket.CLOSED; this.onclose?.(); }
  sentOfType(type: string) { return this.sent.filter(m => m.type === type); }
}

const msg = (id: string, overrides: Partial<Message> = {}): Message => ({
  id,
  conversation_id: 'c1',
  sender_id: 'them',
  content: `message ${id}`,
  created_at: `2026-09-25T10:00:${id.padStart(2, '0')}Z`,
  is_read: false,
  is_deleted: false,
  ...overrides,
});

const props = { conversationId: 'c1', recipientId: 'them', currentUserId: 'me' };
const latestSocket = () => FakeSocket.instances[FakeSocket.instances.length - 1];
const tick = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

function setup(initialMessages: Message[] = []) {
  const hook = renderHook(() => useChat({ ...props, initialMessages }));
  const socket = latestSocket();
  act(() => socket.open());
  return { ...hook, socket };
}

describe('useChat', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeSocket);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('shows initial messages oldest-first and marks the conversation read after connecting', async () => {
    const { result, socket } = setup([msg('2'), msg('1')]); // API returns newest-first

    expect(result.current.messages.map(m => m.id)).toEqual(['1', '2']);
    expect(result.current.isConnected).toBe(true);
    expect(socket.url).toMatch(/^ws.*\/v1\/chat\/ws$/);

    await tick(300);
    expect(socket.sentOfType('messages_read')).toEqual([{ type: 'messages_read', conversation_id: 'c1' }]);
  });

  it('appends incoming messages for this conversation once, ignoring duplicates and other conversations', () => {
    const { result, socket } = setup();

    act(() => {
      socket.receive({ type: 'chat_message', message: msg('1') });
      socket.receive({ type: 'chat_message', message: msg('1') });
      socket.receive({ type: 'chat_message', message: msg('2', { conversation_id: 'other' }) });
    });

    expect(result.current.messages.map(m => m.id)).toEqual(['1']);
  });

  it('acknowledges messages from the recipient but not its own echoes', () => {
    const { socket } = setup();

    act(() => socket.receive({ type: 'chat_message', message: msg('1', { sender_id: 'them' }) }));
    act(() => socket.receive({ type: 'chat_message', message: msg('2', { sender_id: 'me' }) }));

    expect(socket.sentOfType('messages_read')).toHaveLength(1);
  });

  it('tracks typing and presence only for the recipient', () => {
    const { result, socket } = setup();

    act(() => socket.receive({ type: 'typing', user_id: 'someone-else', is_typing: true }));
    expect(result.current.isRecipientTyping).toBe(false);

    act(() => socket.receive({ type: 'typing', user_id: 'them', is_typing: true }));
    expect(result.current.isRecipientTyping).toBe(true);

    act(() => socket.receive({ type: 'online_users_list', users: ['x', 'them'] }));
    expect(result.current.recipientStatus).toBe('online');

    act(() => socket.receive({ type: 'user_status', user_id: 'them', status: 'offline' }));
    expect(result.current.recipientStatus).toBe('offline');
  });

  it('applies remote deletions and ignores malformed frames', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result, socket } = setup([msg('1')]);

    act(() => {
      socket.onmessage?.({ data: 'not json' });
      socket.receive({ type: 'message_deleted', message_id: '1', conversation_id: 'c1' });
    });

    expect(result.current.messages[0]).toMatchObject({ id: '1', is_deleted: true, content: null });
  });

  it('sends messages, skips blank ones, and does nothing while disconnected', () => {
    const { result, socket } = setup();

    act(() => result.current.sendMessage('   '));
    act(() => result.current.sendMessage('hello'));
    expect(socket.sentOfType('chat_message')).toEqual([{ type: 'chat_message', conversation_id: 'c1', content: 'hello' }]);

    socket.readyState = FakeSocket.CLOSED;
    act(() => result.current.sendMessage('lost'));
    expect(socket.sentOfType('chat_message')).toHaveLength(1);
  });

  it('sends typing_start, then typing_stop after 1.5s of inactivity', async () => {
    const { result, socket } = setup();

    act(() => result.current.sendTypingStart());
    await tick(1000);
    act(() => result.current.sendTypingStart()); // keeps the indicator alive
    await tick(1000);
    expect(socket.sentOfType('typing_stop')).toHaveLength(0);

    await tick(500);
    expect(socket.sentOfType('typing_start')).toHaveLength(2);
    expect(socket.sentOfType('typing_stop')).toHaveLength(1);
  });

  it('deletes a message optimistically over the socket', () => {
    const { result, socket } = setup([msg('1')]);

    act(() => { result.current.deleteMessage('1'); });

    expect(socket.sentOfType('delete_message')).toEqual([{ type: 'delete_message', message_id: '1', conversation_id: 'c1' }]);
    expect(result.current.messages[0].is_deleted).toBe(true);
  });

  it('reconnects with exponential backoff and gives up after 5 attempts', async () => {
    setup();

    const delays = [1000, 2000, 4000, 8000, 16000];
    for (const delay of delays) {
      const before = FakeSocket.instances.length;
      act(() => latestSocket().serverClose());
      await tick(delay - 1);
      expect(FakeSocket.instances).toHaveLength(before);
      await tick(1);
      expect(FakeSocket.instances).toHaveLength(before + 1);
    }

    act(() => latestSocket().serverClose());
    await tick(60000);
    expect(FakeSocket.instances).toHaveLength(1 + delays.length);
  });

  it('resets the backoff after a successful reconnect', async () => {
    const { result } = setup();

    act(() => latestSocket().serverClose());
    expect(result.current.isConnected).toBe(false);
    await tick(1000);
    act(() => latestSocket().open());
    expect(result.current.isConnected).toBe(true);

    act(() => latestSocket().serverClose());
    await tick(1000); // first-attempt delay again, not 2000
    expect(FakeSocket.instances).toHaveLength(3);
  });

  it('does not reconnect after unmount', async () => {
    const { unmount } = setup();

    unmount();
    await tick(60000);

    expect(FakeSocket.instances).toHaveLength(1);
  });

  it('opens a single new socket when switching conversations', async () => {
    const { rerender } = renderHook(
      ({ conversationId }) => useChat({ ...props, conversationId, initialMessages: [] }),
      { initialProps: { conversationId: 'c1' } },
    );
    act(() => latestSocket().open());

    rerender({ conversationId: 'c2' });
    await tick(60000);

    expect(FakeSocket.instances).toHaveLength(2);
  });

  it('loads older pages by created_at cursor and stops when a short page comes back', async () => {
    const firstPage = Array.from({ length: 50 }, (_, i) => msg(String(50 - i))); // newest-first
    const olderPage = [msg('0', { created_at: '2026-09-25T09:00:00Z' })];
    vi.mocked(chatApi.getMessages).mockResolvedValueOnce(olderPage);
    const { result } = setup(firstPage);

    expect(result.current.hasMoreOlder).toBe(true);
    await act(async () => { await result.current.loadOlderMessages(); });

    expect(chatApi.getMessages).toHaveBeenCalledWith('c1', firstPage[49].created_at, 50);
    expect(result.current.messages[0].id).toBe('0');
    expect(result.current.messages).toHaveLength(51);
    expect(result.current.hasMoreOlder).toBe(false);

    await act(async () => { await result.current.loadOlderMessages(); });
    expect(chatApi.getMessages).toHaveBeenCalledTimes(1);
  });
});
