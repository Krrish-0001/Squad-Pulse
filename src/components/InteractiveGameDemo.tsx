import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Gamepad2,
  Keyboard,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Zap,
} from 'lucide-react';
import { playSound } from '../lib/audio';
import { GAME_GUIDES, GAMES } from '../shared/catalog';
import { GameId } from '../shared/types';
import { isValidGlyphWord } from '../shared/wordList';

interface InteractiveGameDemoProps {
  selectedGame: GameId;
  onSelectGame: (gameId: GameId) => void;
}

const DEMO_WIDTH = 560;
const DEMO_HEIGHT = 320;

interface DemoStep {
  id: string;
  label: string;
  done: boolean;
}

const DEMO_GLYPH_LETTERS = [
  { letter: 'S', points: 10, mult: 1 as const },
  { letter: 'T', points: 10, mult: 2 as const },
  { letter: 'A', points: 10, mult: 1 as const },
  { letter: 'R', points: 10, mult: 1 as const },
  { letter: 'P', points: 30, mult: 1 as const },
  { letter: 'U', points: 10, mult: 1 as const },
  { letter: 'L', points: 10, mult: 2 as const },
  { letter: 'S', points: 10, mult: 1 as const },
  { letter: 'G', points: 20, mult: 1 as const },
  { letter: 'A', points: 10, mult: 1 as const },
  { letter: 'M', points: 30, mult: 3 as const },
  { letter: 'E', points: 10, mult: 1 as const },
  { letter: 'C', points: 30, mult: 1 as const },
  { letter: 'O', points: 10, mult: 1 as const },
  { letter: 'R', points: 10, mult: 2 as const },
  { letter: 'E', points: 10, mult: 1 as const },
];

function isAdjacent4x4(a: number, b: number): boolean {
  const ar = Math.floor(a / 4);
  const ac = a % 4;
  const br = Math.floor(b / 4);
  const bc = b % 4;
  return Math.abs(ar - br) <= 1 && Math.abs(ac - bc) <= 1 && a !== b;
}

