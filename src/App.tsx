import React, { useState, useEffect, useCallback } from 'react';
import {
  HandRecord,
  Session,
  PlayerProfile,
  SpotStatistic,
  Position
} from './types/poker';
import {
  initializeStorage,
  getAllHands,
  getAllSessions,
  getAllProfiles,
  getCustomPresets,
  getSettings,
  saveHand,
  saveMultipleHands,
  deleteHand,
  deleteHands,
  saveSession,
  saveProfile,
  saveSettings,
  saveCustomPreset,
  AppSettings,
  DEFAULT_SETTINGS
} from './utils/storage';
import { RangePreset } from './utils/rangeMatrixUtils';
import { evaluateShowdownResult, normalizeWinnersList } from './utils/showdownEvaluator';
import { SAMPLE_HANDS } from './data/sampleHands';
import { HandLibraryView } from './components/HandLibraryView';
import { InteractiveReplayer } from './components/InteractiveReplayer';
import { PlayerProfilesView } from './components/PlayerProfilesView';
import { MySpotsView } from './components/MySpotsView';
import { SpotBuilderView, HYPOTHETICAL_SESSION_ID, HYPOTHETICAL_SESSION_NAME } from './components/SpotBuilderView';
import { VoiceHandModal } from './components/VoiceHandModal';
import { AI_VOICE_SESSION_ID, AI_VOICE_SESSION_NAME } from './utils/geminiHandParser';
import { HandImporterModal } from './components/HandImporterModal';
import { SettingsModal } from './components/SettingsModal';
import {
  Library,
  PlaySquare,
  FlaskConical,
  Mic,
  Sparkles,
  Users,
  Target,
  PlusCircle,
  Settings as SettingsIcon,
  Flame,
  UploadCloud,
  CheckCircle2
} from 'lucide-react';

