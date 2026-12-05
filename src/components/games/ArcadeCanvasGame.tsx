import React, { useEffect, useRef, useState } from 'react';
import { Gamepad2, ShieldAlert, Volume2, VolumeX, Zap } from 'lucide-react';
import { SnapshotFrame } from '../../hooks/useMultiplayer';
import { isSoundMuted, playSound, setSoundMuted } from '../../lib/audio';
import { COSMETIC_ITEMS } from '../../shared/catalog';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  ClientInputPayload,
  RoomSnapshot,
} from '../../shared/types';

interface ArcadeCanvasGameProps {
  room: RoomSnapshot;
  playerId: string;
  snapshotRef: React.MutableRefObject<SnapshotFrame>;
  sendInput: (payload: ClientInputPayload) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export const ArcadeCanvasGame: React.FC<ArcadeCanvasGameProps> = ({
  room,
  playerId,
  snapshotRef,
  sendInput,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heldKeysRef = useRef<Set<string>>(new Set());
  const touchVecRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const pendingDashRef = useRef(false);
  const pendingPulseRef = useRef(false);
  const seqRef = useRef(1);
  const particlesRef = useRef<Particle[]>([]);
  const seenFxRef = useRef<Set<string>>(new Set());
  const shakeRef = useRef(0);
  const localPosRef = useRef<{ x: number; y: number } | null>(null);

  const [muted, setMuted] = useState(() => isSoundMuted());
  const [showTouchControls, setShowTouchControls] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)').matches : false
  );
  const [hudStats, setHudStats] = useState({
    emerald: 0,
    crimson: 0,
    timeLeft: room.timeLeft,
    dashCd: 0,
    pulseCd: 0,
    carrying: 0,
  });

  // Reset local prediction when match starts
  useEffect(() => {
    localPosRef.current = null;
    particlesRef.current = [];
    seenFxRef.current.clear();
  }, [room.phase]);