export const InteractiveGameDemo: React.FC<InteractiveGameDemoProps> = ({
  selectedGame,
  onSelectGame,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heldKeysRef = useRef<Set<string>>(new Set());
  const touchVecRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const pendingDashRef = useRef(false);
  const pendingPulseRef = useRef(false);

  const [controlTab, setControlTab] = useState<'desktop' | 'touch'>('desktop');
  const [demoScore, setDemoScore] = useState(0);
  const [vaultSteps, setVaultSteps] = useState({
    pickup: false,
    dash: false,
    pulse: false,
    bank: false,
  });
  const [surgeSteps, setSurgeSteps] = useState({
    paint: false,
    dash: false,
    burst: false,
    orb: false,
  });
  const [glyphSteps, setGlyphSteps] = useState({
    link: false,
    submit: false,
    clear: false,
  });

  // Glyph demo state
  const [glyphSelected, setGlyphSelected] = useState<number[]>([]);
  const [glyphDragging, setGlyphDragging] = useState(false);
  const [glyphClaimed, setGlyphClaimed] = useState<number[]>([]);
  const [glyphWords, setGlyphWords] = useState<Array<{ word: string; points: number }>>([]);
  const [glyphFeedback, setGlyphFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [resetNonce, setResetNonce] = useState(0);

  const currentGuide = GAME_GUIDES[selectedGame];
  const currentMeta = GAMES.find((g) => g.id === selectedGame) || GAMES[0];

  // Reset demo state when switching game or clicking Reset
  useEffect(() => {
    heldKeysRef.current.clear();
    touchVecRef.current = { dx: 0, dy: 0 };
    pendingDashRef.current = false;
    pendingPulseRef.current = false;
    setDemoScore(0);
    setGlyphSelected([]);
    setGlyphFeedback(null);
  }, [selectedGame]);

  const handleResetDemo = () => {
    playSound('click');
    heldKeysRef.current.clear();
    touchVecRef.current = { dx: 0, dy: 0 };
    setDemoScore(0);
    setVaultSteps({ pickup: false, dash: false, pulse: false, bank: false });
    setSurgeSteps({ paint: false, dash: false, burst: false, orb: false });
    setGlyphSteps({ link: false, submit: false, clear: false });
    setGlyphSelected([]);
    setGlyphClaimed([]);
    setGlyphWords([]);
    setGlyphFeedback(null);
    setResetNonce((n) => n + 1);
  };

  // Keyboard listener for Canvas demos (Vault Heist & Color Surge)
  useEffect(() => {
    if (selectedGame === 'glyph_chain') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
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
  }, [selectedGame]);

  // 60fps Local Sandbox Simulation for Vault Heist & Color Surge
  useEffect(() => {
    if (selectedGame === 'glyph_chain') return;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    // Local sandbox state
    const player = {
      x: 68,
      y: DEMO_HEIGHT / 2,
      carrying: 0,
      dashCd: 0,
      pulseCd: 0,
      boostedUntil: 0,
      stunnedUntil: 0,
      paintedCount: 0,
    };

    const cores = [
      { x: 245, y: 95, value: 1, active: true },
      { x: 335, y: 160, value: 3, active: true },
      { x: 430, y: 230, value: 1, active: true },
    ];

    const guard = {
      x: 420,
      y: 110,
      dir: 1,
      stunnedUntil: 0,
    };

    // Color surge 14x8 grid (40px tiles)
    const cols = 14;
    const rows = 8;
    const tileSize = 40;
    const tiles = new Array(cols * rows).fill(0);
    const orbs = [
      { x: 280, y: 80, type: 'speed' as const, active: true },
      { x: 300, y: 240, type: 'splash' as const, active: true },
    ];
    const rival = { x: 460, y: 160, angle: 0 };

    const fxRings: Array<{ x: number; y: number; r: number; color: string; life: number }> = [];

    const paintArea = (cx: number, cy: number, val: number, radTiles: number): number => {
      const c0 = Math.floor(cx / tileSize);
      const r0 = Math.floor(cy / tileSize);
      let gained = 0;
      for (let dr = -radTiles; dr <= radTiles; dr++) {
        for (let dc = -radTiles; dc <= radTiles; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r >= 0 && r < rows && c >= 0 && c < cols) {
            const idx = r * cols + c;
            if (tiles[idx] !== val) {
              tiles[idx] = val;
              gained++;
            }
          }
        }
      }
      return gained;
    };

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      player.dashCd = Math.max(0, player.dashCd - dt);
      player.pulseCd = Math.max(0, player.pulseCd - dt);

      const keys = heldKeysRef.current;
      let dx = touchVecRef.current.dx;
      let dy = touchVecRef.current.dy;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      const mag = Math.hypot(dx, dy);
      if (mag > 1) {
        dx /= mag;
        dy /= mag;
      }

      const wantDash = pendingDashRef.current;
      const wantPulse = pendingPulseRef.current;
      pendingDashRef.current = false;
      pendingPulseRef.current = false;

      if (wantDash && player.dashCd <= 0) {
        player.dashCd = 1.6;
        player.boostedUntil = now + 260;
        playSound('dash');
        fxRings.push({ x: player.x, y: player.y, r: 10, color: '#F59E0B', life: 0.35 });
        if (selectedGame === 'vault_heist') {
          setVaultSteps((s) => (s.dash ? s : { ...s, dash: true }));
        } else {
          setSurgeSteps((s) => (s.dash ? s : { ...s, dash: true }));
        }
      }

      if (wantPulse && player.pulseCd <= 0) {
        player.pulseCd = 2.5;
        playSound('pulse');
        fxRings.push({ x: player.x, y: player.y, r: 16, color: '#10B981', life: 0.45 });
        if (selectedGame === 'vault_heist') {
          if (Math.hypot(guard.x - player.x, guard.y - player.y) < 120) {
            guard.stunnedUntil = now + 2200;
            setDemoScore((sc) => sc + 35);
            setVaultSteps((s) => (s.pulse ? s : { ...s, pulse: true }));
          }
        } else {
          const gained = paintArea(player.x, player.y, 1, 1);
          if (gained > 0) {
            player.paintedCount += gained;
            setDemoScore((sc) => sc + gained * 15);
          }
          setSurgeSteps((s) => (s.burst ? s : { ...s, burst: true }));
        }
      }

      if (player.stunnedUntil <= now) {
        const speed = player.boostedUntil > now ? 360 : 200;
        player.x = Math.max(24, Math.min(DEMO_WIDTH - 24, player.x + dx * speed * dt));
        player.y = Math.max(24, Math.min(DEMO_HEIGHT - 24, player.y + dy * speed * dt));
      }

      // Game-specific simulation
      const laserActive = Math.floor(elapsed / 2.2) % 2 === 1;

      if (selectedGame === 'vault_heist') {
        // Guard patrol
        if (guard.stunnedUntil <= now) {
          guard.y += guard.dir * 85 * dt;
          if (guard.y > DEMO_HEIGHT - 45) guard.dir = -1;
          if (guard.y < 45) guard.dir = 1;
        }

        // Core pickup
        for (const c of cores) {
          if (c.active && player.carrying < 3 && Math.hypot(c.x - player.x, c.y - player.y) < 26) {
            c.active = false;
            player.carrying = Math.min(3, player.carrying + c.value);
            playSound('pickup');
            setDemoScore((sc) => sc + c.value * 20);
            setVaultSteps((s) => (s.pickup ? s : { ...s, pickup: true }));
          }
        }

        // Respawn cores if all collected & none carried
        if (cores.every((c) => !c.active) && player.carrying === 0) {
          cores.forEach((c) => {
            c.active = true;
          });
        }

        // Laser hit
        if (laserActive && Math.abs(player.x - 280) < 12 && player.y > 60 && player.y < 260) {
          if (player.stunnedUntil <= now) {
            player.stunnedUntil = now + 700;
            playSound('hit');
          }
        }

        // Bank at Emerald Vault
        if (player.carrying > 0 && Math.hypot(player.x - 62, player.y - DEMO_HEIGHT / 2) < 46) {
          const banked = player.carrying * 100;
          player.carrying = 0;
          playSound('bank');
          fxRings.push({ x: 62, y: DEMO_HEIGHT / 2, r: 22, color: '#10B981', life: 0.5 });
          setDemoScore((sc) => sc + banked);
          setVaultSteps((s) => (s.bank ? s : { ...s, bank: true }));
        }
      } else {
        // Color Surge painting
        const rad = player.boostedUntil > now ? 1 : 0;
        const gained = paintArea(player.x, player.y, 1, rad);
        if (gained > 0) {
          player.paintedCount += gained;
          setDemoScore((sc) => sc + gained * 12);
          if (player.paintedCount >= 8) {
            setSurgeSteps((s) => (s.paint ? s : { ...s, paint: true }));
          }
        }

        // Rival bot wander
        rival.angle += dt * 1.1;
        rival.x = 420 + Math.cos(rival.angle) * 90;
        rival.y = 160 + Math.sin(rival.angle * 1.3) * 95;
        paintArea(rival.x, rival.y, 2, 0);

        // Orb pickup
        for (const o of orbs) {
          if (o.active && Math.hypot(o.x - player.x, o.y - player.y) < 26) {
            o.active = false;
            playSound('pickup');
            if (o.type === 'speed') {
              player.boostedUntil = now + 2400;
            } else {
              const splash = paintArea(player.x, player.y, 1, 2);
              setDemoScore((sc) => sc + splash * 15);
              fxRings.push({ x: player.x, y: player.y, r: 24, color: '#F59E0B', life: 0.5 });
            }
            setSurgeSteps((s) => (s.orb ? s : { ...s, orb: true }));
            window.setTimeout(() => {
              o.active = true;
            }, 3500);
          }
        }
      }

      // Render Canvas
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, DEMO_WIDTH, DEMO_HEIGHT);

        if (selectedGame === 'color_surge') {
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const val = tiles[r * cols + c];
              const x = c * tileSize;
              const y = r * tileSize;
              ctx.fillStyle =
                val === 1
                  ? 'rgba(16, 185, 129, 0.6)'
                  : val === 2
                  ? 'rgba(244, 63, 94, 0.5)'
                  : '#162238';
              ctx.fillRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
            }
          }
          for (const o of orbs) {
            if (!o.active) continue;
            ctx.beginPath();
            ctx.arc(o.x, o.y, 11, 0, Math.PI * 2);
            ctx.fillStyle = o.type === 'speed' ? '#38BDF8' : '#F59E0B';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#FFFFFF';
            ctx.stroke();
          }

          // Practice Rival
          ctx.fillStyle = '#F43F5E';
          ctx.beginPath();
          ctx.arc(rival.x, rival.y, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#E2E8F0';
          ctx.font = '600 10px Plus Jakarta Sans, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Practice Bot', rival.x, rival.y + 24);
        } else {
          // Grid lines
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.lineWidth = 1;
          for (let x = 0; x <= DEMO_WIDTH; x += 40) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, DEMO_HEIGHT);
            ctx.stroke();
          }
          for (let y = 0; y <= DEMO_HEIGHT; y += 40) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(DEMO_WIDTH, y);
            ctx.stroke();
          }

          // Emerald Vault Zone
          ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(62, DEMO_HEIGHT / 2, 42, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#6EE7B7';
          ctx.font = '700 10px Outfit, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('VAULT', 62, DEMO_HEIGHT / 2 + 56);

          // Laser gate
          ctx.beginPath();
          ctx.moveTo(280, 60);
          ctx.lineTo(280, 260);
          if (laserActive) {
            ctx.strokeStyle = '#EF4444';
            ctx.lineWidth = 5;
            ctx.stroke();
            ctx.strokeStyle = '#FCA5A5';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else {
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Cores
          for (const c of cores) {
            if (!c.active) continue;
            ctx.beginPath();
            ctx.arc(c.x, c.y, c.value > 1 ? 13 : 9, 0, Math.PI * 2);
            ctx.fillStyle = c.value > 1 ? '#F59E0B' : '#FBBF24';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#FEF3C7';
            ctx.stroke();
          }

          // Practice Guard
          ctx.save();
          ctx.translate(guard.x, guard.y);
          ctx.fillStyle = '#E11D48';
          ctx.strokeStyle = '#FDA4AF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -14);
          ctx.lineTo(14, 0);
          ctx.lineTo(0, 14);
          ctx.lineTo(-14, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (guard.stunnedUntil > now) {
            ctx.strokeStyle = '#FACC15';
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, 20, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();
          ctx.fillStyle = '#FDA4AF';
          ctx.font = '600 10px Plus Jakarta Sans, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(guard.stunnedUntil > now ? 'Stunned!' : 'Guard', guard.x, guard.y + 25);
        }

        // FX rings
        for (let i = fxRings.length - 1; i >= 0; i--) {
          const ring = fxRings[i];
          ring.life -= dt;
          ring.r += 110 * dt;
          if (ring.life <= 0) {
            fxRings.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, ring.life * 2);
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Player
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.fillStyle = '#10B981';
        ctx.strokeStyle = '#ECFDF5';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0B1120';
        ctx.fillRect(-6, -3, 12, 4);
        if (player.carrying > 0) {
          for (let c = 0; c < player.carrying; c++) {
            ctx.fillStyle = '#FBBF24';
            ctx.beginPath();
            ctx.arc(-6 + c * 6, -20, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
        ctx.fillStyle = '#E2E8F0';
        ctx.font = '600 10px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('You', player.x, player.y + 24);
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [selectedGame, resetNonce]);

  // Glyph Chain keyboard shortcut support inside demo
  useEffect(() => {
    if (selectedGame !== 'glyph_chain') return;
    const stopDrag = () => setGlyphDragging(false);
    window.addEventListener('pointerup', stopDrag);
    return () => window.removeEventListener('pointerup', stopDrag);
  }, [selectedGame]);

  const tryAddDemoGlyph = (idx: number) => {
    const pos = glyphSelected.indexOf(idx);
    if (pos !== -1) {
      if (pos === glyphSelected.length - 1) {
        setGlyphSelected(glyphSelected.slice(0, -1));
        setGlyphSteps((s) => (s.clear ? s : { ...s, clear: true }));
        playSound('click');
      }
      return;
    }
    if (glyphSelected.length >= 7) return;
    if (glyphSelected.length === 0 || isAdjacent4x4(glyphSelected[glyphSelected.length - 1], idx)) {
      const next = [...glyphSelected, idx];
      setGlyphSelected(next);
      if (next.length >= 3) {
        setGlyphSteps((s) => (s.link ? s : { ...s, link: true }));
      }
      playSound('click');
    }
  };

  const handleSubmitDemoWord = () => {
    if (glyphSelected.length < 3) return;
    const word = glyphSelected.map((i) => DEMO_GLYPH_LETTERS[i].letter).join('');
    if (!isValidGlyphWord(word)) {
      playSound('hit');
      setGlyphFeedback({ ok: false, text: `"${word}" is not in the lexicon. Try STAR, PULSE, GAME, or CORE!` });
      return;
    }
    let base = 0;
    let mult = 1;
    glyphSelected.forEach((i) => {
      base += DEMO_GLYPH_LETTERS[i].points;
      if (DEMO_GLYPH_LETTERS[i].mult > mult) mult = DEMO_GLYPH_LETTERS[i].mult;
    });
    const bonus = glyphSelected.length >= 5 ? 50 : glyphSelected.length === 4 ? 20 : 0;
    const pts = base * mult + bonus;
    playSound('bank');
    setDemoScore((sc) => sc + pts);
    setGlyphClaimed((prev) => Array.from(new Set([...prev, ...glyphSelected])));
    setGlyphWords((prev) => [{ word, points: pts }, ...prev.slice(0, 4)]);
    setGlyphFeedback({ ok: true, text: `Nice! "${word}" scored +${pts} pts!` });
    setGlyphSelected([]);
    setGlyphSteps((s) => (s.submit ? s : { ...s, submit: true }));
  };

  const handleClearDemoWord = () => {
    setGlyphSelected([]);
    setGlyphSteps((s) => (s.clear ? s : { ...s, clear: true }));
    playSound('click');
  };

  useEffect(() => {
    if (selectedGame !== 'glyph_chain') return;
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        return;
      }
      if (e.key === 'Enter' && glyphSelected.length >= 3) {
        e.preventDefault();
        handleSubmitDemoWord();
      } else if (e.key === 'Escape' && glyphSelected.length > 0) {
        e.preventDefault();
        handleClearDemoWord();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleTouchPad = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2;
    const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / maxR));
    const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / maxR));
    touchVecRef.current = { dx, dy };
  };

  const checklist: DemoStep[] =
    selectedGame === 'vault_heist'
      ? [
          { id: 'pickup', label: 'Move to collect an amber Energy Core', done: vaultSteps.pickup },
          { id: 'dash', label: 'Press Space (or tap Dash) to sprint', done: vaultSteps.dash },
          { id: 'pulse', label: 'Press E (or tap Pulse) near the Guard to stun it', done: vaultSteps.pulse },
          { id: 'bank', label: 'Bring the core into the green VAULT circle', done: vaultSteps.bank },
        ]
      : selectedGame === 'color_surge'
      ? [
          { id: 'paint', label: 'Glide across 8+ floor tiles to claim turf', done: surgeSteps.paint },
          { id: 'dash', label: 'Press Space (or tap Dash) for a wide paint streak', done: surgeSteps.dash },
          { id: 'burst', label: 'Press E (or tap Burst) for a 3x3 Splash', done: surgeSteps.burst },
          { id: 'orb', label: 'Pick up a cyan Speed or amber Splash Orb', done: surgeSteps.orb },
        ]
      : [
          { id: 'link', label: 'Click or drag 3+ adjacent letters (e.g. STAR, PULSE, GAME)', done: glyphSteps.link },
          { id: 'submit', label: 'Press Enter or tap Submit Word to score', done: glyphSteps.submit },
          { id: 'clear', label: 'Tap Clear (or click last tile) to undo a chain', done: glyphSteps.clear },
        ];

  const completedCount = checklist.filter((c) => c.done).length;
  const activeGlyphWord = glyphSelected.map((i) => DEMO_GLYPH_LETTERS[i].letter).join('');

  return (
    <div className="space-y-5">
      {/* Game Selector Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-[#0B1120] border border-slate-800 rounded-xl">
          {GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                playSound('click');
                onSelectGame(g.id);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedGame === g.id
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {g.title}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400 font-mono-num">
            Practice Score: <strong className="text-amber-400">{demoScore}</strong>
          </span>
          <button
            type="button"
            onClick={handleResetDemo}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Playable Interactive Sandbox */}
        <div className="lg:col-span-7 bg-[#0B1120] border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Gamepad2 className="w-4 h-4 text-emerald-400" />
                <span>Interactive Practice: {currentMeta.title}</span>
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">{currentGuide.objective}</p>
            </div>
          </div>

          {selectedGame === 'glyph_chain' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>Try connecting: STAR · PULSE · GAME · CORE · ROAM</span>
                <span className="font-mono-num text-emerald-400">
                  {activeGlyphWord ? `Chain: ${activeGlyphWord}` : 'Click or drag tiles'}
                </span>
              </div>

              <div
                className="grid grid-cols-4 gap-2 max-w-xs mx-auto select-none touch-none"
                onPointerLeave={() => setGlyphDragging(false)}
              >
                {DEMO_GLYPH_LETTERS.map((tile, idx) => {
                  const order = glyphSelected.indexOf(idx);
                  const isSel = order !== -1;
                  const isClaimed = glyphClaimed.includes(idx);

                  return (
                    <button
                      key={idx}
                      type="button"
                      onPointerDown={() => {
                        setGlyphDragging(true);
                        tryAddDemoGlyph(idx);
                      }}
                      onPointerEnter={() => {
                        if (glyphDragging) tryAddDemoGlyph(idx);
                      }}
                      className={`relative h-14 rounded-lg border flex flex-col items-center justify-center transition-transform ${
                        isSel
                          ? 'bg-amber-400 text-slate-950 border-amber-200 scale-95 font-bold'
                          : isClaimed
                          ? 'bg-emerald-950/60 border-emerald-600/70 text-emerald-200'
                          : 'bg-[#131C31] border-slate-700 text-white hover:border-slate-500'
                      }`}
                    >
                      <span className="font-display text-lg font-bold leading-none">
                        {tile.letter}
                      </span>
                      <span
                        className={`font-mono-num text-[10px] mt-0.5 ${
                          isSel ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {tile.points}
                      </span>
                      {tile.mult > 1 && (
                        <span
                          className={`absolute top-1 right-1 text-[9px] font-mono-num font-bold ${
                            isSel ? 'text-slate-950' : 'text-amber-400'
                          }`}
                        >
                          {tile.mult}x
                        </span>
                      )}
                      {isSel && (
                        <span className="absolute top-1 left-1.5 text-[9px] font-mono-num font-bold text-slate-900">
                          {order + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClearDemoWord}
                  disabled={glyphSelected.length === 0}
                  className="px-3.5 py-2 rounded-lg border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-40"
                >
                  Clear (Esc)
                </button>
                <button
                  type="button"
                  onClick={handleSubmitDemoWord}
                  disabled={glyphSelected.length < 3}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 disabled:opacity-40"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Submit Word (Enter)</span>
                </button>
              </div>

              {glyphFeedback && (
                <p
                  className={`text-xs text-center font-semibold ${
                    glyphFeedback.ok ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {glyphFeedback.text}
                </p>
              )}

              {glyphWords.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2 pt-1 text-xs text-slate-300">
                  {glyphWords.map((w, i) => (
                    <span key={i} className="font-mono-num">
                      {w.word} (+{w.points})
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="relative rounded-lg overflow-hidden border border-slate-800 bg-[#0F172A]">
              <canvas
                ref={canvasRef}
                width={DEMO_WIDTH}
                height={DEMO_HEIGHT}
                className="w-full h-auto block touch-none"
              />
              {/* Built-in On-Screen Touch/Mouse Pad for instant testing on any device */}
              <div className="px-3 py-2.5 bg-[#131C31] border-t border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      handleTouchPad(e);
                    }}
                    onPointerMove={(e) => {
                      if (e.buttons > 0 || e.pointerType === 'touch') handleTouchPad(e);
                    }}
                    onPointerUp={() => {
                      touchVecRef.current = { dx: 0, dy: 0 };
                    }}
                    onPointerCancel={() => {
                      touchVecRef.current = { dx: 0, dy: 0 };
                    }}
                    className="w-16 h-16 rounded-full bg-[#0B1120] border border-slate-600 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shrink-0"
                    title="Drag to Move"
                  >
                    <div className="w-6 h-6 rounded-full bg-emerald-400/80" />
                  </div>
                  <span className="text-[11px] text-slate-400 leading-snug">
                    Use <strong className="text-slate-200">WASD / Arrows</strong> or drag this pad to move
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      pendingDashRef.current = true;
                    }}
                    className="flex items-center gap-1 px-3 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Dash (Space)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      pendingPulseRef.current = true;
                    }}
                    className="flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>{selectedGame === 'vault_heist' ? 'Pulse (E)' : 'Burst (E)'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Practice Checklist */}
          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">Practice Tasks</span>
              <span className="font-mono-num text-emerald-400">
                {completedCount}/{checklist.length} completed
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {checklist.map((step) => (
                <div
                  key={step.id}
                  className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs ${
                    step.done
                      ? 'bg-emerald-950/30 border-emerald-700/60 text-emerald-200'
                      : 'bg-[#131C31] border-slate-800 text-slate-300'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      step.done ? 'text-emerald-400' : 'text-slate-600'
                    }`}
                  />
                  <span>{step.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Controls Guide & Scoring Rules */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#0B1120] border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display font-bold text-sm text-white">Controls Guide</h4>
              <div className="flex items-center gap-1 p-1 bg-[#131C31] rounded-lg">
                <button
                  type="button"
                  onClick={() => setControlTab('desktop')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                    controlTab === 'desktop'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setControlTab('touch')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                    controlTab === 'touch'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Touch</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {(controlTab === 'desktop'
                ? currentGuide.desktopControls
                : currentGuide.touchControls
              ).map((ctrl) => (
                <div
                  key={ctrl.input}
                  className="p-3 rounded-lg bg-[#131C31] border border-slate-800/80 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-bold text-amber-400">
                      {ctrl.input}
                    </span>
                    <span className="text-xs font-semibold text-white">{ctrl.action}</span>
                  </div>
                  <p className="text-xs text-slate-400">{ctrl.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#0B1120] border border-slate-800 rounded-xl p-4 space-y-3">
            <h4 className="font-display font-bold text-sm text-white">Scoring & Tips</h4>
            <div className="space-y-1.5">
              {currentGuide.scoringRules.map((rule) => (
                <div
                  key={rule.event}
                  className="flex items-center justify-between text-xs py-1 border-b border-slate-800/60 last:border-b-0"
                >
                  <span className="text-slate-300">{rule.event}</span>
                  <span className="font-mono-num font-bold text-emerald-400">{rule.points}</span>
                </div>
              ))}
            </div>
            <ul className="space-y-1.5 pt-2 border-t border-slate-800">
              {currentGuide.proTips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-slate-400 leading-relaxed">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
