import React, { useRef, useState, useEffect } from 'react';
import { AppSettings, exportDatabaseBackup, importDatabaseBackup } from '../utils/storage';
import { GEMINI_MODELS, normalizeGeminiModel, testGeminiConnection } from '../utils/geminiHandParser';
import {
  X,
  Download,
  Upload,
  Sparkles,
  Key,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Mic
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (newSettings: AppSettings) => void;
  onRefreshData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onRefreshData
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [apiKeyDraft, setApiKeyDraft] = useState(settings.geminiApiKey || '');
  const [modelDraft, setModelDraft] = useState(normalizeGeminiModel(settings.geminiModel));
  const [customPromptDraft, setCustomPromptDraft] = useState(settings.geminiCustomPrompt || '');
  const [showKey, setShowKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setApiKeyDraft(settings.geminiApiKey || '');
      setModelDraft(normalizeGeminiModel(settings.geminiModel));
      setCustomPromptDraft(settings.geminiCustomPrompt || '');
      setTestResult(null);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleExportBackup = async () => {
    const jsonStr = await exportDatabaseBackup();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `poker_study_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const text = await file.text();
    const success = await importDatabaseBackup(text);
    if (success) {
      alert('Backup successfully imported! Refreshing data...');
      onRefreshData();
      onClose();
    } else {
      alert('Failed to import backup. Please check file format.');
    }
  };

  const handleSaveAISettings = () => {
    onUpdateSettings({
      ...settings,
      geminiApiKey: apiKeyDraft.trim(),
      geminiModel: modelDraft,
      geminiCustomPrompt: customPromptDraft.trim()
    });
  };

  const handleTestConnection = async () => {
    handleSaveAISettings();
    setIsTesting(true);
    setTestResult(null);
    const res = await testGeminiConnection(apiKeyDraft, modelDraft);
    setIsTesting(false);
    setTestResult({ ok: res.success, msg: res.message });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-xl max-h-[92vh] bg-[#12141A] border border-[#262B36] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-gray-200">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#222631] bg-[#161820] shrink-0">
          <h2 className="text-sm font-bold text-white">Application Settings</h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-[#222631] transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Settings Form */}
        <div className="p-6 space-y-6 overflow-y-auto">
          
          {/* 4-Color Deck Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-white">4-Color Deck</div>
              <div className="text-[11px] text-gray-400">Spades (Black), Hearts (Red), Diamonds (Blue), Clubs (Green)</div>
            </div>
            <button
              onClick={() => onUpdateSettings({ ...settings, fourColorDeck: !settings.fourColorDeck })}
              className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                settings.fourColorDeck ? 'bg-primary' : 'bg-[#252A37]'
              }`}
            >
              <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                settings.fourColorDeck ? 'translate-x-5' : 'translate-x-0'
              }`} />
            </button>
          </div>

          {/* Default Currency Mode */}
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-white">Display Units</div>
              <div className="text-[11px] text-gray-400">Toggle between Big Blinds (BB) and Cash ($)</div>
            </div>
            <div className="flex bg-[#181B24] p-0.5 rounded-lg border border-[#2B303E] text-xs">
              <button
                onClick={() => onUpdateSettings({ ...settings, currencyDisplay: 'BB' })}
                className={`px-3 py-1 rounded transition ${settings.currencyDisplay === 'BB' ? 'bg-primary text-white font-bold' : 'text-gray-400'}`}
              >
                BB
              </button>
              <button
                onClick={() => onUpdateSettings({ ...settings, currencyDisplay: '$' })}
                className={`px-3 py-1 rounded transition ${settings.currencyDisplay === '$' ? 'bg-primary text-white font-bold' : 'text-gray-400'}`}
              >
                $
              </button>
            </div>
          </div>

          {/* Optional Gemini AI Voice Mode Section (TableMate Style) */}
          <div className="pt-4 border-t border-[#222631] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-lg bg-primary/15 border border-primary/40 flex items-center justify-center text-primary">
                  <Mic className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-white flex items-center space-x-1.5">
                    <span>AI Voice Hand Setup</span>
                    <span className="text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded bg-primary/15 text-primary border border-primary/30">
                      Optional
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-400">
                    Link your Gemini API key (like TableMate) to talk hands into the Replayer
                  </div>
                </div>
              </div>
              <button
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    aiVoiceModeEnabled: !settings.aiVoiceModeEnabled
                  })
                }
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 shrink-0 ${
                  settings.aiVoiceModeEnabled ? 'bg-primary' : 'bg-[#252A37]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    settings.aiVoiceModeEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {settings.aiVoiceModeEnabled && (
              <div className="bg-[#161923] border border-[#282F40] rounded-xl p-4 space-y-3.5">
                {/* API Key Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400 flex items-center space-x-1">
                      <Key className="w-3 h-3 text-primary" />
                      <span>Gemini API Key</span>
                    </label>
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-semibold text-sky-400 hover:underline"
                    >
                      Get API key →
                    </a>
                  </div>
                  <div className="relative">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={apiKeyDraft}
                      onChange={e => setApiKeyDraft(e.target.value)}
                      onBlur={handleSaveAISettings}
                      placeholder="Paste your Gemini API key (AIza...)"
                      className="w-full bg-[#0F1117] border border-[#2B3142] rounded-lg pl-3 pr-9 py-2 text-xs font-mono text-white placeholder-gray-500 focus:outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey(prev => !prev)}
                      className="absolute right-2.5 top-2 text-gray-400 hover:text-white"
                    >
                      {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Model Selector */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400 flex items-center space-x-1">
                    <Sparkles className="w-3 h-3 text-primary" />
                    <span>Gemini Model</span>
                  </label>
                  <select
                    value={modelDraft}
                    onChange={e => {
                      const nextModel = e.target.value;
                      setModelDraft(nextModel);
                      onUpdateSettings({
                        ...settings,
                        geminiApiKey: apiKeyDraft.trim(),
                        geminiModel: nextModel,
                        geminiCustomPrompt: customPromptDraft.trim()
                      });
                    }}
                    className="w-full bg-[#0F1117] border border-[#2B3142] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-primary"
                  >
                    {GEMINI_MODELS.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Optional Custom Poker Shorthand Prompt */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block">
                    Custom Poker Preferences (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={customPromptDraft}
                    onChange={e => setCustomPromptDraft(e.target.value)}
                    onBlur={handleSaveAISettings}
                    placeholder='e.g. "Default to $2/$5 8-max live cash, 150BB effective unless I state otherwise."'
                    className="w-full bg-[#0F1117] border border-[#2B3142] rounded-lg p-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary resize-none"
                  />
                </div>

                {/* Test Connection Row */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="text-[11px] min-w-0">
                    {testResult ? (
                      <span
                        className={`inline-flex items-center space-x-1 font-semibold ${
                          testResult.ok ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {testResult.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">{testResult.msg}</span>
                      </span>
                    ) : (
                      <span className="text-gray-500">Stored locally in your browser only.</span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isTesting}
                    onClick={handleTestConnection}
                    className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#222838] hover:bg-[#2B3347] border border-[#364059] text-xs font-bold text-white transition shrink-0"
                  >
                    {isTesting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-primary" />
                    )}
                    <span>{isTesting ? 'Testing...' : 'Test Connection'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Backup & Restore */}
          <div className="pt-4 border-t border-[#222631] space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Data & Backup (IndexedDB)
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={handleExportBackup}
                className="flex items-center justify-center space-x-2 py-2 px-3 bg-[#1C202C] hover:bg-[#252B3B] border border-[#2B303E] text-xs font-semibold rounded-lg text-gray-300 hover:text-white transition"
              >
                <Download className="w-3.5 h-3.5 text-primary" />
                <span>Export JSON Backup</span>
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center space-x-2 py-2 px-3 bg-[#1C202C] hover:bg-[#252B3B] border border-[#2B303E] text-xs font-semibold rounded-lg text-gray-300 hover:text-white transition"
              >
                <Upload className="w-3.5 h-3.5 text-primary" />
                <span>Import JSON Backup</span>
              </button>
              <input
                type="file"
                ref={fileInputRef}
                accept=".json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </div>
          </div>

        </div>

        <div className="px-6 py-4 border-t border-[#222631] bg-[#161820] flex justify-end shrink-0">
          <button
            onClick={() => {
              handleSaveAISettings();
              onClose();
            }}
            className="px-4 py-2 bg-primary hover:bg-primary-hover text-white text-xs font-bold rounded-lg transition"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};
