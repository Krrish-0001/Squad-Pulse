import React, { useState } from 'react';
import { Check, Coins, Lock, Palette, Sparkles } from 'lucide-react';
import { playSound } from '../lib/audio';
import { COSMETIC_ITEMS, CosmeticSlot } from '../shared/catalog';
import { AvatarConfig, UserPublicProfile } from '../shared/types';
import { AvatarSvg } from './AvatarSvg';

interface AvatarStudioProps {
  profile: UserPublicProfile;
  onUpdateProfile: (next: UserPublicProfile) => Promise<void>;
}

const SLOTS: { id: CosmeticSlot; label: string }[] = [
  { id: 'chassis', label: 'Chassis' },
  { id: 'visor', label: 'Visor' },
  { id: 'crest', label: 'Crest' },
  { id: 'palette', label: 'Palette' },
  { id: 'aura', label: 'Aura' },
];

export const AvatarStudioView: React.FC<AvatarStudioProps> = ({ profile, onUpdateProfile }) => {
  const [activeSlot, setActiveSlot] = useState<CosmeticSlot>('chassis');
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const items = COSMETIC_ITEMS.filter((c) => c.slot === activeSlot);

  const handleEquipOrUnlock = async (itemId: string, costCoins: number, minLevel = 1) => {
    const isUnlocked = profile.unlockedCosmetics.includes(itemId) || costCoins === 0;
    if (!isUnlocked) {
      if (profile.level < minLevel) {
        setNotice(`Requires Level ${minLevel} to unlock this item.`);
        return;
      }
      if (profile.coins < costCoins) {
        setNotice(`Need ${costCoins - profile.coins} more Coins. Complete tasks or matches to earn Coins!`);
        return;
      }
    }

    setSaving(true);
    setNotice(null);
    const nextAvatar: AvatarConfig = { ...profile.avatar, [activeSlot]: itemId };
    const nextUnlocked = isUnlocked
      ? profile.unlockedCosmetics
      : [...profile.unlockedCosmetics, itemId];
    const nextCoins = isUnlocked ? profile.coins : profile.coins - costCoins;

    await onUpdateProfile({
      ...profile,
      avatar: nextAvatar,
      unlockedCosmetics: nextUnlocked,
      coins: nextCoins,
    });
    playSound(isUnlocked ? 'click' : 'like');
    setSaving(false);
  };

  const handleNameSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameInput.trim().slice(0, 40);
    if (!clean) return;
    setSaving(true);
    await onUpdateProfile({ ...profile, displayName: clean });
    playSound('click');
    setNotice('Callsign updated across cloud profile and active squads.');
    setSaving(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Preview Stage */}
      <div className="lg:col-span-4 bg-[#131C31] border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Avatar Studio</h2>
            <p className="text-xs text-slate-400">Live expression synced across matches</p>
          </div>
          <div className="flex items-center gap-1.5 text-amber-400 font-mono-num text-sm font-bold">
            <Coins className="w-4 h-4" />
            <span>{profile.coins}</span>
          </div>
        </div>

        <div className="bg-[#0B1120] border border-slate-800 rounded-xl py-8 flex flex-col items-center justify-center">
          <AvatarSvg avatar={profile.avatar} size={136} />
          <p className="mt-4 font-display text-lg font-bold text-white">{profile.displayName}</p>
          <p className="text-xs text-slate-400 font-mono-num">
            Level {profile.level} · {profile.xp} XP
          </p>
        </div>

        <form onSubmit={handleNameSave} className="space-y-2">
          <label className="block text-xs font-medium text-slate-300">Player Callsign</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              maxLength={32}
              className="flex-1 bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-slate-200 text-slate-950 text-xs font-bold hover:bg-white transition-colors whitespace-nowrap"
            >
              Save
            </button>
          </div>
        </form>

        {notice && (
          <p className="text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-800/50 rounded-lg px-3 py-2">
            {notice}
          </p>
        )}
      </div>

      {/* Right Slot Customizer */}
      <div className="lg:col-span-8 bg-[#131C31] border border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0B1120] rounded-lg w-fit">
          {SLOTS.map((slot) => (
            <button
              key={slot.id}
              type="button"
              onClick={() => setActiveSlot(slot.id)}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                activeSlot === slot.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {slot.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {items.map((item) => {
            const isEquipped = profile.avatar[activeSlot] === item.id;
            const isUnlocked = profile.unlockedCosmetics.includes(item.id) || item.costCoins === 0;
            const levelLocked = Boolean(item.minLevel && profile.level < item.minLevel && !isUnlocked);
            const previewAvatar: AvatarConfig = { ...profile.avatar, [activeSlot]: item.id };

            return (
              <button
                key={item.id}
                type="button"
                disabled={saving}
                onClick={() => handleEquipOrUnlock(item.id, item.costCoins, item.minLevel)}
                className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                  isEquipped
                    ? 'bg-emerald-950/35 border-emerald-500'
                    : 'bg-[#0B1120] border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <AvatarSvg avatar={previewAvatar} size={52} />
                  {item.primaryHex && (
                    <span
                      className="w-6 h-6 rounded-full border border-white/20"
                      style={{ backgroundColor: item.primaryHex }}
                    />
                  )}
                </div>

                <div>
                  <p className="font-display font-bold text-sm text-white">{item.name}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{item.unlockHint}</p>
                </div>

                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold">
                  {isEquipped ? (
                    <span className="flex items-center gap-1 text-emerald-400">
                      <Check className="w-3.5 h-3.5" /> Equipped
                    </span>
                  ) : isUnlocked ? (
                    <span className="flex items-center gap-1 text-slate-200">
                      <Palette className="w-3.5 h-3.5" /> Equip
                    </span>
                  ) : levelLocked ? (
                    <span className="flex items-center gap-1 text-rose-400">
                      <Lock className="w-3.5 h-3.5" /> Level {item.minLevel}
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-amber-400 font-mono-num">
                      <Sparkles className="w-3.5 h-3.5" /> Unlock · {item.costCoins}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
