import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Card, MatrixActionType } from '../types/poker';
import {
  GLOBAL_MATRIX,
  HAND_MAP,
  isComboBlocked,
  calculateRangeMetrics,
  PRESET_LIBRARY,
  RangePreset,
  formatRangeToString
} from '../utils/rangeMatrixUtils';
import { Search, ChevronDown, ChevronRight, X, Check, Bookmark, Trash2 } from 'lucide-react';

interface RangeMatrixModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName: string;
  playerPosition: string;
  initialWeights?: Record<string, number>;
  initialActionTypes?: Record<string, MatrixActionType>;
  deadCards: Card[];
  onSaveRange: (weights: Record<string, number>, actionTypes: Record<string, MatrixActionType>, notes: string) => void;
  initialNotes?: string;
  customPresets?: RangePreset[];
  onSaveCustomPreset?: (preset: RangePreset) => void;
}

export const RangeMatrixModal: React.FC<RangeMatrixModalProps> = ({
  isOpen,
  onClose,
  playerName,
  playerPosition,
  initialWeights = {},
  initialActionTypes = {},
  deadCards = [],
  onSaveRange,
  initialNotes = '',
  customPresets = [],
  onSaveCustomPreset
}) => {
  const [weights, setWeights] = useState<Record<string, number>>(initialWeights);
  const [actionTypes, setActionTypes] = useState<Record<string, MatrixActionType>>(initialActionTypes);
  const [currentAction, setCurrentAction] = useState<MatrixActionType>('Raise');
  const [currentFrequency, setCurrentFrequency] = useState<number>(100);
  const [rangeNotes, setRangeNotes] = useState<string>(initialNotes);
  const [isPresetDropdownOpen, setIsPresetDropdownOpen] = useState(false);
  const [presetSearch, setPresetSearch] = useState('');
  const [presetMode, setPresetMode] = useState<'Grouped' | 'All'>('Grouped');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    'RFI': true,
    'Facing RFI': true,
    'Facing RFI_BTN': true,
    'Live Cash': true,
    'Custom': true
  });
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [dragAction, setDragAction] = useState<'apply' | 'remove'>('apply');
  const [isSavePresetModalOpen, setIsSavePresetModalOpen] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');

  const dropdownRef = useRef<HTMLDivElement>(null);

  const prevIsOpenRef = useRef(false);

  // Sync initial weights when modal opens
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      setWeights(initialWeights || {});
      setActionTypes(initialActionTypes || {});
      setRangeNotes(initialNotes || '');
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen]);

  // Click outside preset dropdown to close
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsPresetDropdownOpen(false);
      }
    }
    if (isPresetDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isPresetDropdownOpen]);

  // Stop dragging on window mouseup
  useEffect(() => {
    const handleMouseUp = () => setIsMouseDown(false);
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);

  // Metrics
  const metrics = useMemo(() => {
    return calculateRangeMetrics(weights, deadCards);
  }, [weights, deadCards]);

  if (!isOpen) return null;

  // Handle cell click / drag
  const handleCellMouseDown = (handName: string) => {
    setIsMouseDown(true);
    const curWeight = weights[handName] || 0;
    const shouldRemove = curWeight > 0 && currentFrequency === 0;
    const mode = curWeight > 0 && curWeight === currentFrequency ? 'remove' : 'apply';
    setDragAction(mode);

    updateCell(handName, mode === 'apply' ? currentFrequency : 0);
  };

  const handleCellMouseEnter = (handName: string) => {
    if (!isMouseDown) return;
    updateCell(handName, dragAction === 'apply' ? currentFrequency : 0);
  };

  const updateCell = (handName: string, freq: number) => {
    setWeights(prev => {
      const copy = { ...prev };
      if (freq <= 0) {
        delete copy[handName];
      } else {
        copy[handName] = freq;
      }
      return copy;
    });

    if (freq > 0) {
      setActionTypes(prev => ({
        ...prev,
        [handName]: currentAction
      }));
    }
  };

  const handleClear = () => {
    setWeights({});
    setActionTypes({});
  };

  const handleLoadPreset = (preset: RangePreset) => {
    const newWeights: Record<string, number> = {};
    const newActions: Record<string, MatrixActionType> = {};
    for (const h of preset.hands) {
      newWeights[h] = 100;
      newActions[h] = 'Raise';
    }
    setWeights(newWeights);
    setActionTypes(newActions);
    setIsPresetDropdownOpen(false);
  };

  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => ({ ...prev, [cat]: !prev[cat] }));
  };

  // Filter presets
  const allPresets = [...PRESET_LIBRARY, ...customPresets];
  const filteredPresets = allPresets.filter(p =>
    p.name.toLowerCase().includes(presetSearch.toLowerCase()) ||
    p.description.toLowerCase().includes(presetSearch.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-6xl max-h-[95vh] bg-[#12141A] border border-[#262B36] rounded-xl shadow-2xl flex flex-col overflow-hidden text-gray-200">
        
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#222631] bg-[#161820]">
          <div className="flex items-center space-x-3">
            <span className="text-xs font-bold tracking-wider text-primary uppercase">Range Editor</span>
            <span className="text-gray-400">·</span>
            <span className="text-sm font-semibold text-white">
              {playerName} ({playerPosition})
            </span>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <span className="text-xs uppercase tracking-wider text-gray-400 font-bold">Range</span>
              <span className="text-sm font-extrabold text-primary font-mono">
                {metrics.percentageOfAllCombos.toFixed(1)}%
              </span>
              <span className="text-xs text-gray-500 font-mono">
                ({metrics.totalCombos} / {metrics.maxCombos} combos)
              </span>
            </div>

            <button
              onClick={handleClear}
              className="px-3 py-1 text-xs font-medium text-gray-400 hover:text-white bg-[#1F222D] hover:bg-[#282D3B] border border-[#2E3444] rounded transition"
            >
              Clear
            </button>

            {/* Load Preset Button & Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsPresetDropdownOpen(prev => !prev)}
                className="flex items-center space-x-2 px-3 py-1.5 text-xs font-semibold text-white bg-[#222734] hover:bg-[#2B3142] border border-[#333A4D] rounded-lg transition"
              >
                <span>Load Preset</span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </button>

              {isPresetDropdownOpen && (
                <div className="absolute right-0 mt-2 w-80 max-h-96 bg-[#161922] border border-[#2B3142] rounded-xl shadow-2xl z-50 flex flex-col overflow-hidden text-xs">
                  {/* Preset Search & Mode */}
                  <div className="p-3 border-b border-[#262B38] bg-[#191D28] space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search ranges..."
                        value={presetSearch}
                        onChange={e => setPresetSearch(e.target.value)}
                        className="w-full bg-[#12141A] border border-[#2E3444] rounded-md pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div className="flex bg-[#12141A] rounded p-0.5 border border-[#262B38]">
                      <button
                        onClick={() => setPresetMode('Grouped')}
                        className={`flex-1 py-1 text-center font-medium rounded ${presetMode === 'Grouped' ? 'bg-[#262B38] text-white' : 'text-gray-400'}`}
                      >
                        Grouped
                      </button>
                      <button
                        onClick={() => setPresetMode('All')}
                        className={`flex-1 py-1 text-center font-medium rounded ${presetMode === 'All' ? 'bg-[#262B38] text-white' : 'text-gray-400'}`}
                      >
                        All
                      </button>
                    </div>
                  </div>

                  {/* Preset List */}
                  <div className="overflow-y-auto max-h-64 p-2 space-y-1">
                    {presetMode === 'All' || presetSearch ? (
                      filteredPresets.map(preset => (
                        <button
                          key={preset.id}
                          onClick={() => handleLoadPreset(preset)}
                          className="w-full text-left p-2 rounded hover:bg-[#222734] transition flex justify-between items-center group"
                        >
                          <div>
                            <div className="font-semibold text-white group-hover:text-primary">{preset.name}</div>
                            <div className="text-[11px] text-gray-400">{preset.description}</div>
                          </div>
                          <span className="text-[10px] text-gray-500">{preset.hands.length}</span>
                        </button>
                      ))
                    ) : (
                      <>
                        {/* Grouped: RFI */}
                        <div>
                          <button
                            onClick={() => toggleCategory('RFI')}
                            className="w-full flex items-center justify-between p-1.5 text-gray-300 font-semibold hover:text-white"
                          >
                            <span className="flex items-center space-x-1.5">
                              {expandedCategories['RFI'] ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                              <span>RFI</span>
                            </span>
                            <span className="text-[10px] text-gray-500">5</span>
                          </button>
                          {expandedCategories['RFI'] && (
                            <div className="pl-4 space-y-0.5">
                              {PRESET_LIBRARY.filter(p => p.category === 'RFI').map(p => (
                                <button
                                  key={p.id}
                                  onClick={() => handleLoadPreset(p)}
                                  className="w-full text-left px-2 py-1.5 rounded hover:bg-[#222734] text-gray-300 hover:text-primary flex items-center space-x-2"
                                >
                                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                  <span>{p.name}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Grouped: Facing RFI */}
                        <div>
                          <button
                            onClick={() => toggleCategory('Facing RFI')}
                            className="w-full flex items-center justify-between p-1.5 text-gray-300 font-semibold hover:text-white"
                          >
                            <span className="flex items-center space-x-1.5">
                              {expandedCategories['Facing RFI'] ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                              <span>Facing RFI</span>
                            </span>
                            <span className="text-[10px] text-gray-500">12</span>
                          </button>
                          {expandedCategories['Facing RFI'] && (
                            <div className="pl-4 space-y-1">
                              {/* BTN subcategory */}
                              <div>
                                <span className="text-[11px] font-bold text-gray-400 block px-2 py-0.5">BTN</span>
                                {PRESET_LIBRARY.filter(p => p.subCategory === 'BTN').map(p => (
                                  <button
                                    key={p.id}
                                    onClick={() => handleLoadPreset(p)}
                                    className="w-full text-left px-2 py-1 rounded hover:bg-[#222734] text-gray-300 hover:text-primary flex items-center space-x-2"
                                  >
                                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                                    <span>{p.name}</span>
                                  </button>
                                ))}
                              </div>

                              {/* CO subcategory */}
                              <div>
                                <span className="text-[11px] font-bold text-gray-400 block px-2 py-0.5">CO</span>
                                {PRESET_LIBRARY.filter(p => p.subCategory === 'CO').map(p => (
                                  <button
                                    key={p.id}
                                    onClick={() => handleLoadPreset(p)}
                                    className="w-full text-left px-2 py-1 rounded hover:bg-[#222734] text-gray-300 hover:text-primary flex items-center space-x-2"
                                  >
                                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                                    <span>{p.name}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Grouped: Live Cash */}
                        <div>
                          <button
                            onClick={() => toggleCategory('Live Cash')}
                            className="w-full flex items-center justify-between p-1.5 text-gray-300 font-semibold hover:text-white"
                          >
                            <span className="flex items-center space-x-1.5">
                              {expandedCategories['Live Cash'] ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                              <span>Live Cash Presets</span>
                            </span>
                            <span className="text-[10px] text-gray-500">5</span>
                          </button>
                          {expandedCategories['Live Cash'] && (
                            <div className="pl-4 space-y-0.5">
                              {PRESET_LIBRARY.filter(p => p.category === 'Live Cash').map(p => (
                                <button
                                  key={p.id}
                                  onClick={() => handleLoadPreset(p)}
                                  className="w-full text-left px-2 py-1.5 rounded hover:bg-[#222734] text-gray-300 hover:text-primary flex items-center space-x-2"
                                >
                                  <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                                  <span>{p.name}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Custom Presets if any */}
                        {customPresets.length > 0 && (
                          <div>
                            <button
                              onClick={() => toggleCategory('Custom')}
                              className="w-full flex items-center justify-between p-1.5 text-gray-300 font-semibold hover:text-white"
                            >
                              <span className="flex items-center space-x-1.5">
                                {expandedCategories['Custom'] ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                <span>My Custom Presets</span>
                              </span>
                              <span className="text-[10px] text-gray-500">{customPresets.length}</span>
                            </button>
                            {expandedCategories['Custom'] && (
                              <div className="pl-4 space-y-0.5">
                                {customPresets.map(p => (
                                  <button
                                    key={p.id}
                                    onClick={() => handleLoadPreset(p)}
                                    className="w-full text-left px-2 py-1.5 rounded hover:bg-[#222734] text-gray-300 hover:text-primary flex items-center space-x-2"
                                  >
                                    <Bookmark className="w-3 h-3 text-primary" />
                                    <span>{p.name}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={onClose}
              className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-[#222631] transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body: Left 13x13 Grid, Right Controls */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* 13x13 Matrix Grid */}
          <div className="flex-1 p-6 overflow-auto flex items-center justify-center bg-[#0E1015]">
            <div className="grid grid-cols-13 gap-[2px] p-2 bg-[#1A1D24] border border-[#2B303C] rounded-lg shadow-inner max-w-[620px] w-full aspect-square select-none">
              {GLOBAL_MATRIX.map((row, rIdx) =>
                row.map((cell, cIdx) => {
                  const weight = weights[cell.name] || 0;
                  const isAlive = cell.combos.some(c => !isComboBlocked(c, deadCards));
                  const isBlocked = !isAlive;

                  // Determine background color based on weight & action
                  let bgStyle = 'bg-[#181B22] text-gray-400 hover:bg-[#222732]';
                  if (weight >= 100) {
                    bgStyle = 'bg-emerald-600 text-white font-bold shadow-sm';
                  } else if (weight > 0) {
                    bgStyle = 'bg-amber-600 text-white font-bold shadow-sm';
                  }

                  if (isBlocked) {
                    bgStyle = 'bg-[#13151A] text-gray-600 opacity-40 cursor-not-allowed';
                  }

                  return (
                    <div
                      key={cell.name}
                      onMouseDown={() => !isBlocked && handleCellMouseDown(cell.name)}
                      onMouseEnter={() => !isBlocked && handleCellMouseEnter(cell.name)}
                      className={`flex flex-col items-center justify-center rounded-[3px] text-[11px] font-mono cursor-pointer transition-colors relative ${bgStyle}`}
                      title={`${cell.name} (${weight}%)`}
                    >
                      <span>{cell.name}</span>
                      {weight > 0 && weight < 100 && (
                        <span className="text-[8px] opacity-80 leading-none">{weight}%</span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Action & Frequency Controls */}
          <div className="w-80 border-l border-[#222631] bg-[#14161E] p-6 flex flex-col justify-between overflow-y-auto">
            
            <div className="space-y-6">
              
              {/* Action Type Selection */}
              <div>
                <label className="text-[11px] font-bold tracking-wider text-gray-400 uppercase block mb-2.5">
                  Action Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Raise', 'Call/Flat', 'Fold', 'Check', '3Bet', '4Bet', 'Check-Raise', 'Mixed'] as MatrixActionType[]).map(act => (
                    <button
                      key={act}
                      onClick={() => setCurrentAction(act)}
                      className={`py-2 px-3 text-xs font-semibold rounded-lg border transition ${
                        currentAction === act
                          ? 'bg-emerald-600 border-emerald-500 text-white shadow-lg shadow-emerald-900/40'
                          : 'bg-[#1C202B] border-[#292F3E] text-gray-300 hover:bg-[#242A38] hover:text-white'
                      }`}
                    >
                      {act}
                    </button>
                  ))}
                </div>
              </div>

              {/* Frequency Slider */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-[11px] font-bold tracking-wider text-gray-400 uppercase">
                    Frequency
                  </label>
                  <span className="text-sm font-bold text-primary font-mono">{currentFrequency}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={currentFrequency}
                  onChange={e => setCurrentFrequency(Number(e.target.value))}
                  className="w-full h-1.5 bg-[#252A37] rounded-lg appearance-none cursor-pointer accent-primary"
                />

                {/* Quick frequency presets */}
                <div className="flex space-x-1 mt-3">
                  {[100, 75, 50, 25].map(pct => (
                    <button
                      key={pct}
                      onClick={() => setCurrentFrequency(pct)}
                      className={`flex-1 py-1 text-[11px] font-mono rounded border transition ${
                        currentFrequency === pct
                          ? 'bg-primary/20 border-primary text-primary font-bold'
                          : 'bg-[#1B1E28] border-[#2B303E] text-gray-400 hover:text-white'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                  <button
                    onClick={() => setCurrentFrequency(0)}
                    className="flex-1 py-1 text-[11px] font-medium rounded border bg-[#1B1E28] border-[#2B303E] text-red-400 hover:bg-red-950/30 hover:border-red-800 transition"
                  >
                    Remove
                  </button>
                </div>
              </div>

              {/* Color Legend */}
              <div className="pt-2 border-t border-[#222631]">
                <div className="text-[11px] font-bold tracking-wider text-gray-400 uppercase mb-2">
                  Legend
                </div>
                <div className="space-y-1.5 text-xs text-gray-300">
                  <div className="flex items-center space-x-2">
                    <span className="w-3 h-3 rounded-sm bg-emerald-600"></span>
                    <span>Always (100%)</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="w-3 h-3 rounded-sm bg-amber-600"></span>
                    <span>Mixed Strategy (1% - 99%)</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="w-3 h-3 rounded-sm bg-[#1A1D24] border border-[#2B303C]"></span>
                    <span>Not in Range</span>
                  </div>
                </div>
              </div>

              {/* Notes Input */}
              <div className="pt-2 border-t border-[#222631]">
                <label className="text-[11px] font-bold tracking-wider text-gray-400 uppercase block mb-1.5">
                  Range Notes
                </label>
                <textarea
                  value={rangeNotes}
                  onChange={e => setRangeNotes(e.target.value)}
                  placeholder="Add notes about this range..."
                  rows={3}
                  className="w-full bg-[#101217] border border-[#292F3E] rounded-lg p-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary resize-none"
                />
              </div>

            </div>

            {/* Bottom Save & Cancel */}
            <div className="pt-4 border-t border-[#222631] space-y-2">
              <button
                onClick={() => {
                  onSaveRange(weights, actionTypes, rangeNotes);
                  onClose();
                }}
                className="w-full py-2.5 px-4 bg-primary hover:bg-primary-hover text-white text-xs font-bold rounded-lg shadow-lg shadow-orange-950/40 transition active:scale-[0.99]"
              >
                Save Range
              </button>
              <button
                onClick={onClose}
                className="w-full py-2 px-4 bg-[#1B1E27] hover:bg-[#232733] text-gray-400 hover:text-white text-xs font-semibold rounded-lg transition"
              >
                Cancel
              </button>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
};
