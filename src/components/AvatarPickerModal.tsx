import React from 'react';
import { Player, PlayerArchetype } from '../types/poker';
import { AVATAR_BATCH, PokerAvatar, getAvatarForPlayer } from '../utils/avatarData';
import { X, Check, Shield, User } from 'lucide-react';

interface AvatarPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Player | null;
  onSaveAvatar: (playerId: string, avatarId: string, archetype: PlayerArchetype) => void;
}

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  isOpen,
  onClose,
  player,
  onSaveAvatar
}) => {
  if (!isOpen || !player) return null;

  const currentAvatar = getAvatarForPlayer(player.name, player.archetype, player.avatarSeed);
  const [selectedAvatarId, setSelectedAvatarId] = React.useState<string>(player.avatarSeed || currentAvatar.id);
  const [selectedArchetype, setSelectedArchetype] = React.useState<PlayerArchetype>(player.archetype || 'STANDARD REC');

  const archetypes: PlayerArchetype[] = [
    'TAG',
    'LAG',
    'FISH',
    'CALLING STATION',
    'MANIAC',
    'NIT',
    'STANDARD REC'
  ];

  const handleSelect = (avatar: PokerAvatar) => {
    setSelectedAvatarId(avatar.id);
    setSelectedArchetype(avatar.defaultArchetype);
  };

  const handleSave = () => {
    onSaveAvatar(player.id, selectedAvatarId, selectedArchetype);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-2xl bg-[#12141A] border border-[#262B36] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-gray-200">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#222631] bg-[#161820]">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center space-x-2">
              <span>Assign Avatar & Archetype</span>
              <span className="text-primary font-mono">· {player.name} ({player.position})</span>
            </h2>
            <p className="text-[11px] text-gray-400">Choose a character archetype & avatar for this player</p>
          </div>

          <button onClick={onClose} className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-[#222631] transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: Avatar Grid */}
        <div className="p-6 overflow-y-auto max-h-[70vh] space-y-5">
          
          {/* Archetype Selector */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-2">
              Player Archetype
            </label>
            <div className="flex flex-wrap gap-1.5">
              {archetypes.map(arch => (
                <button
                  key={arch}
                  onClick={() => setSelectedArchetype(arch)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                    selectedArchetype === arch
                      ? 'bg-primary border-primary text-white shadow-md'
                      : 'bg-[#181B24] border-[#292F3E] text-gray-400 hover:text-white'
                  }`}
                >
                  {arch}
                </button>
              ))}
            </div>
          </div>

          {/* Avatars Grid */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-2">
              Select Character Avatar (12 Available)
            </label>
            
            <div className="grid grid-cols-3 gap-3">
              {AVATAR_BATCH.map(avatar => {
                const isSelected = selectedAvatarId === avatar.id;

                return (
                  <button
                    key={avatar.id}
                    onClick={() => handleSelect(avatar)}
                    className={`p-3 rounded-xl border text-left flex items-start space-x-3 transition-all relative group ${
                      isSelected
                        ? 'bg-[#1C202C] border-primary ring-2 ring-primary/40 shadow-lg'
                        : 'bg-[#14161E] border-[#252937] hover:border-gray-500'
                    }`}
                  >
                    {/* Avatar Icon Circle */}
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${avatar.bgGradient} flex items-center justify-center text-2xl shadow-inner border border-white/10 shrink-0 group-hover:scale-105 transition-transform`}>
                      {avatar.iconSymbol}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-1">
                        <span className="font-bold text-xs text-white truncate">{avatar.name}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-black/40 text-primary inline-block mt-0.5">
                        {avatar.label}
                      </span>
                      <p className="text-[10px] text-gray-400 line-clamp-2 mt-1 leading-tight">
                        {avatar.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#222631] bg-[#161820] flex items-center justify-between">
          <span className="text-[11px] text-gray-400">Persists across sessions for this player</span>
          <div className="flex space-x-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-[#222734] hover:bg-[#2B3142] text-gray-300 hover:text-white text-xs font-semibold rounded-lg transition"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-5 py-2 bg-primary hover:bg-primary-hover text-white text-xs font-bold rounded-lg shadow-md transition"
            >
              Apply Avatar
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
