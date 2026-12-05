import { useCallback, useEffect, useRef, useState } from 'react';
import { playSound } from '../lib/audio';
import {
  AvatarConfig,
  ChatMessage,
  ClientInputPayload,
  GameId,
  PlayMode,
  RoomSnapshot,
  TeamSize,
} from '../shared/types';

function getOrCreatePlayerId(): string {
  const key = 'squadpulse_player_id';
  const existing = sessionStorage.getItem(key);
  if (existing) return existing;
  const fresh = `p_${Math.random().toString(36).slice(2, 10)}`;
  sessionStorage.setItem(key, fresh);
  return fresh;
}

export interface SnapshotFrame {
  prev: RoomSnapshot | null;
  curr: RoomSnapshot | null;
  receivedAt: number;
}

export function useMultiplayer() {
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [glyphFeedback, setGlyphFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [playerId] = useState<string>(() => getOrCreatePlayerId());

  const wsRef = useRef<WebSocket | null>(null);
  const snapshotRef = useRef<SnapshotFrame>({ prev: null, curr: null, receivedAt: performance.now() });
  const activeRoomCodeRef = useRef<string | null>(null);
  const lastJoinedUserRef = useRef<{ uid: string; name: string; avatar: AvatarConfig } | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const heartbeatTimerRef = useRef<number | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setRoomError(null);
      if (heartbeatTimerRef.current) window.clearInterval(heartbeatTimerRef.current);
      ws.send(JSON.stringify({ type: 'ping', data: { t: Date.now() } }));
      heartbeatTimerRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping', data: { t: Date.now() } }));
        }
      }, 15000);

      if (activeRoomCodeRef.current && lastJoinedUserRef.current) {
        ws.send(
          JSON.stringify({
            type: 'join_room',
            data: {
              code: activeRoomCodeRef.current,
              playerId,
              ...lastJoinedUserRef.current,
            },
          })
        );
      }
    };

    ws.onmessage = (event) => {
      let msg: { type: string; data: unknown };
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.type === 'pong') {
        const payload = msg.data as { t?: number };
        if (typeof payload.t === 'number') {
          setLatencyMs(Math.max(1, Date.now() - payload.t));
        }
      } else if (msg.type === 'joined_room') {
        const payload = msg.data as { room: RoomSnapshot; chat: ChatMessage[] };
        activeRoomCodeRef.current = payload.room.code;
        snapshotRef.current = {
          prev: payload.room,
          curr: payload.room,
          receivedAt: performance.now(),
        };
        setRoom(payload.room);
        setChat(payload.chat || []);
        setRoomError(null);
      } else if (msg.type === 'room_state') {
        const nextRoom = msg.data as RoomSnapshot;
        snapshotRef.current = {
          prev: snapshotRef.current.curr || nextRoom,
          curr: nextRoom,
          receivedAt: performance.now(),
        };
        setRoom(nextRoom);
      } else if (msg.type === 'chat_message') {
        const chatMsg = msg.data as ChatMessage;
        setChat((prev) => (prev.some((m) => m.id === chatMsg.id) ? prev : [...prev.slice(-49), chatMsg]));
        if (chatMsg.senderId !== playerId) {
          playSound('notify');
        }
      } else if (msg.type === 'room_error') {
        const err = msg.data as { message: string };
        setRoomError(err.message || null);
        if (err.message && err.message.startsWith('No active lobby found') && activeRoomCodeRef.current) {
          activeRoomCodeRef.current = null;
          setRoom(null);
        }
      } else if (msg.type === 'glyph_feedback') {
        const fb = msg.data as { ok: boolean; word?: string; points?: number; reason?: string };
        if (fb.ok) {
          playSound('word');
          setGlyphFeedback({ ok: true, text: `${fb.word} · +${fb.points}` });
        } else {
          playSound('hit');
          setGlyphFeedback({ ok: false, text: fb.reason || 'Invalid word' });
        }
      }
    };

    ws.onclose = () => {
      setConnected(false);
      if (heartbeatTimerRef.current) {
        window.clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = window.setTimeout(() => {
        connect();
      }, 1400);
    };
  }, [playerId]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (heartbeatTimerRef.current) window.clearInterval(heartbeatTimerRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((type: string, data: Record<string, unknown> = {}) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, data }));
    }
  }, []);

  const createRoom = useCallback(
    (opts: {
      uid: string;
      name: string;
      avatar: AvatarConfig;
      gameId: GameId;
      teamSize: TeamSize;
      playMode: PlayMode;
    }) => {
      lastJoinedUserRef.current = { uid: opts.uid, name: opts.name, avatar: opts.avatar };
      setRoomError(null);
      send('create_room', { ...opts, playerId });
    },
    [playerId, send]
  );

  const joinRoom = useCallback(
    (opts: { code: string; uid: string; name: string; avatar: AvatarConfig }) => {
      lastJoinedUserRef.current = { uid: opts.uid, name: opts.name, avatar: opts.avatar };
      setRoomError(null);
      send('join_room', { ...opts, code: opts.code.toUpperCase().trim(), playerId });
    },
    [playerId, send]
  );

  const leaveRoom = useCallback(() => {
    activeRoomCodeRef.current = null;
    send('leave_room');
    setRoom(null);
    setChat([]);
    setRoomError(null);
  }, [send]);

  const syncProfileToRoom = useCallback(
    (name: string, avatar: AvatarConfig) => {
      if (lastJoinedUserRef.current) {
        lastJoinedUserRef.current = { ...lastJoinedUserRef.current, name, avatar };
      }
      if (activeRoomCodeRef.current) {
        send('update_profile_sync', { name, avatar });
      }
    },
    [send]
  );

  const sendInput = useCallback(
    (payload: ClientInputPayload) => {
      send('player_input', payload as unknown as Record<string, unknown>);
    },
    [send]
  );

  return {
    connected,
    latencyMs,
    playerId,
    room,
    chat,
    roomError,
    setRoomError,
    glyphFeedback,
    setGlyphFeedback,
    snapshotRef,
    createRoom,
    joinRoom,
    leaveRoom,
    syncProfileToRoom,
    updateRoomSettings: (settings: { gameId?: GameId; teamSize?: TeamSize; playMode?: PlayMode }) =>
      send('update_room_settings', settings),
    switchTeam: () => send('switch_team'),
    toggleReady: () => send('toggle_ready'),
    startMatch: () => send('start_match'),
    returnLobby: () => send('return_lobby'),
    sendInput,
    sendChat: (channel: 'team' | 'all', text: string, isPing = false) =>
      send('chat_send', { channel, text, isPing }),
    selectGlyphTiles: (indices: number[]) => send('glyph_select', { indices }),
    submitGlyphWord: (indices: number[]) => send('glyph_submit', { indices }),
    shuffleGlyphBoard: () => send('glyph_shuffle'),
  };
}
