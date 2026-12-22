import React, { useState } from 'react';
import { HandRecord, Session } from '../types/poker';
import { parseHandHistoryFile, parseZipArchive } from '../utils/handHistoryParser';
import { parseSpokenHandWithGemini } from '../utils/geminiHandParser';
import { AppSettings } from '../utils/storage';
import { Upload, FileText, Archive, CheckCircle, AlertCircle, X, Sparkles, Loader2 } from 'lucide-react';

interface HandImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (hands: HandRecord[], session: Session) => void;
  settings?: AppSettings;
}

export const HandImporterModal: React.FC<HandImporterModalProps> = ({
  isOpen,
  onClose,
  onImportComplete,
  settings
}) => {
  const [pasteText, setPasteText] = useState('');
  const [sessionName, setSessionName] = useState('');
  const [venue, setVenue] = useState('PokerStars');
  const [stakes, setStakes] = useState('$1/$2');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  // Handle file drop or selection
  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsProcessing(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const file = files[0];

    try {
      if (file.name.endsWith('.zip')) {
        // Zip archive with JSZip
        setStatusMessage(`Unpacking ZIP archive: ${file.name}...`);
        const sessionResults = await parseZipArchive(file);
        if (sessionResults.length === 0) {
          setErrorMessage('No valid .txt hand history files found inside ZIP archive.');
          setIsProcessing(false);
          return;
        }

        // Aggregate hands
        const allHands: HandRecord[] = [];
        let combinedNetBB = 0;
        let combinedNetUSD = 0;

        for (const res of sessionResults) {
          allHands.push(...res.hands);
          combinedNetBB += res.session.netResultBB;
          combinedNetUSD += res.session.netResultUSD;
        }

        const masterSession: Session = {
          id: `zip_session_${Date.now()}`,
          name: sessionName || file.name.replace('.zip', ''),
          date: new Date().toISOString().split('T')[0],
          room: venue,
          stakes: sessionResults[0].session.stakes || '$1/$2',
          handCount: allHands.length,
          netResultBB: Math.round(combinedNetBB * 10) / 10,
          netResultUSD: Math.round(combinedNetUSD * 100) / 100
        };

        setStatusMessage(`Successfully parsed ${allHands.length} hands across ${sessionResults.length} session files!`);
        setTimeout(() => {
          onImportComplete(allHands, masterSession);
          onClose();
        }, 600);
      } else {
        // Text file
        const text = await file.text();
        const parsed = parseHandHistoryFile(text, sessionName || file.name, venue);
        if (parsed.hands.length === 0) {
          setErrorMessage('Could not detect any valid hands in file. Check format.');
          setIsProcessing(false);
          return;
        }

        setStatusMessage(`Successfully imported ${parsed.hands.length} hands!`);
        setTimeout(() => {
          onImportComplete(parsed.hands, parsed.session);
          onClose();
        }, 500);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(`Error parsing file: ${err.message || 'Unknown error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle raw text paste (standard offline parser: PokerStars + Live Cash Shorthand)
  const handlePasteImport = () => {
    if (!pasteText.trim()) {
      setErrorMessage('Please paste hand history text.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const parsed = parseHandHistoryFile(pasteText, sessionName || 'Pasted Session', venue);
      if (parsed.hands.length === 0) {
        setErrorMessage('Could not detect valid hands in pasted text. Please verify formatting or try Smart AI Parse.');
        setIsProcessing(false);
        return;
      }

      setStatusMessage(`Successfully imported ${parsed.hands.length} hand${parsed.hands.length > 1 ? 's' : ''}!`);
      setTimeout(() => {
        onImportComplete(parsed.hands, parsed.session);
        onClose();
      }, 500);
    } catch (err: any) {
      setErrorMessage(`Parse error: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Optional Gemini AI smart parser for any freeform / non-standard personal shorthand
  const handleSmartAIImport = async () => {
    if (!pasteText.trim()) {
      setErrorMessage('Please paste hand history or shorthand notes first.');
      return;
    }
    if (!settings?.geminiApiKey?.trim()) {
      setErrorMessage('Add your Gemini API key in Settings (or AI Voice Mode) to use Smart AI Parse.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setStatusMessage('Parsing custom shorthand with Gemini AI...');

    try {
      const { hand, modelUsed } = await parseSpokenHandWithGemini(
        pasteText,
        settings.geminiApiKey,
        settings.geminiModel,
        settings.geminiCustomPrompt
      );
      if (venue && venue !== 'PokerStars') {
        hand.room = venue;
      }
      const sId = `ai_import_${Date.now()}`;
      const sName = sessionName || 'AI Imported Session';
      hand.sessionId = sId;
      hand.sessionName = sName;

      const newSession: Session = {
        id: sId,
        name: sName,
        date: hand.date,
        room: hand.room,
        stakes: hand.stakes,
        handCount: 1,
        netResultBB: hand.netResultBB,
        netResultUSD: hand.netResult
      };

      setStatusMessage(`Parsed with ${modelUsed}! Launching hand...`);
      setTimeout(() => {
        onImportComplete([hand], newSession);
        onClose();
      }, 400);
    } catch (err: any) {
      setStatusMessage(null);
      setErrorMessage(err?.message || 'Smart AI parse failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-2xl bg-[#12141A] border border-[#262B36] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-gray-200">
        
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#222631] bg-[#161820]">
          <div className="flex items-center space-x-2.5">
            <div className="p-1.5 rounded-lg bg-primary/20 text-primary">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Import Hand Histories & Sessions</h2>
              <p className="text-[11px] text-gray-400">Supports PokerStars .txt files, multi-hand logs, .zip archives, & live cash logs</p>
            </div>
          </div>

          <button onClick={onClose} className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-[#222631] transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[80vh]">
          
          {/* Session Metadata Controls */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                Session Name (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Seminole $1/$2 Saturday Grind"
                value={sessionName}
                onChange={e => setSessionName(e.target.value)}
                className="w-full bg-[#161922] border border-[#2B303E] rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                Venue / Room
              </label>
              <select
                value={venue}
                onChange={e => setVenue(e.target.value)}
                className="w-full bg-[#161922] border border-[#2B303E] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-primary"
              >
                <option value="PokerStars">PokerStars Online</option>
                <option value="Seminole Hard Rock Hollywood">Seminole Hard Rock Hollywood</option>
                <option value="PBKC (Palm Beach Kennel Club)">PBKC (Palm Beach Kennel Club)</option>
                <option value="Borgata Hotel Casino">Borgata Hotel Casino</option>
                <option value="Bellagio Las Vegas">Bellagio Las Vegas</option>
                <option value="Live Cash Game">General Live Cash Game</option>
              </select>
            </div>
          </div>

          {/* Drag & Drop File Zone */}
          <div
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault();
              handleFileUpload(e.dataTransfer.files);
            }}
            className="border-2 border-dashed border-[#2F3545] hover:border-primary rounded-xl p-6 text-center bg-[#151720]/60 hover:bg-[#1A1D27] transition cursor-pointer flex flex-col items-center justify-center space-y-2 group"
          >
            <div className="p-3 rounded-full bg-[#1E2330] group-hover:bg-primary/20 text-gray-400 group-hover:text-primary transition">
              <Archive className="w-6 h-6" />
            </div>
            <div className="text-xs font-semibold text-white">
              Drag & drop PokerStars <span className="text-primary font-mono">.txt</span> or <span className="text-primary font-mono">.zip</span> archive here
            </div>
            <p className="text-[11px] text-gray-400">or click to browse from your computer</p>
            <input
              type="file"
              accept=".txt,.zip,.log,.hh"
              onChange={e => handleFileUpload(e.target.files)}
              className="hidden"
              id="fileInput"
            />
            <label
              htmlFor="fileInput"
              className="mt-2 px-3 py-1.5 bg-[#252A38] hover:bg-[#303648] text-gray-200 text-xs font-semibold rounded-lg cursor-pointer transition border border-[#384055]"
            >
              Select File
            </label>
          </div>

          {/* Or Paste Raw Text */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Or Paste Hand History Text
              </label>
              <button
                onClick={() => {
                  setPasteText(`PokerStars Hand #24091823: Hold'em No Limit ($1.00/$2.00 USD) - 2026/07/02 21:00:00 ET
Table 'Alathfar' 9-max Seat #1 is the button
Seat 1: Button ($200.00 in chips)
Seat 2: SmallBlind ($200.00 in chips)
Seat 3: BigBlind ($200.00 in chips)
Seat 4: Hero ($200.00 in chips)
SmallBlind: posts small blind $1.00
BigBlind: posts big blind $2.00
*** HOLE CARDS ***
Dealt to Hero [Ah Kd]
Hero: raises $4.00 to $6.00
Button: calls $6.00
SmallBlind: folds
BigBlind: folds
*** FLOP *** [Kh 8c 4s]
Hero: bets $8.00
Button: calls $8.00
*** TURN *** [Kh 8c 4s] [7d]
Hero: bets $20.00
Button: calls $20.00
*** RIVER *** [Kh 8c 4s 7d] [2s]
Hero: bets $45.00
Button: calls $45.00
*** SHOW DOWN ***
Hero: shows [Ah Kd] (a pair of Kings)
Button: mucks hand
Hero collected $161.00 from pot`);
                }}
                className="text-[10px] text-primary hover:underline"
              >
                Insert Sample PokerStars Hand
              </button>
            </div>
            <textarea
              rows={6}
              value={pasteText}
              onChange={e => setPasteText(e.target.value)}
              placeholder="Paste raw PokerStars text or live hand logs here..."
              className="w-full bg-[#12141C] border border-[#2B303E] rounded-xl p-3 text-xs text-white font-mono placeholder-gray-500 focus:outline-none focus:border-primary resize-none"
            />
          </div>

          {/* Messages */}
          {statusMessage && (
            <div className="p-3 bg-emerald-950/60 border border-emerald-600/50 rounded-lg flex items-center space-x-2 text-xs text-emerald-300">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 bg-red-950/60 border border-red-600/50 rounded-lg flex items-center space-x-2 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

        </div>

        {/* Bottom Actions */}
        <div className="px-6 py-4 border-t border-[#222631] bg-[#161820] flex items-center justify-between">
          <span className="text-[11px] text-gray-500">All data persists locally in your browser (IndexedDB)</span>
          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-[#222734] hover:bg-[#2B3142] text-gray-300 hover:text-white text-xs font-semibold rounded-lg transition"
            >
              Cancel
            </button>
            {settings?.geminiApiKey?.trim() && (
              <button
                onClick={handleSmartAIImport}
                disabled={isProcessing || !pasteText.trim()}
                title="Use Gemini AI to parse any unstructured or custom personal shorthand"
                className="flex items-center space-x-1.5 px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 disabled:opacity-50 text-amber-300 text-xs font-bold rounded-lg transition"
              >
                {isProcessing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Smart AI Parse</span>
              </button>
            )}
            <button
              onClick={handlePasteImport}
              disabled={isProcessing || !pasteText.trim()}
              className="px-5 py-2 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-xs font-bold rounded-lg transition shadow-lg shadow-orange-950/40"
            >
              {isProcessing ? 'Importing...' : 'Parse & Import'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
