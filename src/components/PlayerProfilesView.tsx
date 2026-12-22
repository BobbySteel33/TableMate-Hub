import React, { useState } from 'react';
import { PlayerProfile, PlayerArchetype, Player } from '../types/poker';
import { getAvatarForPlayer } from '../utils/avatarData';
import { AvatarPickerModal } from './AvatarPickerModal';
import { Search, UserCheck, Shield, Target, UserPlus, Filter, Award, ChevronRight, Edit3 } from 'lucide-react';

interface PlayerProfilesViewProps {
  profiles: PlayerProfile[];
  onSelectProfile: (profile: PlayerProfile) => void;
  onLinkPreset: (profileId: string, presetId: string) => void;
  onUpdateProfileAvatar?: (profileId: string, avatarId: string, archetype: PlayerArchetype) => void;
}

export const PlayerProfilesView: React.FC<PlayerProfilesViewProps> = ({
  profiles,
  onSelectProfile,
  onLinkPreset,
  onUpdateProfileAvatar
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'All' | 'Most Hands' | '20+ hands'>('All');
  const [editingProfile, setEditingProfile] = useState<PlayerProfile | null>(null);

  const heroProfile = profiles.find(p => p.isHero) || profiles[0];
  const villainProfiles = profiles.filter(p => !p.isHero);

  // Summary counts
  const totalProfiles = profiles.length;
  const regsCount = profiles.filter(p => p.archetype === 'TAG' || p.archetype === 'LAG').length;
  const recsCount = profiles.filter(p => p.archetype === 'FISH' || p.archetype === 'CALLING STATION' || p.archetype === 'STANDARD REC').length;
  
  // Calculate average net BB/100 of villains
  const avgVillainWinrate = villainProfiles.length > 0
    ? villainProfiles.reduce((acc, p) => acc + p.winrateBB100, 0) / villainProfiles.length
    : -231.0;

  // Filter villains
  const filteredVillains = villainProfiles.filter(p => {
    if (searchQuery.trim() && !p.name.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    if (filterMode === '20+ hands' && p.handsCount < 20) return false;
    return true;
  }).sort((a, b) => {
    if (filterMode === 'Most Hands') return b.handsCount - a.handsCount;
    return 0;
  });

  const getArchetypeBadgeClass = (archetype: PlayerArchetype) => {
    switch (archetype) {
      case 'TAG':
        return 'bg-emerald-950/80 text-emerald-400 border-emerald-600/50';
      case 'LAG':
        return 'bg-yellow-950/80 text-yellow-400 border-yellow-600/50';
      case 'FISH':
        return 'bg-orange-950/80 text-orange-400 border-orange-600/50';
      case 'CALLING STATION':
        return 'bg-amber-950/80 text-amber-400 border-amber-600/50';
      case 'MANIAC':
        return 'bg-purple-950/80 text-purple-400 border-purple-600/50';
      default:
        return 'bg-gray-800 text-gray-300 border-gray-600';
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0D0E11] text-gray-200 select-none overflow-y-auto p-8 space-y-6">
      
      {/* Top Stats Summary Strip */}
      <div className="grid grid-cols-5 gap-4">
        <div className="bg-[#14161E] border border-[#232733] rounded-xl p-4">
          <div className="text-2xl font-black text-white font-mono">{totalProfiles}</div>
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-1">ON FILE</div>
        </div>
        <div className="bg-[#14161E] border border-[#232733] rounded-xl p-4">
          <div className="text-2xl font-black text-white font-mono">{regsCount}</div>
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-1">REGS</div>
        </div>
        <div className="bg-[#14161E] border border-[#232733] rounded-xl p-4">
          <div className="text-2xl font-black text-white font-mono">{recsCount}</div>
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-1">RECREATIONAL</div>
        </div>
        <div className="bg-[#14161E] border border-[#232733] rounded-xl p-4">
          <div className="text-2xl font-black text-emerald-400 font-mono">0</div>
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-1">WANTED +EV</div>
        </div>
        <div className="bg-[#14161E] border border-[#232733] rounded-xl p-4">
          <div className="text-2xl font-black text-red-400 font-mono">{avgVillainWinrate.toFixed(1)}</div>
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-1">NET BB/100 AVG</div>
        </div>
      </div>

      {/* Hero Showcase Card */}
      {heroProfile && (
        <div className="bg-[#14161E] border border-[#252937] rounded-2xl p-6 flex items-center space-x-8 shadow-xl">
          
          {/* Hero Avatar Capsule */}
          <div className="w-40 h-40 bg-[#D4BA9E] rounded-2xl flex flex-col items-center justify-center relative overflow-hidden shadow-inner border border-white/20">
            <div className="w-20 h-20 rounded-full bg-[#523A28] flex items-center justify-center text-3xl font-black text-white shadow-lg">
              YOU
            </div>
            <div className="mt-2 text-xs font-bold text-slate-900 tracking-wider">HERO</div>
          </div>

          {/* Hero Profile Details */}
          <div className="flex-1 space-y-4">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-widest text-gray-400">
                YOUR FILE · HERO
              </div>
              <div className="flex items-center space-x-3 mt-1">
                <h2 className="text-3xl font-black text-white">{heroProfile.name}</h2>
                <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold tracking-wider border ${getArchetypeBadgeClass(heroProfile.archetype)}`}>
                  {heroProfile.archetype}
                </span>
                <span className="text-xs text-gray-400 font-mono">1 SCREEN NAME · {heroProfile.handsCount} HANDS</span>
              </div>
            </div>

            {/* Core Stats Line */}
            <div className="flex items-center space-x-8 pt-1">
              <div>
                <div className="text-2xl font-black text-emerald-400 font-mono">
                  +{heroProfile.winrateBB100.toFixed(1)}
                </div>
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">BB/100</div>
              </div>
              <div>
                <div className="text-2xl font-black text-white font-mono">{heroProfile.vpip}</div>
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">VPIP</div>
              </div>
              <div>
                <div className="text-2xl font-black text-white font-mono">{heroProfile.pfr}</div>
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">PFR</div>
              </div>
              <div>
                <div className="text-2xl font-black text-white font-mono">{heroProfile.threeBet}</div>
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">3-BET</div>
              </div>
              <div>
                <div className="text-2xl font-black text-white font-mono">{heroProfile.wtsd}</div>
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">WTSD</div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-gray-400 italic">{heroProfile.notes}</span>
              <button
                onClick={() => onSelectProfile(heroProfile)}
                className="px-4 py-2 bg-primary hover:bg-primary-hover text-white text-xs font-bold rounded-lg shadow-md transition flex items-center space-x-1.5"
              >
                <span>Open my profile and leaks</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

          </div>

        </div>
      )}

      {/* Villain Subjects Header & Filter */}
      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center space-x-3">
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search subjects..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-[#161922] border border-[#2B303E] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex bg-[#161922] p-0.5 rounded-lg border border-[#2B303E] text-xs">
            {(['All', 'Most Hands', '20+ hands'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setFilterMode(tab)}
                className={`px-3 py-1 rounded transition ${filterMode === tab ? 'bg-[#293040] text-white font-bold' : 'text-gray-400'}`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <span className="text-xs text-gray-400 font-mono">
          {filteredVillains.length} SUBJECTS (HERO EXCLUDED)
        </span>
      </div>

      {/* Villain Grid */}
      <div className="grid grid-cols-4 gap-4">
        {filteredVillains.map(villain => {
          const avatar = getAvatarForPlayer(villain.name, villain.archetype, villain.avatarSeed);

          return (
            <div
              key={villain.id}
              onClick={() => onSelectProfile(villain)}
              className="bg-[#14161E] border border-[#252937] hover:border-primary rounded-xl overflow-hidden cursor-pointer transition shadow-lg group flex flex-col justify-between"
            >
              {/* Top Bar with Identifier & Archetype */}
              <div className="p-3 bg-[#181B24] border-b border-[#252937] flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-gray-300 truncate">
                  {villain.name}
                </span>
                <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase border ${getArchetypeBadgeClass(villain.archetype)}`}>
                  {villain.archetype}
                </span>
              </div>

              {/* Avatar & Main Metric */}
              <div className="p-4 flex items-center space-x-4">
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingProfile(villain);
                  }}
                  title="Click to assign character avatar"
                  className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${avatar.bgGradient} flex items-center justify-center text-2xl shadow-inner border border-white/10 group-hover:scale-105 transition hover:border-primary`}
                >
                  {avatar.iconSymbol}
                </div>

                <div>
                  <div className="text-lg font-black font-mono text-red-400">
                    {villain.winrateBB100.toFixed(1)} <span className="text-[10px] text-gray-400">BB/100</span>
                  </div>
                  <div className="text-[11px] text-gray-400 font-mono">
                    {villain.handsCount} hands
                  </div>
                </div>
              </div>

              {/* Bottom Stats Footer */}
              <div className="px-4 py-2.5 bg-[#111319] border-t border-[#222631] grid grid-cols-3 text-center text-xs">
                <div>
                  <div className="font-mono font-bold text-white">{villain.vpip}</div>
                  <div className="text-[9px] text-gray-500 uppercase font-semibold">VPIP</div>
                </div>
                <div>
                  <div className="font-mono font-bold text-white">{villain.pfr}</div>
                  <div className="text-[9px] text-gray-500 uppercase font-semibold">PFR</div>
                </div>
                <div>
                  <div className="font-mono font-bold text-white">{villain.wtsd}</div>
                  <div className="text-[9px] text-gray-500 uppercase font-semibold">WTSD</div>
                </div>
              </div>

            </div>
          );
        })}
      </div>

      {/* Avatar Picker Modal */}
      {editingProfile && (
        <AvatarPickerModal
          isOpen={!!editingProfile}
          onClose={() => setEditingProfile(null)}
          player={{
            id: editingProfile.id,
            name: editingProfile.name,
            position: 'BTN',
            seatNumber: 1,
            chipStack: 200,
            chipStackBB: 100,
            isHero: false,
            archetype: editingProfile.archetype,
            avatarSeed: editingProfile.avatarSeed
          }}
          onSaveAvatar={(pId, aId, arch) => {
            if (onUpdateProfileAvatar) {
              onUpdateProfileAvatar(pId, aId, arch);
            }
          }}
        />
      )}

    </div>
  );
};