  // Keyboard & blur handling
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        return;
      }
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (!heldKeysRef.current.has(k)) {
        if (k === ' ') pendingDashRef.current = true;
        if (k === 'e') pendingPulseRef.current = true;
      }
      heldKeysRef.current.add(k);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
      touchVecRef.current = { dx: 0, dy: 0 };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // 30Hz input transmission loop
  useEffect(() => {
    const interval = window.setInterval(() => {
      const snap = snapshotRef.current.curr;
      if (!snap || snap.phase !== 'PLAYING') return;

      const keys = heldKeysRef.current;
      let dx = touchVecRef.current.dx;
      let dy = touchVecRef.current.dy;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;

      const dash = pendingDashRef.current;
      const pulse = pendingPulseRef.current;
      pendingDashRef.current = false;
      pendingPulseRef.current = false;

      if (dash) playSound('dash');
      if (pulse) playSound('pulse');

      sendInput({
        seq: seqRef.current++,
        dx,
        dy,
        dash,
        pulse,
      });
    }, 33);

    return () => window.clearInterval(interval);
  }, [sendInput, snapshotRef]);

  // Isolated 60fps Canvas Render & Interpolation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastHudSync = 0;

    const spawnParticles = (x: number, y: number, color: string, count = 14) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const spd = 65 + Math.random() * 140;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          color,
          size: 3 + Math.random() * 3.5,
        });
      }
      if (particlesRef.current.length > 180) {
        particlesRef.current.splice(0, particlesRef.current.length - 180);
      }
    };

    const draw = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      const dt = Math.min(rawDt, 0.05);
      lastTime = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      const frame = snapshotRef.current;
      const curr = frame.curr;
      const prev = frame.prev || curr;

      if (canvas && ctx && curr) {
        const interp = Math.min(1, Math.max(0, (now - frame.receivedAt) / 36));

        // Process FX events once
        const fxList = curr.vaultHeist?.fxEvents || curr.colorSurge?.fxEvents || [];
        for (const fx of fxList) {
          if (seenFxRef.current.has(fx.id)) continue;
          seenFxRef.current.add(fx.id);
          spawnParticles(fx.x, fx.y, fx.color, fx.type === 'bank' || fx.type === 'splash' ? 20 : 12);
          if (fx.type === 'stun' || fx.type === 'hit') {
            shakeRef.current = 7;
            playSound(fx.type === 'hit' ? 'hit' : 'pulse');
          } else if (fx.type === 'bank') {
            playSound('bank');
          } else if (fx.type === 'pickup') {
            playSound('pickup');
          }
          if (seenFxRef.current.size > 240) {
            seenFxRef.current.clear();
          }
        }

        // Update particles & camera shake
        shakeRef.current = Math.max(0, shakeRef.current - dt * 28);
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
          const pt = particlesRef.current[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vx *= 0.92;
          pt.vy *= 0.92;
          pt.life -= dt;
          if (pt.life <= 0) particlesRef.current.splice(i, 1);
        }

        ctx.save();
        if (shakeRef.current > 0.2) {
          ctx.translate(
            (Math.random() - 0.5) * shakeRef.current,
            (Math.random() - 0.5) * shakeRef.current
          );
        }

        // 1. Arena Surface
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

        if (curr.gameId === 'color_surge' && curr.colorSurge) {
          const cs = curr.colorSurge;
          for (let r = 0; r < cs.rows; r++) {
            for (let c = 0; c < cs.cols; c++) {
              const val = cs.tiles[r * cs.cols + c];
              const x = c * cs.tileSize;
              const y = r * cs.tileSize;
              if (val === 1) {
                ctx.fillStyle = 'rgba(16, 185, 129, 0.58)';
                ctx.fillRect(x + 1, y + 1, cs.tileSize - 2, cs.tileSize - 2);
              } else if (val === 2) {
                ctx.fillStyle = 'rgba(244, 63, 94, 0.58)';
                ctx.fillRect(x + 1, y + 1, cs.tileSize - 2, cs.tileSize - 2);
              } else {
                ctx.fillStyle = '#162238';
                ctx.fillRect(x + 1, y + 1, cs.tileSize - 2, cs.tileSize - 2);
              }
            }
          }

          // Boost Orbs
          for (const b of cs.boosts) {
            if (!b.active) continue;
            ctx.beginPath();
            ctx.arc(b.x, b.y, 13, 0, Math.PI * 2);
            ctx.fillStyle = b.type === 'speed' ? '#38BDF8' : '#F59E0B';
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#FFFFFF';
            ctx.stroke();
          }
        } else {
          // Vault Heist Grid Floor
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.lineWidth = 1;
          for (let x = 0; x <= ARENA_WIDTH; x += 48) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, ARENA_HEIGHT);
            ctx.stroke();
          }
          for (let y = 0; y <= ARENA_HEIGHT; y += 48) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(ARENA_WIDTH, y);
            ctx.stroke();
          }

          if (curr.vaultHeist) {
            // Extraction Vault Zones
            ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
            ctx.strokeStyle = '#10B981';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(76, ARENA_HEIGHT / 2, 54, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
            ctx.strokeStyle = '#F43F5E';
            ctx.beginPath();
            ctx.arc(ARENA_WIDTH - 76, ARENA_HEIGHT / 2, 54, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#94A3B8';
            ctx.font = '700 11px Outfit, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('EMERALD VAULT', 76, ARENA_HEIGHT / 2 + 72);
            ctx.fillText('CRIMSON VAULT', ARENA_WIDTH - 76, ARENA_HEIGHT / 2 + 72);

            // Lasers
            for (const l of curr.vaultHeist.lasers) {
              ctx.beginPath();
              ctx.moveTo(l.x1, l.y1);
              ctx.lineTo(l.x2, l.y2);
              if (l.active) {
                ctx.strokeStyle = '#EF4444';
                ctx.lineWidth = 6;
                ctx.stroke();
                ctx.strokeStyle = '#FCA5A5';
                ctx.lineWidth = 2;
                ctx.stroke();
              } else {
                ctx.setLineDash([6, 6]);
                ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.setLineDash([]);
              }
            }

            // Cores
            const pulseScale = 1 + Math.sin(now * 0.006) * 0.12;
            for (const c of curr.vaultHeist.cores) {
              if (!c.active) continue;
              const rad = (c.value > 1 ? 15 : 10) * pulseScale;
              ctx.beginPath();
              ctx.arc(c.x, c.y, rad, 0, Math.PI * 2);
              ctx.fillStyle = c.value > 1 ? '#F59E0B' : '#FBBF24';
              ctx.fill();
              ctx.lineWidth = 2;
              ctx.strokeStyle = '#FEF3C7';
              ctx.stroke();
            }
          }
        }

        // 2. Render Arena Guards (Co-op AI Opponents)
        for (const g of curr.aiGuards) {
          const prevG = prev?.aiGuards.find((pg) => pg.id === g.id) || g;
          const gx = prevG.x + (g.x - prevG.x) * interp;
          const gy = prevG.y + (g.y - prevG.y) * interp;

          ctx.save();
          ctx.translate(gx, gy);
          ctx.fillStyle = '#E11D48';
          ctx.strokeStyle = '#FDA4AF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -16);
          ctx.lineTo(16, 0);
          ctx.lineTo(0, 16);
          ctx.lineTo(-16, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          if (g.stunnedUntil > curr.serverTime) {
            ctx.strokeStyle = '#FACC15';
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, 22, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();
        }

        // 3. Render Players with smooth interpolation + local prediction
        for (const p of curr.players) {
          const prevP = prev?.players.find((pp) => pp.id === p.id) || p;
          let px = prevP.x + (p.x - prevP.x) * interp;
          let py = prevP.y + (p.y - prevP.y) * interp;

          if (p.id === playerId && curr.phase === 'PLAYING') {
            if (!localPosRef.current) {
              localPosRef.current = { x: p.x, y: p.y };
            } else {
              // Gentle prediction + smooth server reconciliation (eliminates jitter)
              const keys = heldKeysRef.current;
              let idx = touchVecRef.current.dx;
              let idy = touchVecRef.current.dy;
              if (keys.has('w') || keys.has('arrowup')) idy -= 1;
              if (keys.has('s') || keys.has('arrowdown')) idy += 1;
              if (keys.has('a') || keys.has('arrowleft')) idx -= 1;
              if (keys.has('d') || keys.has('arrowright')) idx += 1;
              const mag = Math.hypot(idx, idy);
              if (mag > 1) {
                idx /= mag;
                idy /= mag;
              }
              const spd = p.boostedUntil > curr.serverTime ? 410 : 245;
              if (p.stunnedUntil <= curr.serverTime) {
                localPosRef.current.x += idx * spd * dt;
                localPosRef.current.y += idy * spd * dt;
              }
              // Blend toward authoritative server coordinate
              localPosRef.current.x += (p.x - localPosRef.current.x) * Math.min(1, dt * 14);
              localPosRef.current.y += (p.y - localPosRef.current.y) * Math.min(1, dt * 14);
            }
            px = localPosRef.current.x;
            py = localPosRef.current.y;
          }

          const pal = COSMETIC_ITEMS.find((c) => c.id === p.avatar.palette && c.slot === 'palette');
          const bodyColor = p.team === 'emerald' ? '#10B981' : '#F43F5E';
          const accent = pal?.primaryHex || bodyColor;

          ctx.save();
          ctx.translate(px, py);

          // Aura ring
          if (p.id === playerId) {
            ctx.strokeStyle = 'rgba(255,255,255,0.45)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, 23, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Team color ring + custom avatar core
          ctx.fillStyle = accent;
          ctx.strokeStyle = bodyColor;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Visor slit
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(-8, -4, 16, 5);

          // Carried cores pips
          if (p.carrying > 0) {
            for (let c = 0; c < p.carrying; c++) {
              ctx.fillStyle = '#FBBF24';
              ctx.beginPath();
              ctx.arc(-8 + c * 8, -24, 3.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Stun indicator
          if (p.stunnedUntil > curr.serverTime) {
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, 24, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Player nameplate
          ctx.fillStyle = '#E2E8F0';
          ctx.font = '600 11px Plus Jakarta Sans, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.name, 0, 31);
          ctx.restore();
        }

        // 4. Particles
        for (const pt of particlesRef.current) {
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.restore();

        // Sync HUD every ~120ms so React doesn't re-render at 60fps
        if (now - lastHudSync > 120) {
          lastHudSync = now;
          const me = curr.players.find((pl) => pl.id === playerId);
          const scores =
            curr.gameId === 'vault_heist'
              ? curr.vaultHeist?.teamScores
              : curr.colorSurge?.teamScores;
          setHudStats({
            emerald: scores?.emerald || 0,
            crimson: scores?.crimson || 0,
            timeLeft: curr.timeLeft,
            dashCd: me ? Number(me.dashCd.toFixed(1)) : 0,
            pulseCd: me ? Number(me.pulseCd.toFixed(1)) : 0,
            carrying: me?.carrying || 0,
          });
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [playerId, snapshotRef]);

  // Touch virtual joystick pointer handler
  const handlePadPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2;
    const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / maxR));
    const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / maxR));
    touchVecRef.current = { dx, dy };
  };

  return (
    <div className="relative w-full max-w-5xl mx-auto select-none">
      {/* Low-Occlusion Top Perimeter HUD */}
      <div className="pointer-events-none flex items-center justify-between gap-4 mb-2 px-1">
        <div className="flex items-center gap-4 bg-[#131C31]/90 border border-slate-800 rounded-lg px-3.5 py-1.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-emerald-400">Emerald</span>
            <span className="font-mono-num text-lg font-bold text-white">{hudStats.emerald}</span>
          </div>
          <span className="text-slate-600">·</span>
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-lg font-bold text-white">{hudStats.crimson}</span>
            <span className="text-xs font-semibold text-rose-400">Crimson</span>
          </div>
        </div>

        <div className="bg-[#131C31]/90 border border-slate-800 rounded-lg px-4 py-1.5 text-center">
          <span className="font-mono-num text-xl font-bold text-amber-400">{hudStats.timeLeft}s</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-3 bg-[#131C31]/90 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-300">
            <span className="font-mono-num">
              Dash: {hudStats.dashCd > 0 ? `${hudStats.dashCd}s` : 'Ready'}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono-num">
              {room.gameId === 'vault_heist' ? 'Pulse' : 'Burst'}:{' '}
              {hudStats.pulseCd > 0 ? `${hudStats.pulseCd}s` : 'Ready'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowTouchControls((v) => !v)}
            className="p-2 rounded-lg bg-[#131C31] border border-slate-800 text-slate-300 hover:text-white transition-colors"
            title="Toggle On-Screen Touch Controls"
          >
            <Gamepad2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setSoundMuted(next);
              setMuted(next);
            }}
            className="p-2 rounded-lg bg-[#131C31] border border-slate-800 text-slate-300 hover:text-white transition-colors"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Isolated Canvas Viewport */}
      <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#0F172A]">
        <canvas
          ref={canvasRef}
          width={ARENA_WIDTH}
          height={ARENA_HEIGHT}
          className="w-full h-auto block touch-none"
        />

        {/* Countdown Overlay */}
        {room.phase === 'COUNTDOWN' && (
          <div className="absolute inset-0 bg-slate-950/65 flex flex-col items-center justify-center pointer-events-none">
            <p className="text-sm font-medium text-slate-300 mb-1">Match Starting</p>
            <p className="font-display text-6xl font-extrabold text-amber-400 font-mono-num">
              {room.countdown}
            </p>
          </div>
        )}

        {/* Cross-Platform Touch Overlay */}
        {showTouchControls && room.phase === 'PLAYING' && (
          <div className="absolute inset-x-0 bottom-3 px-4 flex items-end justify-between pointer-events-none">
            <div
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                handlePadPointer(e);
              }}
              onPointerMove={(e) => {
                if (e.buttons > 0 || e.pointerType === 'touch') handlePadPointer(e);
              }}
              onPointerUp={() => {
                touchVecRef.current = { dx: 0, dy: 0 };
              }}
              onPointerCancel={() => {
                touchVecRef.current = { dx: 0, dy: 0 };
              }}
              className="pointer-events-auto w-28 h-28 rounded-full bg-slate-900/75 border-2 border-slate-600/80 flex items-center justify-center touch-none"
            >
              <div className="w-10 h-10 rounded-full bg-emerald-400/80 border border-white/50" />
            </div>

            <div className="pointer-events-auto flex items-center gap-3">
              <button
                type="button"
                onPointerDown={() => {
                  pendingDashRef.current = true;
                }}
                className="w-14 h-14 rounded-full bg-amber-500/90 text-slate-950 font-bold text-xs flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform"
              >
                <Zap className="w-4 h-4" />
                <span>Dash</span>
              </button>
              <button
                type="button"
                onPointerDown={() => {
                  pendingPulseRef.current = true;
                }}
                className="w-14 h-14 rounded-full bg-emerald-500/90 text-slate-950 font-bold text-xs flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>{room.gameId === 'vault_heist' ? 'Pulse' : 'Burst'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="mt-2 text-xs text-slate-400 text-center">
        {showTouchControls
          ? 'Drag thumbpad to move · Tap Dash or Pulse/Burst buttons'
          : 'WASD / Arrow Keys Move · Space Dash · E Pulse/Burst'}
      </p>
    </div>
  );
};
