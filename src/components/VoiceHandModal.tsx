import React, { useState, useEffect, useRef } from 'react';
import { HandRecord } from '../types/poker';
import { AppSettings } from '../utils/storage';
import {
  GEMINI_MODELS,
  normalizeGeminiModel,
  testGeminiConnection,
  parseSpokenHandWithGemini
} from '../utils/geminiHandParser';
import { CardView } from './CardView';
import {
  Mic,
  MicOff,
  Sparkles,
  X,
  Key,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Play,
  FlaskConical,
  Trash2,
  Eye,
  EyeOff,
  Wand2
} from 'lucide-react';

interface VoiceHandModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (newSettings: AppSettings) => void;
  onLaunchInReplayer: (hand: HandRecord) => void;
  onEditInSpotBuilder: (hand: HandRecord) => void;
}

const EXAMPLE_SCRIPTS = [
  {
    label: '$1/$2 3-Bet Pot (Flop Decision)',
    text: 'One two no limit six max, 150 big blinds effective. UTG opens to 6, I three bet to 22 from the button with Ace Queen of spades, UTG calls. Flop is Queen of hearts, 8 of spades, 3 of spades. UTG checks, I c-bet 20, UTG check-raises to 65.'
  },
  {
    label: '$2/$5 Multiway Turn Spot',
    text: 'Two five eight max, 200 BB deep. Lo-jack opens to 15, cutoff who is a maniac calls, I defend big blind with Jack Ten of hearts. Flop is King of hearts, 9 of spades, 2 of hearts. I check, lo-jack bets 25, cutoff calls, I call. Turn is Queen of clubs. I check, lo-jack bets 75, cutoff folds.'
  },
  {
    label: '$1/$2 Full River Showdown',
    text: 'One two six max, 100 big blinds deep. Cutoff raises to 6, I three bet to 20 from the small blind with pocket Aces, cutoff calls. Flop is 10 of spades, 7 of clubs, 4 of diamonds. I bet 18, cutoff calls. Turn is 8 of spades. I bet 45, cutoff calls. River is 2 of clubs. I jam all-in, cutoff calls and shows pocket 8s.'
  }
];

