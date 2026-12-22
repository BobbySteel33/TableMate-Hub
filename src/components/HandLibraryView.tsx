import React, { useState, useMemo } from 'react';
import { HandRecord, Session, Card, Position, PotType } from '../types/poker';
import { CardView } from './CardView';
import {
  Search,
  ChevronDown,
  ChevronUp,
  Filter,
  Check,
  FileText,
  Tag,
  Eye,
  Trash2,
  Calendar,
  Layers,
  ArrowUpDown,
  FlaskConical,
  Mic
} from 'lucide-react';

interface HandLibraryViewProps {
  hands: HandRecord[];
  sessions: Session[];
  activeSessionId: string | null;
  onSelectSession: (sessionId: string | null) => void;
  onSelectHand: (hand: HandRecord) => void;
  onDeleteHand: (handId: string) => void;
  onDeleteHands?: (handIds: string[]) => void;
  fourColorDeck: boolean;
  currencyMode: 'BB' | '$';
  onOpenImporter: () => void;
  onOpenSpotBuilder?: () => void;
  onOpenVoiceHand?: () => void;
}

export const HandLibraryView: React.FC<HandLibraryViewProps> = ({
  hands,
  sessions,
  activeSessionId,
  onSelectSession,
  onSelectHand,
  onDeleteHand,
  onDeleteHands,
  fourColorDeck,
  currencyMode,
  onOpenImporter,
  onOpenSpotBuilder,
  onOpenVoiceHand
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'All' | 'Won' | 'Lost'>('All');
  const [posFilter, setPosFilter] = useState<string>('All');
  const [potTypeFilter, setPotTypeFilter] = useState<string>('All');
  const [analyzedFilter, setAnalyzedFilter] = useState<'All' | 'Yes' | 'No'>('All');
  const [vpipFilter, setVpipFilter] = useState<'All' | 'Yes' | 'No'>('All');
  const [notesFilter, setNotesFilter] = useState<'All' | 'Yes' | 'No'>('All');
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [sortField, setSortField] = useState<'date' | 'netResultBB' | 'score' | 'totalPotBB'>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [selectedHandIds, setSelectedHandIds] = useState<Set<string>>(new Set());
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [handToDeleteSingle, setHandToDeleteSingle] = useState<HandRecord | null>(null);

  // Extract all available tags
  const allTags = useMemo(() => {
    const set = new Set<string>();
    hands.forEach(h => h.tags?.forEach(t => set.add(t)));
    return Array.from(set);
  }, [hands]);

  // Handle Sort Toggle
  const handleSort = (field: 'date' | 'netResultBB' | 'score' | 'totalPotBB') => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  // Filter Hands
  const filteredHands = useMemo(() => {
    return hands.filter(hand => {
      // Session filter
      if (activeSessionId && hand.sessionId !== activeSessionId) return false;

      // Outcome filter
      if (outcomeFilter === 'Won' && !hand.won) return false;
      if (outcomeFilter === 'Lost' && hand.won) return false;

      // Position filter
      if (posFilter !== 'All' && hand.heroPosition !== posFilter) return false;

      // Pot type filter
      if (potTypeFilter !== 'All' && hand.potType !== potTypeFilter) return false;

      // Analyzed filter
      if (analyzedFilter === 'Yes' && !hand.analyzed) return false;
      if (analyzedFilter === 'No' && hand.analyzed) return false;

      // VPIP filter
      if (vpipFilter === 'Yes' && !hand.vpip) return false;
      if (vpipFilter === 'No' && hand.vpip) return false;

      // Notes filter
      if (notesFilter === 'Yes' && !hand.notes) return false;
      if (notesFilter === 'No' && hand.notes) return false;

      // Tag filter
      if (selectedTag !== 'All' && (!hand.tags || !hand.tags.includes(selectedTag))) return false;

      // Search query (matches hand names like "AK", "QQ", "JTs" or notes or player)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const heroHandStr = `${hand.heroCards[0].rank}${hand.heroCards[1].rank}`.toLowerCase();
        const heroHandSuited = `${heroHandStr}${hand.heroCards[0].suit === hand.heroCards[1].suit ? 's' : 'o'}`;
        const queryMatches =
          heroHandStr.includes(query) ||
          heroHandSuited.includes(query) ||
          hand.notes.toLowerCase().includes(query) ||
          hand.handNumber?.toLowerCase().includes(query) ||
          hand.tags.some(t => t.toLowerCase().includes(query));

        if (!queryMatches) return false;
      }

      return true;
    }).sort((a, b) => {
      let comparison = 0;
      if (sortField === 'date') {
        comparison = new Date(a.date).getTime() - new Date(b.date).getTime();
      } else if (sortField === 'netResultBB') {
        comparison = a.netResultBB - b.netResultBB;
      } else if (sortField === 'score') {
        comparison = (a.score || 0) - (b.score || 0);
      } else if (sortField === 'totalPotBB') {
        comparison = a.totalPotBB - b.totalPotBB;
      }
      return sortDirection === 'desc' ? -comparison : comparison;
    });
  }, [
    hands,
    activeSessionId,
    outcomeFilter,
    posFilter,
    potTypeFilter,
    analyzedFilter,
    vpipFilter,
    notesFilter,
    selectedTag,
    searchQuery,
    sortField,
    sortDirection
  ]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setOutcomeFilter('All');
    setPosFilter('All');
    setPotTypeFilter('All');
    setAnalyzedFilter('All');
    setVpipFilter('All');
    setNotesFilter('All');
    setSelectedTag('All');
    onSelectSession(null);
  };

  const toggleSelectAll = () => {
    if (selectedHandIds.size === filteredHands.length) {
      setSelectedHandIds(new Set());
    } else {
      setSelectedHandIds(new Set(filteredHands.map(h => h.id)));
    }
  };

  const toggleSelectHand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedHandIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmDelete = () => {
    if (handToDeleteSingle) {
      onDeleteHand(handToDeleteSingle.id);
      setSelectedHandIds(prev => {
        const next = new Set(prev);
        next.delete(handToDeleteSingle.id);
        return next;
      });
      setHandToDeleteSingle(null);
    } else if (selectedHandIds.size > 0) {
      const idsToDelete = Array.from(selectedHandIds);
      if (onDeleteHands) {
        onDeleteHands(idsToDelete);
      } else {
        idsToDelete.forEach(id => onDeleteHand(id));
      }
      setSelectedHandIds(new Set());
      setIsConfirmDeleteOpen(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0D0E11] text-gray-200 select-none overflow-hidden">
      
      {/* Top Header */}
      <div className="px-8 py-6 border-b border-[#1C202B] bg-[#12141A]">
        
        {/* Title and Stats */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-baseline space-x-3">
            <h1 className="text-2xl font-black tracking-tight text-white">Library</h1>
            <span className="text-xs text-gray-400 font-mono">
              {filteredHands.length} hands {activeSessionId ? '(filtered by session)' : 'total'}
            </span>
          </div>

          <div className="flex items-center space-x-3">
            {/* Delete Selected Button in Header */}
            {selectedHandIds.size > 0 && (
              <button
                onClick={() => setIsConfirmDeleteOpen(true)}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg shadow-md transition animate-in fade-in"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected ({selectedHandIds.size})</span>
              </button>
            )}

            {/* Session Selector */}
            <select
              value={activeSessionId || ''}
              onChange={e => onSelectSession(e.target.value || null)}
              className="bg-[#181B24] border border-[#2B303E] rounded-lg px-3 py-1.5 text-xs text-gray-300 focus:outline-none focus:border-primary"
            >
              <option value="">All Sessions ({sessions.length})</option>
              {sessions.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.handCount} hands · {s.netResultBB > 0 ? `+${s.netResultBB}` : s.netResultBB} BB)
                </option>
              ))}
            </select>

            {onOpenVoiceHand && (
              <button
                onClick={onOpenVoiceHand}
                className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500/30 hover:to-orange-500/30 text-amber-300 border border-amber-500/50 text-xs font-bold rounded-lg shadow-sm transition"
              >
                <Mic className="w-3.5 h-3.5 text-amber-400" />
                <span>Talk a Hand</span>
              </button>
            )}

            {onOpenSpotBuilder && (
              <button
                onClick={onOpenSpotBuilder}
                className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-[#1B202C] hover:bg-[#252C3D] text-primary border border-primary/40 text-xs font-bold rounded-lg shadow-sm transition"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>+ Build Spot</span>
              </button>
            )}

            <button
              onClick={onOpenImporter}
              className="px-3.5 py-1.5 bg-primary hover:bg-primary-hover text-white text-xs font-bold rounded-lg shadow-md transition"
            >
              + Import Hands
            </button>
          </div>
        </div>

        {/* Search Bar & Quick Toggles */}
        <div className="flex items-center space-x-3 mb-4">
          
          {/* Search Bar */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search hands e.g. AK, QQ, JTs, notes, tags..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-[#181B24] border border-[#282E3D] rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary"
            />
          </div>

          {/* Won / Lost / All toggles */}
          <div className="flex bg-[#181B24] p-0.5 rounded-xl border border-[#282E3D] text-xs font-semibold">
            {(['All', 'Won', 'Lost'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setOutcomeFilter(tab)}
                className={`px-3 py-1 rounded-lg transition ${
                  outcomeFilter === tab
                    ? tab === 'Won'
                      ? 'bg-emerald-600 text-white'
                      : tab === 'Lost'
                      ? 'bg-red-600 text-white'
                      : 'bg-[#293040] text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <button
            onClick={clearAllFilters}
            className="text-xs text-gray-400 hover:text-white underline px-2 py-1 transition"
          >
            Clear
          </button>
        </div>

        {/* Filter Pills Bar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          
          {/* Position */}
          <select
            value={posFilter}
            onChange={e => setPosFilter(e.target.value)}
            className="bg-[#181B24] border border-[#282E3D] rounded-lg px-2.5 py-1 text-gray-300 text-xs focus:outline-none"
          >
            <option value="All">Position: All</option>
            {['UTG', 'UTG+1', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'].map(pos => (
              <option key={pos} value={pos}>{pos}</option>
            ))}
          </select>

          {/* Pot Type */}
          <select
            value={potTypeFilter}
            onChange={e => setPotTypeFilter(e.target.value)}
            className="bg-[#181B24] border border-[#282E3D] rounded-lg px-2.5 py-1 text-gray-300 text-xs focus:outline-none"
          >
            <option value="All"># Pot Type: All</option>
            <option value="LIMPED">Limped</option>
            <option value="SRP">Single Raised (SRP)</option>
            <option value="3BP">3-Bet (3BP)</option>
            <option value="4BP">4-Bet (4BP)</option>
          </select>

          {/* Analyzed Pill */}
          <div className="flex items-center bg-[#181B24] rounded-lg border border-[#282E3D] px-1 text-[11px]">
            <span className="text-gray-400 px-1.5">Analyzed:</span>
            {(['All', 'Yes', 'No'] as const).map(opt => (
              <button
                key={opt}
                onClick={() => setAnalyzedFilter(opt)}
                className={`px-1.5 py-0.5 rounded ${analyzedFilter === opt ? 'bg-[#2B3142] text-white font-bold' : 'text-gray-400'}`}
              >
                {opt}
              </button>
            ))}
          </div>

          {/* VPIP Pill */}
          <div className="flex items-center bg-[#181B24] rounded-lg border border-[#282E3D] px-1 text-[11px]">
            <span className="text-gray-400 px-1.5">VPIP:</span>
            {(['All', 'Yes', 'No'] as const).map(opt => (
              <button
                key={opt}
                onClick={() => setVpipFilter(opt)}
                className={`px-1.5 py-0.5 rounded ${vpipFilter === opt ? 'bg-[#2B3142] text-white font-bold' : 'text-gray-400'}`}
              >
                {opt}
              </button>
            ))}
          </div>

          {/* Notes Pill */}
          <div className="flex items-center bg-[#181B24] rounded-lg border border-[#282E3D] px-1 text-[11px]">
            <span className="text-gray-400 px-1.5">Notes:</span>
            {(['All', 'Yes', 'No'] as const).map(opt => (
              <button
                key={opt}
                onClick={() => setNotesFilter(opt)}
                className={`px-1.5 py-0.5 rounded ${notesFilter === opt ? 'bg-[#2B3142] text-white font-bold' : 'text-gray-400'}`}
              >
                {opt}
              </button>
            ))}
          </div>

          {/* Tags */}
          {allTags.length > 0 && (
            <select
              value={selectedTag}
              onChange={e => setSelectedTag(e.target.value)}
              className="bg-[#181B24] border border-[#282E3D] rounded-lg px-2.5 py-1 text-gray-300 text-xs focus:outline-none"
            >
              <option value="All">Tags: All</option>
              {allTags.map(tag => (
                <option key={tag} value={tag}>{tag}</option>
              ))}
            </select>
          )}

        </div>

      </div>

      {/* Hand Table */}
      <div className="flex-1 overflow-auto px-8 py-4">
        
        {/* Bulk Action Bar when hands are selected */}
        {selectedHandIds.size > 0 && (
          <div className="flex items-center justify-between px-4 py-2.5 bg-red-950/40 border border-red-500/40 rounded-xl mb-3 text-xs shadow-lg animate-in fade-in">
            <div className="flex items-center space-x-2.5">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <span className="font-bold text-red-200">
                {selectedHandIds.size} of {filteredHands.length} {selectedHandIds.size === 1 ? 'hand' : 'hands'} selected
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={toggleSelectAll}
                className="px-2.5 py-1 text-gray-300 hover:text-white rounded hover:bg-white/5 transition text-xs font-medium"
              >
                {selectedHandIds.size === filteredHands.length ? 'Deselect All' : `Select All (${filteredHands.length})`}
              </button>
              <button
                onClick={() => setSelectedHandIds(new Set())}
                className="px-2.5 py-1 text-gray-400 hover:text-white rounded hover:bg-white/5 transition text-xs font-medium"
              >
                Clear Selection
              </button>
              <button
                onClick={() => setIsConfirmDeleteOpen(true)}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg transition shadow-md"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected ({selectedHandIds.size})</span>
              </button>
            </div>
          </div>
        )}

        <table className="w-full border-collapse text-left text-xs">
          
          {/* Table Header */}
          <thead>
            <tr className="border-b border-[#202533] text-[10px] uppercase font-bold tracking-wider text-gray-400">
              <th className="py-2.5 px-2 w-8">
                <input
                  type="checkbox"
                  checked={selectedHandIds.size > 0 && selectedHandIds.size === filteredHands.length}
                  onChange={toggleSelectAll}
                  className="rounded bg-[#1A1E29] border-[#2E3547] accent-primary"
                />
              </th>
              <th className="py-2.5 px-2 cursor-pointer hover:text-white" onClick={() => handleSort('date')}>
                <div className="flex items-center space-x-1">
                  <span>DATE</span>
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-2.5 px-2">ROOM</th>
              <th className="py-2.5 px-2">POS</th>
              <th className="py-2.5 px-2">STAKES</th>
              <th className="py-2.5 px-2">TYPE</th>
              <th className="py-2.5 px-2">STACK</th>
              <th className="py-2.5 px-2 min-w-[80px]">HAND</th>
              <th className="py-2.5 px-2 min-w-[120px]">FLOP</th>
              <th className="py-2.5 px-2 min-w-[40px]">TURN</th>
              <th className="py-2.5 px-2 min-w-[40px]">RIVER</th>
              <th className="py-2.5 px-2 cursor-pointer hover:text-white" onClick={() => handleSort('score')}>
                <div className="flex items-center space-x-1">
                  <span>SCORE</span>
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-2.5 px-2 cursor-pointer hover:text-white" onClick={() => handleSort('netResultBB')}>
                <div className="flex items-center space-x-1">
                  <span>RESULT</span>
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-2.5 px-2">FLAGS</th>
              <th className="py-2.5 px-2">TAGS</th>
              <th className="py-2.5 px-2 text-right">NOTES</th>
              <th className="py-2.5 px-2 text-center w-12">ACTION</th>
            </tr>
          </thead>

          {/* Table Rows */}
          <tbody className="divide-y divide-[#181B24]">
            {filteredHands.map(hand => {
              const isSelected = selectedHandIds.has(hand.id);
              const isWon = hand.won;

              return (
                <tr
                  key={hand.id}
                  onClick={() => onSelectHand(hand)}
                  className={`cursor-pointer transition-colors group hover:bg-[#151821] ${
                    isSelected ? 'bg-[#181C26]' : ''
                  }`}
                >
                  {/* Checkbox */}
                  <td className="py-3 px-2" onClick={e => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={e => toggleSelectHand(hand.id, e as any)}
                      className="rounded bg-[#1A1E29] border-[#2E3547] accent-primary"
                    />
                  </td>

                  {/* Date */}
                  <td className="py-3 px-2 font-mono text-gray-300">
                    {hand.date}
                  </td>

                  {/* Room / Venue */}
                  <td className="py-3 px-2">
                    <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#1C202C] text-gray-300">
                      {hand.room.includes('Stars') ? '★ Stars' : '♠ Live'}
                    </span>
                  </td>

                  {/* Position */}
                  <td className="py-3 px-2 font-bold font-mono text-primary">
                    {hand.heroPosition}
                  </td>

                  {/* Stakes */}
                  <td className="py-3 px-2 text-gray-400 font-mono">
                    {hand.stakes.replace(' Live', '')}
                  </td>

                  {/* Table Size */}
                  <td className="py-3 px-2 text-gray-500 font-mono">
                    {hand.tableSize.replace('-max', 'm')}
                  </td>

                  {/* Stack */}
                  <td className="py-3 px-2 font-mono text-gray-300">
                    {hand.effectiveStackBB}
                  </td>

                  {/* Hero Hand Cards */}
                  <td className="py-3 px-2">
                    <div className="flex space-x-1">
                      <CardView card={hand.heroCards[0]} size="xs" fourColorDeck={fourColorDeck} />
                      <CardView card={hand.heroCards[1]} size="xs" fourColorDeck={fourColorDeck} />
                    </div>
                  </td>

                  {/* Flop Cards */}
                  <td className="py-3 px-2">
                    {hand.flop ? (
                      <div className="flex space-x-1">
                        <CardView card={hand.flop[0]} size="xs" fourColorDeck={fourColorDeck} />
                        <CardView card={hand.flop[1]} size="xs" fourColorDeck={fourColorDeck} />
                        <CardView card={hand.flop[2]} size="xs" fourColorDeck={fourColorDeck} />
                      </div>
                    ) : (
                      <span className="text-gray-600">—</span>
                    )}
                  </td>

                  {/* Turn Card */}
                  <td className="py-3 px-2">
                    {hand.turn ? (
                      <CardView card={hand.turn} size="xs" fourColorDeck={fourColorDeck} />
                    ) : (
                      <span className="text-gray-600">—</span>
                    )}
                  </td>

                  {/* River Card */}
                  <td className="py-3 px-2">
                    {hand.river ? (
                      <CardView card={hand.river} size="xs" fourColorDeck={fourColorDeck} />
                    ) : (
                      <span className="text-gray-600">—</span>
                    )}
                  </td>

                  {/* Score */}
                  <td className="py-3 px-2 font-mono font-bold text-gray-300">
                    {hand.score || 75}
                  </td>

                  {/* Result (BB / $) */}
                  <td className="py-3 px-2 font-mono font-extrabold">
                    <span className={hand.netResultBB >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                      {hand.netResultBB >= 0 ? `+${hand.netResultBB.toFixed(1)}` : hand.netResultBB.toFixed(1)} BB
                    </span>
                  </td>

                  {/* Flags */}
                  <td className="py-3 px-2">
                    <div className="flex space-x-1">
                      {hand.vpip && (
                        <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-amber-950/80 text-amber-400 border border-amber-600/40">
                          V
                        </span>
                      )}
                      {hand.analyzed && (
                        <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-blue-950/80 text-blue-400 border border-blue-600/40">
                          ⚡
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Tags */}
                  <td className="py-3 px-2">
                    <div className="flex flex-wrap gap-1 max-w-[140px]">
                      {hand.tags?.slice(0, 2).map(tag => (
                        <span key={tag} className="px-1.5 py-0.5 rounded text-[9px] bg-[#1C202C] text-gray-400 truncate">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>

                  {/* Notes */}
                  <td className="py-3 px-2 text-right">
                    {hand.notes ? (
                      <span className="text-[10px] text-gray-400 font-mono" title={hand.notes}>
                        Δ 1
                      </span>
                    ) : (
                      <span className="text-gray-600">—</span>
                    )}
                  </td>

                  {/* Quick Trash Action */}
                  <td className="py-3 px-2 text-center" onClick={e => e.stopPropagation()}>
                    <button
                      onClick={() => setHandToDeleteSingle(hand)}
                      title="Delete this hand"
                      className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition opacity-40 group-hover:opacity-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>

                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredHands.length === 0 && (
          <div className="text-center py-16 space-y-2">
            <p className="text-gray-400 text-sm">No hands match the selected filters or search query.</p>
            <button
              onClick={clearAllFilters}
              className="px-3 py-1 bg-primary/20 hover:bg-primary text-primary hover:text-white rounded text-xs transition"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {(isConfirmDeleteOpen || handToDeleteSingle) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-[#16181F] border border-[#2B303E] rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center space-x-3 text-red-400">
              <div className="w-10 h-10 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {handToDeleteSingle ? 'Delete Hand' : 'Delete Selected Hands'}
                </h3>
                <p className="text-xs text-gray-400">Permanently remove from library</p>
              </div>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed">
              {handToDeleteSingle ? (
                <>
                  Are you sure you want to delete the hand on <span className="font-bold text-white">{handToDeleteSingle.date}</span> with{' '}
                  <span className="font-bold text-primary">{handToDeleteSingle.heroPosition}</span> ({handToDeleteSingle.heroCards[0].rank}{handToDeleteSingle.heroCards[0].suit} {handToDeleteSingle.heroCards[1].rank}{handToDeleteSingle.heroCards[1].suit})?
                </>
              ) : (
                <>
                  Are you sure you want to permanently delete <span className="font-bold text-white">{selectedHandIds.size}</span> selected {selectedHandIds.size === 1 ? 'hand' : 'hands'}?
                </>
              )}
            </p>

            <div className="p-3 bg-red-950/30 border border-red-500/30 rounded-xl text-[11px] text-red-300">
              ⚠️ This will remove the hand history, actions, and custom street narrowing data permanently.
            </div>

            <div className="flex items-center justify-end space-x-2.5 pt-2">
              <button
                onClick={() => {
                  setIsConfirmDeleteOpen(false);
                  setHandToDeleteSingle(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#202533] hover:bg-[#282F40] text-gray-300 hover:text-white text-xs font-semibold transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-lg transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete {handToDeleteSingle ? 'Hand' : `(${selectedHandIds.size})`}</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
