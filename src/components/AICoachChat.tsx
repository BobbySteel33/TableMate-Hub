import React, { useState, useEffect, useRef } from 'react';
import { Card, PlayerArchetype, Street } from '../types/poker';
import { Bot, Send, User, Sparkles, MessageSquare, HelpCircle } from 'lucide-react';

interface AICoachChatProps {
  heroHand: [Card, Card];
  boardCards: Card[];
  currentStreet: Street;
  pot: number;
  villainStack: number;
  villainArchetype: PlayerArchetype;
  heroPosition: string;
  villainPosition: string;
  handObjective: string;
}

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
}

export const AICoachChat: React.FC<AICoachChatProps> = ({
  heroHand,
  boardCards,
  currentStreet,
  pot,
  villainStack,
  villainArchetype,
  heroPosition,
  villainPosition,
  handObjective
}) => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const heroStr = `${heroHand[0].rank}${heroHand[0].suit} ${heroHand[1].rank}${heroHand[1].suit}`;
  const boardStr = boardCards
    .slice(0, currentStreet === 'flop' ? 3 : currentStreet === 'turn' ? 4 : 5)
    .map(c => `${c.rank}${c.suit}`)
    .join(' ');

  // Auto-scroll to bottom of chat
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initial welcome message or street update
  useEffect(() => {
    const welcomeText = `I'm analyzing the ${currentStreet.toUpperCase()} spot. You have [${heroStr}] in ${heroPosition} on board [${boardStr}]. Villain is a ${villainArchetype} in ${villainPosition} (Pot: $${pot}, Villain Stack: $${villainStack}). What would you like to discuss about this range or line?`;
    
    setMessages([
      {
        id: 'init-1',
        sender: 'ai',
        text: welcomeText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  }, [currentStreet, villainArchetype]);

  const handleSend = (textToSend?: string) => {
    const query = textToSend || input.trim();
    if (!query) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    if (!textToSend) setInput('');

    // Generate intelligent coaching response based on query and game state
    setTimeout(() => {
      let reply = '';
      const lower = query.toLowerCase();

      if (lower.includes('range') || lower.includes('matrix') || lower.includes('combos')) {
        reply = `Against this ${villainArchetype} from ${villainPosition}, their preflop range starts around their standard opening/flatting frequency. On [${boardStr}], their action filters out complete air if they bet or call. Check the Range Matrix tab on your left to toggle continuance buckets and watch their combos reduce!`;
      } else if (lower.includes('bet') || lower.includes('size') || lower.includes('sizing')) {
        const spr = (villainStack / Math.max(pot, 1)).toFixed(1);
        reply = `With an SPR of ${spr}, consider our hand objective: "${handObjective}". If betting for value, a 50%-66% sizing targets their single pairs and draws. If we have a thin hand or want pot control, checking behind keeps their bluffs in and avoids bloating the pot against this archetype.`;
      } else if (lower.includes('check') || lower.includes('action')) {
        reply = `When ${villainPosition} (${villainArchetype}) acts, remember: an out-of-position check often indicates either showdown value or giving up, unless they are known to check-raise monsters. Since our hand is [${heroStr}], assess whether checking back allows us to realize equity safely or if betting denies equity to gutshots and overs.`;
      } else if (lower.includes('archetype') || lower.includes('nit') || lower.includes('maniac') || lower.includes('station')) {
        if (villainArchetype.includes('Station')) {
          reply = `A Sticky Calling Station does not fold pairs or gutshots to standard bets. Stop bluffing them! Focus on sizing up your value bets (66%-80% pot) and value betting thinner.`;
        } else if (villainArchetype.includes('OMC') || villainArchetype.includes('Nit')) {
          reply = `A Nit / OMC's range is heavily concentrated in high cards and pocket pairs. If an OMC puts money into the pot past the flop, their range is almost pure Monsters & Sets. Give them zero action when they raise.`;
        } else {
          reply = `Against an ${villainArchetype}, exploit their tendencies by letting them barrel their weak ranges while playing straightforward, fast-paced value against their calling ranges.`;
        }
      } else {
        reply = `In this spot on the ${currentStreet}, our primary thought process is: 1) What is Villain's range after their action? 2) What does our hand want to do (Value, Protection, Pot Control, or Bluff)? 3) What is the highest EV sizing that accomplishes that goal against a ${villainArchetype}?`;
      }

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, aiMsg]);
    }, 600);
  };

  const quickPrompts = [
    `What does Villain's range look like after their action?`,
    `What should our hand want to do on this texture?`,
    `How does a ${villainArchetype} react to a 66% bet?`,
    `Should we pot control or bet for protection?`
  ];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl flex flex-col h-[520px] shadow-xl overflow-hidden">
      {/* Chat Header */}
      <div className="bg-slate-950/80 border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600/30 border border-indigo-500/50 flex items-center justify-center text-indigo-400">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-xs sm:text-sm text-slate-100 flex items-center gap-1.5">
              <span>AI Poker Strategy Coach</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </h4>
            <p className="text-[10px] text-slate-400">Ask about ranges, exploitative adjustments, and lines</p>
          </div>
        </div>
      </div>

      {/* Message History */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-2.5 ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs shrink-0 ${
                msg.sender === 'user'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
              }`}
            >
              {msg.sender === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
            </div>

            <div
              className={`max-w-[85%] rounded-2xl p-3 text-xs leading-relaxed shadow-sm ${
                msg.sender === 'user'
                  ? 'bg-emerald-600 text-white rounded-tr-none'
                  : 'bg-slate-950/90 border border-slate-800 text-slate-200 rounded-tl-none'
              }`}
            >
              <p>{msg.text}</p>
              <span className="text-[9px] opacity-60 mt-1 block text-right font-mono">{msg.timestamp}</span>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts */}
      <div className="px-3 py-2 bg-slate-950/60 border-t border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        {quickPrompts.map((q, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(q)}
            className="px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white text-[10px] whitespace-nowrap border border-slate-700/60 transition-all"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input Field */}
      <div className="p-3 bg-slate-950 border-t border-slate-800 flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Ask coach: e.g. Why bet 66% here vs check back?"
          className="flex-1 bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
        />
        <button
          onClick={() => handleSend()}
          disabled={!input.trim()}
          className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-600 text-white transition-all shadow-md"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