export const VoiceHandModal: React.FC<VoiceHandModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onLaunchInReplayer,
  onEditInSpotBuilder
}) => {
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedResult, setParsedResult] = useState<{ hand: HandRecord; modelUsed: string } | null>(null);

  // Inline API Key configuration drawer
  const isConfigured = Boolean(settings.geminiApiKey?.trim());
  const [showKeyConfig, setShowKeyConfig] = useState(!isConfigured);
  const [keyInput, setKeyInput] = useState(settings.geminiApiKey || '');
  const [modelInput, setModelInput] = useState(normalizeGeminiModel(settings.geminiModel));
  const [showKeyText, setShowKeyText] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const recognitionRef = useRef<any>(null);
  const isRecordingRef = useRef(false);

  // Sync settings inputs when modal opens
  useEffect(() => {
    if (isOpen) {
      setKeyInput(settings.geminiApiKey || '');
      setModelInput(normalizeGeminiModel(settings.geminiModel));
      setShowKeyConfig(!settings.geminiApiKey?.trim());
      setParseError(null);
      setMicError(null);
    } else {
      stopRecording();
    }
  }, [isOpen, settings.geminiApiKey, settings.geminiModel]);

  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, []);

  const stopRecording = () => {
    isRecordingRef.current = false;
    setIsRecording(false);
    setInterimText('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
  };

  const startRecording = () => {
    setMicError(null);
    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setMicError('Voice dictation is not supported in this browser. Use Google Chrome or type/paste the hand below.');
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = 'en-US';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        isRecordingRef.current = true;
        setIsRecording(true);
      };

      recognition.onresult = (event: any) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            finalChunk += res[0].transcript;
          } else {
            interimChunk += res[0].transcript;
          }
        }
        if (finalChunk.trim()) {
          setTranscript(prev => {
            const sep = prev.trim() ? ' ' : '';
            return `${prev.trim()}${sep}${finalChunk.trim()}`;
          });
        }
        setInterimText(interimChunk);
      };

      recognition.onerror = (event: any) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicError('Microphone access was blocked. Allow microphone permission in your browser bar (localhost saves permission permanently).');
          stopRecording();
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setMicError(`Speech recognition error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        // Keep listening cleanly if user didn't hit Stop
        if (isRecordingRef.current) {
          try {
            recognition.start();
          } catch {
            stopRecording();
          }
        } else {
          setIsRecording(false);
          setInterimText('');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      setMicError(err?.message || 'Could not start microphone.');
      stopRecording();
    }
  };

  const handleToggleMic = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const handleSaveAndTestKey = async () => {
    const trimmed = keyInput.trim();
    const updated: AppSettings = {
      ...settings,
      aiVoiceModeEnabled: true,
      geminiApiKey: trimmed,
      geminiModel: modelInput
    };
    onUpdateSettings(updated);

    if (!trimmed) {
      setKeyStatus({ ok: false, msg: 'API key cleared.' });
      return;
    }

    setIsTestingKey(true);
    setKeyStatus(null);
    const res = await testGeminiConnection(trimmed, modelInput);
    setIsTestingKey(false);
    setKeyStatus({ ok: res.success, msg: res.message });
    if (res.success) {
      setTimeout(() => setShowKeyConfig(false), 900);
    }
  };

  const handleParseWithGemini = async () => {
    if (isRecording) stopRecording();
    const fullText = `${transcript} ${interimText}`.trim();
    if (!fullText) {
      setParseError('Speak or type a hand description first.');
      return;
    }
    if (!settings.geminiApiKey?.trim()) {
      setShowKeyConfig(true);
      setParseError('Link your Gemini API key above to parse spoken hands with AI.');
      return;
    }

    setIsParsing(true);
    setParseError(null);
    setParsedResult(null);

    try {
      const result = await parseSpokenHandWithGemini(
        fullText,
        settings.geminiApiKey,
        settings.geminiModel,
        settings.geminiCustomPrompt
      );
      setParsedResult(result);
    } catch (err: any) {
      setParseError(err?.message || 'Failed to parse hand with Gemini AI.');
    } finally {
      setIsParsing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 animate-in fade-in duration-150">
      <div className="relative w-full max-w-3xl max-h-[92vh] bg-[#12141A] border border-[#282E3E] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-gray-200">
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#222631] bg-[#161922] shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center text-white shadow-lg shadow-orange-950/50">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-sm font-extrabold text-white tracking-tight">
                  Talk the Hand — AI Voice Setup
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30">
                  Optional AI Edition
                </span>
              </div>
              <div className="flex items-center space-x-2 mt-0.5">
                <span
                  className={`inline-flex items-center space-x-1 text-[11px] font-semibold ${
                    isConfigured ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>
                    {isConfigured
                      ? `Linked: ${normalizeGeminiModel(settings.geminiModel)}`
                      : 'Add your Gemini API key to enable voice-to-hand setup'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setShowKeyConfig(prev => !prev)}
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition ${
                showKeyConfig
                  ? 'bg-primary/20 border-primary text-primary'
                  : 'bg-[#1C202C] border-[#2C3345] text-gray-300 hover:text-white'
              }`}
              title="Configure Gemini API Key & Model"
            >
              <Key className="w-3.5 h-3.5" />
              <span>API Key</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopRecording();
                onClose();
              }}
              className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-[#222631] transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Collapsible Inline Gemini API Key Drawer (TableMate style) */}
          {showKeyConfig && (
            <div className="bg-[#171B25] border border-primary/40 rounded-xl p-4 space-y-3 shadow-inner">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-primary flex items-center space-x-1.5">
                  <Key className="w-3.5 h-3.5" />
                  <span>Link Your Gemini API Key (Stored Locally Only)</span>
                </span>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-semibold text-sky-400 hover:underline"
                >
                  Get a Gemini API key →
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-7 relative">
                  <input
                    type={showKeyText ? 'text' : 'password'}
                    value={keyInput}
                    onChange={e => setKeyInput(e.target.value)}
                    placeholder="Paste your Gemini API key (AIza...)"
                    className="w-full bg-[#0F1117] border border-[#2D3446] rounded-lg pl-3 pr-9 py-2 text-xs font-mono text-white placeholder-gray-500 focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKeyText(prev => !prev)}
                    className="absolute right-2.5 top-2 text-gray-400 hover:text-white"
                  >
                    {showKeyText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="sm:col-span-5">
                  <select
                    value={modelInput}
                    onChange={e => setModelInput(e.target.value)}
                    className="w-full bg-[#0F1117] border border-[#2D3446] rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-primary"
                  >
                    {GEMINI_MODELS.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="text-[11px]">
                  {keyStatus ? (
                    <span
                      className={`inline-flex items-center space-x-1 font-semibold ${
                        keyStatus.ok ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {keyStatus.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5" />
                      )}
                      <span>{keyStatus.msg}</span>
                    </span>
                  ) : (
                    <span className="text-gray-400">
                      Saved only in your browser — never sent anywhere except Google's Gemini API.
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isTestingKey}
                  onClick={handleSaveAndTestKey}
                  className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover disabled:opacity-60 text-white text-xs font-bold transition"
                >
                  {isTestingKey ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>{isTestingKey ? 'Testing...' : 'Save & Test Key'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Voice Microphone Area */}
          <div className="bg-[#0F1117] border border-[#232836] rounded-2xl p-5 flex flex-col items-center text-center space-y-4">
            <button
              type="button"
              onClick={handleToggleMic}
              className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-2xl ${
                isRecording
                  ? 'bg-rose-600 hover:bg-rose-700 text-white scale-105 ring-4 ring-rose-500/40'
                  : 'bg-gradient-to-br from-primary to-orange-700 hover:scale-105 text-white shadow-orange-950/60'
              }`}
            >
              {isRecording && (
                <span className="absolute inset-0 rounded-full bg-rose-500/40 animate-ping" />
              )}
              {isRecording ? (
                <MicOff className="w-8 h-8 relative z-10" />
              ) : (
                <Mic className="w-8 h-8 relative z-10" />
              )}
            </button>

            <div>
              <div className="text-sm font-extrabold text-white">
                {isRecording ? 'Listening... Speak Your Hand Naturally' : 'Tap to Talk a Hand'}
              </div>
              <p className="text-xs text-gray-400 mt-1 max-w-lg">
                Say stakes, table size, your position & cards, board, stacks, and street-by-street actions — or type/paste shorthand below.
              </p>
            </div>

            {micError && (
              <div className="w-full px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs text-left">
                {micError}
              </div>
            )}

            {/* Editable Live Transcript */}
            <div className="w-full space-y-2 text-left">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-gray-400">
                  Live Transcript / Hand Description
                </span>
                {transcript && (
                  <button
                    type="button"
                    onClick={() => {
                      setTranscript('');
                      setInterimText('');
                      setParsedResult(null);
                      setParseError(null);
                    }}
                    className="flex items-center space-x-1 text-[11px] text-gray-500 hover:text-rose-400 transition"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              <textarea
                rows={4}
                value={interimText ? `${transcript}${transcript ? ' ' : ''}${interimText}` : transcript}
                onChange={e => {
                  setInterimText('');
                  setTranscript(e.target.value);
                }}
                placeholder='e.g. "$1/$2 6-max, 150BB deep. UTG opens to $6, I 3-bet to $22 on BTN with Ace Queen of spades, UTG calls. Flop is Qh 8s 3s. UTG checks, I bet $20..."'
                className="w-full bg-[#151822] border border-[#2B3142] rounded-xl p-3 text-xs sm:text-[13px] text-white placeholder-gray-500 focus:outline-none focus:border-primary resize-none leading-relaxed"
              />

              {/* Quick Example Starters */}
              <div className="flex items-center flex-wrap gap-1.5 pt-0.5">
                <span className="text-[10px] font-bold uppercase text-gray-500 mr-1">Try Example:</span>
                {EXAMPLE_SCRIPTS.map(ex => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => {
                      setTranscript(ex.text);
                      setInterimText('');
                      setParsedResult(null);
                      setParseError(null);
                    }}
                    className="px-2.5 py-1 rounded-md bg-[#181C26] hover:bg-[#222838] border border-[#2A3042] text-[10.5px] font-semibold text-gray-300 hover:text-white transition"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Parse CTA */}
            <button
              type="button"
              disabled={isParsing || !`${transcript} ${interimText}`.trim()}
              onClick={handleParseWithGemini}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-xs font-extrabold shadow-lg shadow-orange-950/40 transition flex items-center justify-center space-x-2"
            >
              {isParsing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Setting Up Hand with Gemini AI...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>Parse & Set Up Hand with Gemini AI</span>
                </>
              )}
            </button>
          </div>

          {/* Parse Error */}
          {parseError && (
            <div className="px-4 py-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Parsed Hand Preview */}
          {parsedResult && (
            <div className="bg-[#151923] border border-emerald-500/40 rounded-2xl p-4 space-y-4 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-extrabold text-white">
                    {parsedResult.hand.handNumber}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-primary/20 text-primary border border-primary/30">
                    {parsedResult.hand.potType}
                  </span>
                  <span className="text-[11px] font-mono text-gray-400">
                    {parsedResult.hand.stakes} · {parsedResult.hand.tableSize} · EFF {parsedResult.hand.effectiveStackBB} BB
                  </span>
                </div>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/50 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  Parsed via {parsedResult.modelUsed}
                </span>
              </div>

              {/* Cards Preview Row */}
              <div className="flex flex-wrap items-center gap-5 bg-[#0E1016] border border-[#222736] rounded-xl p-3">
                {/* Hero */}
                <div className="flex items-center space-x-2">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold uppercase text-gray-400">Hero</span>
                    <span className="text-xs font-black text-primary font-mono">
                      {parsedResult.hand.heroPosition}
                    </span>
                  </div>
                  <div className="flex space-x-1">
                    <CardView card={parsedResult.hand.heroCards[0]} size="sm" fourColorDeck={settings.fourColorDeck} />
                    <CardView card={parsedResult.hand.heroCards[1]} size="sm" fourColorDeck={settings.fourColorDeck} />
                  </div>
                </div>

                {/* Board */}
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-bold uppercase text-gray-400">Board</span>
                  {parsedResult.hand.board.length > 0 ? (
                    <div className="flex space-x-1">
                      {parsedResult.hand.board.map((c, idx) => (
                        <CardView key={idx} card={c} size="sm" fourColorDeck={settings.fourColorDeck} />
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-gray-500 italic">Preflop only</span>
                  )}
                </div>

                {/* Pot */}
                <div className="ml-auto text-right">
                  <div className="text-[10px] font-bold uppercase text-gray-400">Final Pot</div>
                  <div className="text-sm font-mono font-extrabold text-emerald-400">
                    {parsedResult.hand.totalPotBB} BB (${Math.round(parsedResult.hand.totalPot)})
                  </div>
                </div>
              </div>

              {/* Action Script Preview */}
              <div className="bg-[#0E1016] border border-[#222736] rounded-xl p-3 max-h-40 overflow-y-auto space-y-1">
                {parsedResult.hand.actions
                  .filter(a => a.actionType !== 'fold' || a.isHero)
                  .map(act => (
                    <div key={act.id} className="flex items-center justify-between text-[11px]">
                      <div className="flex items-center space-x-2">
                        <span className="uppercase font-mono text-[9.5px] font-bold text-gray-500 w-10">
                          {act.street.slice(0, 4)}
                        </span>
                        <span
                          className={`font-mono font-bold px-1 rounded text-[10px] ${
                            act.isHero ? 'bg-primary/20 text-primary' : 'bg-[#222838] text-gray-300'
                          }`}
                        >
                          {act.playerPosition}
                        </span>
                        <span className="text-gray-200">{act.description}</span>
                      </div>
                      <span className="font-mono text-[10px] text-gray-500">
                        Pot {act.potAfterBB} BB
                      </span>
                    </div>
                  ))}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onEditInSpotBuilder(parsedResult.hand);
                    onClose();
                  }}
                  className="py-2.5 px-4 rounded-xl bg-[#1C212E] hover:bg-[#252C3D] border border-[#323A4F] text-white text-xs font-bold transition flex items-center justify-center space-x-2"
                >
                  <FlaskConical className="w-4 h-4 text-primary" />
                  <span>Open in Spot Builder (Tweak)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLaunchInReplayer(parsedResult.hand);
                    onClose();
                  }}
                  className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-lg shadow-emerald-950/40 transition flex items-center justify-center space-x-2"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Save & Launch in Replayer</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