function normalizeHandRecord(hand: HandRecord): { hand: HandRecord; changed: boolean } {
  let changed = false;
  const updated: HandRecord = { ...hand, players: [...hand.players], actions: [...hand.actions] };

  // 1. Fix position if 8-max and Hero was mistakenly labeled HJ instead of CO
  const btnPlayer = updated.players.find(p => p.position === 'BTN');
  const btnSeat = btnPlayer ? btnPlayer.seatNumber : 8;
  const sortedSeats = updated.players.map(p => p.seatNumber).sort((a, b) => a - b);
  const n = sortedSeats.length;

  if (n === 8) {
    const btnIdx = sortedSeats.indexOf(btnSeat) >= 0 ? sortedSeats.indexOf(btnSeat) : 0;
    const order: Position[] = ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'LJ', 'HJ', 'CO'];
    for (let i = 0; i < n; i++) {
      const s = sortedSeats[(btnIdx + i) % n];
      const correctPos = order[i];
      const pIdx = updated.players.findIndex(p => p.seatNumber === s);
      if (pIdx >= 0 && updated.players[pIdx].position !== correctPos) {
        updated.players[pIdx] = { ...updated.players[pIdx], position: correctPos };
        changed = true;
      }
    }
    const heroPlayer = updated.players.find(p => p.seatNumber === updated.heroSeat);
    if (heroPlayer && updated.heroPosition !== heroPlayer.position) {
      updated.heroPosition = heroPlayer.position;
      changed = true;
    }
    // Update playerPosition on actions
    for (let i = 0; i < updated.actions.length; i++) {
      const act = updated.actions[i];
      const pl = updated.players.find(p => p.seatNumber === act.playerSeat);
      if (pl && act.playerPosition !== pl.position) {
        updated.actions[i] = { ...act, playerPosition: pl.position };
        changed = true;
      }
    }
  }

  // 2. Ensure flop, turn, river deal actions exist if board exists but actions only has preflop
  const hasFlopAction = updated.actions.some(a => a.street === 'flop');
  const hasTurnAction = updated.actions.some(a => a.street === 'turn');
  const hasRiverAction = updated.actions.some(a => a.street === 'river');
  const runningPot = updated.actions[updated.actions.length - 1]?.potAfter || updated.totalPot;
  const bb = updated.bigBlind || 2;

  if (updated.flop && !hasFlopAction) {
    const firstPostFlopIdx = updated.actions.findIndex(a => a.street === 'turn' || a.street === 'river');
    const insertIdx = firstPostFlopIdx >= 0 ? firstPostFlopIdx : updated.actions.length;
    updated.actions.splice(insertIdx, 0, {
      id: `act_deal_flop_${updated.id}`,
      street: 'flop',
      playerSeat: updated.heroSeat,
      playerPosition: updated.heroPosition,
      playerName: 'Dealer',
      actionType: 'check',
      amount: 0,
      amountBB: 0,
      potAfter: runningPot,
      potAfterBB: Math.round((runningPot / bb) * 10) / 10,
      isHero: false,
      description: `Flop dealt: [${updated.flop[0].rank}${updated.flop[0].suit} ${updated.flop[1].rank}${updated.flop[1].suit} ${updated.flop[2].rank}${updated.flop[2].suit}]`
    });
    changed = true;
  }

  if (updated.turn && !hasTurnAction) {
    const firstPostTurnIdx = updated.actions.findIndex(a => a.street === 'river');
    const insertIdx = firstPostTurnIdx >= 0 ? firstPostTurnIdx : updated.actions.length;
    updated.actions.splice(insertIdx, 0, {
      id: `act_deal_turn_${updated.id}`,
      street: 'turn',
      playerSeat: updated.heroSeat,
      playerPosition: updated.heroPosition,
      playerName: 'Dealer',
      actionType: 'check',
      amount: 0,
      amountBB: 0,
      potAfter: runningPot,
      potAfterBB: Math.round((runningPot / bb) * 10) / 10,
      isHero: false,
      description: `Turn dealt: [${updated.turn.rank}${updated.turn.suit}]`
    });
    changed = true;
  }

  if (updated.river && !hasRiverAction) {
    updated.actions.push({
      id: `act_deal_river_${updated.id}`,
      street: 'river',
      playerSeat: updated.heroSeat,
      playerPosition: updated.heroPosition,
      playerName: 'Dealer',
      actionType: 'check',
      amount: 0,
      amountBB: 0,
      potAfter: runningPot,
      potAfterBB: Math.round((runningPot / bb) * 10) / 10,
      isHero: false,
      description: `River dealt: [${updated.river.rank}${updated.river.suit}]`
    });
    changed = true;
  }

  // 3. Add showdown actions if showdown cards exist but no showdown action in actions
  if (updated.showdownCards && Object.keys(updated.showdownCards).length > 0 && !updated.actions.some(a => a.actionType === 'showdown')) {
    for (const [pName, cards] of Object.entries(updated.showdownCards)) {
      const pl = updated.players.find(p => p.name.toLowerCase() === pName.toLowerCase() || p.position === pName);
      updated.actions.push({
        id: `act_showdown_${pName}_${updated.id}`,
        street: 'river',
        playerSeat: pl?.seatNumber || updated.heroSeat,
        playerPosition: pl?.position || 'UTG',
        playerName: pName,
        actionType: 'showdown',
        amount: 0,
        amountBB: 0,
        potAfter: runningPot,
        potAfterBB: Math.round((runningPot / bb) * 10) / 10,
        isHero: pName.toLowerCase() === 'hero',
        description: `${pName} shows [${cards[0].rank}${cards[0].suit} ${cards[1].rank}${cards[1].suit}]`
      });
      changed = true;
    }
  }

  // 4. Repair legacy cached sample hands whose stacks/actions/potType had math errors (preserving user ranges/avatars/notes)
  if (updated.id === 'hand_vinton_aa' && (updated.potType === 'SRP' || updated.totalPot === 330 || updated.won)) {
    const cleanSample = SAMPLE_HANDS.find(h => h.id === 'hand_vinton_aa');
    if (cleanSample) {
      updated.potType = cleanSample.potType;
      updated.totalPot = cleanSample.totalPot;
      updated.totalPotBB = cleanSample.totalPotBB;
      updated.effectiveStack = cleanSample.effectiveStack;
      updated.effectiveStackBB = cleanSample.effectiveStackBB;
      updated.actions = cleanSample.actions.map(a => ({ ...a }));
      updated.players = cleanSample.players.map(sp => {
        const existing = updated.players.find(p => p.id === sp.id || p.seatNumber === sp.seatNumber);
        return existing
          ? { ...sp, avatarSeed: existing.avatarSeed, archetype: existing.archetype || sp.archetype }
          : { ...sp };
      });
      // Re-append showdown action so BTN cards reveal at the final step
      const btnPlayer = updated.players.find(p => p.position === 'BTN');
      if (btnPlayer && cleanSample.showdownCards.BTN) {
        const c = cleanSample.showdownCards.BTN;
        updated.actions.push({
          id: `act_showdown_BTN_${updated.id}`,
          street: 'river',
          playerSeat: btnPlayer.seatNumber,
          playerPosition: btnPlayer.position,
          playerName: btnPlayer.name,
          actionType: 'showdown',
          amount: 0,
          amountBB: 0,
          potAfter: cleanSample.totalPot,
          potAfterBB: cleanSample.totalPotBB,
          isHero: false,
          description: `BTN shows [${c[0].rank}${c[0].suit} ${c[1].rank}${c[1].suit}]`
        });
      }
      changed = true;
    }
  }

  // 5. Deduplicate duplicate winners (e.g. SHOW DOWN + SUMMARY lines) and enrich hand rank
  const normalizedWinners = normalizeWinnersList(updated);
  if (normalizedWinners.changed) {
    updated.winners = normalizedWinners.winners;
    changed = true;
  }

  // 6. Authoritatively verify showdown winner, hand rank, and Hero net result using 7-card evaluator
  const verifiedShowdown = evaluateShowdownResult(updated);
  if (verifiedShowdown) {
    const curWinnerKey = (updated.winners || [])
      .map(w => `${w.name}:${w.position}:${w.handRankDescription || ''}`)
      .join('|');
    const newWinnerKey = verifiedShowdown.winners
      .map(w => `${w.name}:${w.position}:${w.handRankDescription || ''}`)
      .join('|');
    const signMismatch =
      (verifiedShowdown.won && (updated.netResult || 0) < 0) ||
      (!verifiedShowdown.won && (updated.netResult || 0) > 0);

    if (curWinnerKey !== newWinnerKey || updated.won !== verifiedShowdown.won || signMismatch) {
      updated.winners = verifiedShowdown.winners;
      if (updated.won !== verifiedShowdown.won || signMismatch || updated.netResult === 0) {
        updated.won = verifiedShowdown.won;
        updated.netResult = verifiedShowdown.netResult;
        updated.netResultBB = verifiedShowdown.netResultBB;
      }
      updated.totalPot = verifiedShowdown.totalPot;
      updated.totalPotBB = verifiedShowdown.totalPotBB;
      changed = true;
    }
  }

  return { hand: updated, changed };
}

export default function App() {
  const [activeView, setActiveView] = useState<'library' | 'replayer' | 'builder' | 'players' | 'spots'>('library');
  const [hands, setHands] = useState<HandRecord[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [profiles, setProfiles] = useState<PlayerProfile[]>([]);
  const [customPresets, setCustomPresets] = useState<RangePreset[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  
  const [selectedHandId, setSelectedHandId] = useState<string | null>(null);
  const [builderInitialHand, setBuilderInitialHand] = useState<HandRecord | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isImporterOpen, setIsImporterOpen] = useState(false);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Detect optional AI Edition URL launch (?mode=ai or ?ai=1)
  const launchedInAIMode = useCallback(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('mode') === 'ai' || params.get('ai') === '1';
    } catch {
      return false;
    }
  }, []);

  // Load data from IndexedDB
  const refreshData = useCallback(async () => {
    try {
      await initializeStorage();
      const [allH, allS, allP, allPresets, appSettings] = await Promise.all([
        getAllHands(),
        getAllSessions(),
        getAllProfiles(),
        getCustomPresets(),
        getSettings()
      ]);

      // Auto-normalize any hands that need position or street action repairs
      let handsModified = false;
      const normalizedHands = allH.map(h => {
        const { hand: normHand, changed } = normalizeHandRecord(h);
        if (changed) handsModified = true;
        return normHand;
      });

      if (handsModified) {
        saveMultipleHands(normalizedHands).catch(e => console.error('Failed to auto-save normalized hands', e));
      }

      setHands(normalizedHands);
      setSessions(allS);
      setProfiles(allP);
      setCustomPresets(allPresets);
      if (launchedInAIMode() && !appSettings.aiVoiceModeEnabled) {
        const aiEnabledSettings: AppSettings = { ...appSettings, aiVoiceModeEnabled: true };
        setSettings(aiEnabledSettings);
        saveSettings(aiEnabledSettings).catch(() => {});
      } else {
        setSettings(appSettings);
      }

      // Default selected hand to first hand
      if (normalizedHands.length > 0 && !selectedHandId) {
        setSelectedHandId(normalizedHands[0].id);
      }
    } catch (err) {
      console.error('Error initializing data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedHandId]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Selected Hand Object
  const selectedHand = hands.find(h => h.id === selectedHandId) || hands[0] || null;

  // Hand selection from Library
  const handleSelectHand = (hand: HandRecord) => {
    setSelectedHandId(hand.id);
    setActiveView('replayer');
  };

  // Hand update (notes, tags, street ranges)
  const handleUpdateHand = async (updatedHand: HandRecord) => {
    await saveHand(updatedHand);
    setHands(prev => prev.map(h => (h.id === updatedHand.id ? updatedHand : h)));
  };

  // Save a newly built hypothetical or AI-dictated spot and launch it directly in the Interactive Replayer
  const handleSaveHypotheticalHand = async (newHand: HandRecord) => {
    await saveHand(newHand);
    const updatedHands = [newHand, ...hands];
    setHands(updatedHands);

    const targetSessionId =
      newHand.sessionId === AI_VOICE_SESSION_ID ? AI_VOICE_SESSION_ID : HYPOTHETICAL_SESSION_ID;
    const targetSessionName =
      targetSessionId === AI_VOICE_SESSION_ID ? AI_VOICE_SESSION_NAME : HYPOTHETICAL_SESSION_NAME;
    const targetRoom =
      targetSessionId === AI_VOICE_SESSION_ID ? 'AI Voice Lab' : 'Hypothetical Lab';

    const sessionHands = updatedHands.filter(h => h.sessionId === targetSessionId);
    const existingSession = sessions.find(s => s.id === targetSessionId);
    const updatedSession: Session = {
      id: targetSessionId,
      name: targetSessionName,
      date: new Date().toISOString().split('T')[0],
      room: targetRoom,
      stakes: newHand.stakes,
      handCount: sessionHands.length,
      netResultBB: Math.round(sessionHands.reduce((acc, h) => acc + (h.netResultBB || 0), 0) * 10) / 10,
      netResultUSD: Math.round(sessionHands.reduce((acc, h) => acc + (h.netResult || 0), 0) * 100) / 100
    };
    await saveSession(updatedSession);
    if (existingSession) {
      setSessions(prev => prev.map(s => (s.id === targetSessionId ? updatedSession : s)));
    } else {
      setSessions(prev => [updatedSession, ...prev]);
    }

    setBuilderInitialHand(null);
    setSelectedHandId(newHand.id);
    setActiveView('replayer');
  };

  const handleOpenBlankSpotBuilder = () => {
    setBuilderInitialHand(null);
    setActiveView('builder');
  };

  const handleCloneHandInBuilder = (handToClone: HandRecord) => {
    setBuilderInitialHand(handToClone);
    setActiveView('builder');
  };

  // Import complete handler
  const handleImportComplete = async (importedHands: HandRecord[], newSession: Session) => {
    await saveMultipleHands(importedHands);
    await saveSession(newSession);
    setHands(prev => [...importedHands, ...prev]);
    setSessions(prev => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    if (importedHands.length > 0) {
      setSelectedHandId(importedHands[0].id);
    }
    setActiveView('library');
  };

  // Spot selection from My Spots view
  const handleSelectSpot = (spot: SpotStatistic) => {
    // If matching hands exist, filter library or open hand
    if (spot.matchingHandIds.length > 0) {
      const match = hands.find(h => spot.matchingHandIds.includes(h.id));
      if (match) {
        setSelectedHandId(match.id);
        setActiveView('replayer');
        return;
      }
    }
    setActiveView('library');
  };

  // Save custom preset
  const handleSaveCustomPreset = async (preset: RangePreset) => {
    await saveCustomPreset(preset);
    setCustomPresets(prev => [...prev, preset]);
  };

  // Update Profile Avatar
  const handleUpdateProfileAvatar = async (profileId: string, avatarId: string, archetype: any) => {
    const updatedProfiles = profiles.map(p => {
      if (p.id === profileId) {
        return { ...p, avatarSeed: avatarId, archetype };
      }
      return p;
    });
    setProfiles(updatedProfiles);
    const target = updatedProfiles.find(p => p.id === profileId);
    if (target) {
      await saveProfile(target);
    }
  };

  // Delete hands
  const handleDeleteHands = async (ids: string[]) => {
    const idSet = new Set(ids);
    setHands(prev => prev.filter(h => !idSet.has(h.id)));
    if (selectedHand && idSet.has(selectedHand.id)) {
      setSelectedHandId(null);
      setActiveView('library');
    }
    try {
      await deleteHands(ids);
    } catch (err) {
      console.error('Failed to delete hands from IndexedDB', err);
    }
  };

  const handleDeleteHand = async (id: string) => {
    await handleDeleteHands([id]);
  };

  // Update Settings
  const handleUpdateSettings = async (newSettings: AppSettings) => {
    setSettings(newSettings);
    await saveSettings(newSettings);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#0D0E11] text-gray-400">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-semibold uppercase tracking-wider">Loading Session Data...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen bg-[#0D0E11] text-gray-200 overflow-hidden font-sans">
      
      {/* Far-Left Navigation Sidebar (modeled on screenshots) */}
      <aside className="w-14 shrink-0 bg-[#0A0B0E] border-r border-[#1B1E26] flex flex-col items-center justify-between py-4 z-40 select-none">
        
        {/* Top: Logo & Main Navigation */}
        <div className="flex flex-col items-center space-y-6">
          
          {/* App Logo */}
          <button
            onClick={() => setActiveView('library')}
            title="Railbird Poker Replayer"
            className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-orange-700 flex items-center justify-center text-white shadow-lg shadow-orange-950/50 hover:scale-105 transition"
          >
            <Flame className="w-5 h-5 fill-white" />
          </button>

          {/* Navigation Nav Icons */}
          <nav className="flex flex-col space-y-2">
            
            {/* Hand Library */}
            <button
              onClick={() => setActiveView('library')}
              title="Hand Library"
              className={`p-2.5 rounded-xl transition relative group ${
                activeView === 'library'
                  ? 'bg-[#1E2330] text-primary'
                  : 'text-gray-400 hover:text-white hover:bg-[#151720]'
              }`}
            >
              <Library className="w-5 h-5" />
              {activeView === 'library' && (
                <span className="absolute left-0 top-2 bottom-2 w-0.5 bg-primary rounded-r" />
              )}
            </button>

            {/* Replayer */}
            <button
              onClick={() => setActiveView('replayer')}
              title="Interactive Hand Replayer"
              className={`p-2.5 rounded-xl transition relative group ${
                activeView === 'replayer'
                  ? 'bg-[#1E2330] text-primary'
                  : 'text-gray-400 hover:text-white hover:bg-[#151720]'
              }`}
            >
              <PlaySquare className="w-5 h-5" />
              {activeView === 'replayer' && (
                <span className="absolute left-0 top-2 bottom-2 w-0.5 bg-primary rounded-r" />
              )}
            </button>

            {/* Hypothetical Spot Builder */}
            <button
              onClick={handleOpenBlankSpotBuilder}
              title="Hypothetical Spot Builder (Blank Slate)"
              className={`p-2.5 rounded-xl transition relative group ${
                activeView === 'builder'
                  ? 'bg-[#1E2330] text-primary'
                  : 'text-gray-400 hover:text-white hover:bg-[#151720]'
              }`}
            >
              <FlaskConical className="w-5 h-5" />
              {activeView === 'builder' && (
                <span className="absolute left-0 top-2 bottom-2 w-0.5 bg-primary rounded-r" />
              )}
            </button>

            {/* Optional AI Voice Hand Setup (visible when AI Voice Mode is enabled) */}
            {settings.aiVoiceModeEnabled && (
              <button
                onClick={() => setIsVoiceModalOpen(true)}
                title="Talk the Hand — AI Voice Setup (Gemini)"
                className={`p-2.5 rounded-xl transition relative group ${
                  isVoiceModalOpen
                    ? 'bg-primary text-white shadow-lg shadow-orange-950/50'
                    : 'bg-primary/15 text-primary hover:bg-primary hover:text-white border border-primary/30'
                }`}
              >
                <Mic className="w-5 h-5" />
              </button>
            )}

            {/* Player Profiles */}
            <button
              onClick={() => setActiveView('players')}
              title="Player Profiles & Archetypes"
              className={`p-2.5 rounded-xl transition relative group ${
                activeView === 'players'
                  ? 'bg-[#1E2330] text-primary'
                  : 'text-gray-400 hover:text-white hover:bg-[#151720]'
              }`}
            >
              <Users className="w-5 h-5" />
              {activeView === 'players' && (
                <span className="absolute left-0 top-2 bottom-2 w-0.5 bg-primary rounded-r" />
              )}
            </button>

            {/* My Spots */}
            <button
              onClick={() => setActiveView('spots')}
              title="My Spots Breakdown"
              className={`p-2.5 rounded-xl transition relative group ${
                activeView === 'spots'
                  ? 'bg-[#1E2330] text-primary'
                  : 'text-gray-400 hover:text-white hover:bg-[#151720]'
              }`}
            >
              <Target className="w-5 h-5" />
              {activeView === 'spots' && (
                <span className="absolute left-0 top-2 bottom-2 w-0.5 bg-primary rounded-r" />
              )}
            </button>

          </nav>
        </div>

        {/* Bottom: Optional AI Mode Toggle, Import & Settings */}
        <div className="flex flex-col items-center space-y-3">

          {/* Quick Toggle for Optional AI Voice Edition */}
          <button
            onClick={() => {
              const nextEnabled = !settings.aiVoiceModeEnabled;
              handleUpdateSettings({ ...settings, aiVoiceModeEnabled: nextEnabled });
              if (nextEnabled) {
                setIsVoiceModalOpen(true);
              }
            }}
            title={
              settings.aiVoiceModeEnabled
                ? 'AI Voice Edition Active (Click to switch back to Standard Mode)'
                : 'Enable Optional AI Voice Edition (Talk hands in with Gemini API)'
            }
            className={`p-2.5 rounded-xl transition ${
              settings.aiVoiceModeEnabled
                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40 hover:bg-amber-500/25'
                : 'text-gray-500 hover:text-amber-400 hover:bg-[#151720]'
            }`}
          >
            <Sparkles className="w-5 h-5" />
          </button>

          {/* Quick Import Modal Trigger */}
          <button
            onClick={() => setIsImporterOpen(true)}
            title="Import Hands / ZIP Session"
            className="p-2.5 rounded-xl text-gray-400 hover:text-primary hover:bg-[#151720] transition"
          >
            <UploadCloud className="w-5 h-5" />
          </button>

          {/* Settings Modal Trigger */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            title="App Settings"
            className="p-2.5 rounded-xl text-gray-400 hover:text-white hover:bg-[#151720] transition"
          >
            <SettingsIcon className="w-5 h-5" />
          </button>

        </div>

      </aside>

      {/* Main App Content View */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {activeView === 'library' && (
          <HandLibraryView
            hands={hands}
            sessions={sessions}
            activeSessionId={activeSessionId}
            onSelectSession={setActiveSessionId}
            onSelectHand={handleSelectHand}
            onDeleteHand={handleDeleteHand}
            onDeleteHands={handleDeleteHands}
            fourColorDeck={settings.fourColorDeck}
            currencyMode={settings.currencyDisplay}
            onOpenImporter={() => setIsImporterOpen(true)}
            onOpenSpotBuilder={handleOpenBlankSpotBuilder}
            onOpenVoiceHand={settings.aiVoiceModeEnabled ? () => setIsVoiceModalOpen(true) : undefined}
          />
        )}

        {activeView === 'replayer' && selectedHand && (
          <InteractiveReplayer
            key={selectedHand.id}
            hand={selectedHand}
            onBackToLibrary={() => setActiveView('library')}
            onUpdateHand={handleUpdateHand}
            onDeleteHand={handleDeleteHand}
            onCloneInBuilder={() => handleCloneHandInBuilder(selectedHand)}
            currencyMode={settings.currencyDisplay}
            fourColorDeck={settings.fourColorDeck}
            customPresets={customPresets}
            onSaveCustomPreset={handleSaveCustomPreset}
          />
        )}

        {activeView === 'builder' && (
          <SpotBuilderView
            key={builderInitialHand?.id || 'blank_slate'}
            fourColorDeck={settings.fourColorDeck}
            currencyMode={settings.currencyDisplay}
            initialHand={builderInitialHand}
            onSaveAndLaunch={handleSaveHypotheticalHand}
            onOpenVoiceHand={settings.aiVoiceModeEnabled ? () => setIsVoiceModalOpen(true) : undefined}
            onCancel={() => setActiveView(selectedHand ? 'replayer' : 'library')}
          />
        )}

        {activeView === 'players' && (
          <PlayerProfilesView
            profiles={profiles}
            onSelectProfile={(p) => {
              setActiveView('library');
            }}
            onLinkPreset={() => {}}
            onUpdateProfileAvatar={handleUpdateProfileAvatar}
          />
        )}

        {activeView === 'spots' && (
          <MySpotsView
            onSelectSpot={handleSelectSpot}
          />
        )}
      </main>

      {/* Hand Importer Modal */}
      <HandImporterModal
        isOpen={isImporterOpen}
        onClose={() => setIsImporterOpen(false)}
        onImportComplete={handleImportComplete}
        settings={settings}
      />

      {/* Optional AI Voice Hand Setup Modal */}
      <VoiceHandModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onLaunchInReplayer={handleSaveHypotheticalHand}
        onEditInSpotBuilder={handleCloneHandInBuilder}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onRefreshData={refreshData}
      />

    </div>
  );
}
