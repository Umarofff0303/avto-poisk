'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  Bot,
  Sparkles,
  X,
  Send,
  Minimize2,
  Maximize2,
  Car,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  matchedProducts?: Array<{
    id: string;
    title: string;
    priceUzs: number;
    priceUsd: number;
    condition: string;
    oemNumber?: string;
  }>;
}

const QUICK_PROMPTS = [
  'Cobalt tormoz kolodkasi',
  'Gentra moy hajmi va filtri',
  'Nexia 3 ga qaysi svecha tushadi?',
  'Damas orqa reduktor moyi',
];

export function AiChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Assalomu alaykum! Men AvtoPoisk platformasining **AI Avto Maslahatchisiman**. \n\nSizga avtomobil ehtiyot qismlari, OEM kodlari, qismlar mosligi yoki bozordagi narxlar bo‘yicha qanday yordam bera olaman?',
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query || isLoading) return;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query,
    };

    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();
      const assistantMsg: Message = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.reply || 'Javob olishda xatolik yuz berdi.',
        matchedProducts: data.matchedProducts || [],
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          role: 'assistant',
          content: 'Kechirasiz, aloqa uzildi. Iltimos, qayta urinib ko‘ring.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* Floating Action Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 right-4 z-50 flex items-center gap-2.5 rounded-full border border-teal-400/40 bg-[#121215]/95 px-4 py-3 text-xs font-bold text-zinc-100 shadow-2xl backdrop-blur-md transition-all hover:border-teal-400 hover:scale-105 active:scale-95 sm:bottom-6 sm:right-6"
        >
          <div className="relative flex h-7 w-7 items-center justify-center rounded-full bg-teal-400 text-zinc-950">
            <Sparkles className="h-4 w-4" />
            <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 border-2 border-[#121215] animate-pulse" />
          </div>
          <span className="font-display tracking-wide">Avto AI Maslahatchi</span>
        </button>
      )}

      {/* Chat Popover Window */}
      {isOpen && (
        <div
          className={`fixed z-50 overflow-hidden border border-white/[0.1] bg-[#121215] shadow-2xl transition-all ${
            isMinimized
              ? 'bottom-20 right-4 h-14 w-80 rounded-2xl sm:bottom-6 sm:right-6'
              : 'bottom-0 right-0 h-[85vh] w-full rounded-t-3xl sm:bottom-6 sm:right-6 sm:h-[580px] sm:w-[400px] sm:rounded-3xl'
          }`}
        >
          {/* Header */}
          <div className="flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#18181b]/90 px-4 backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-teal-400/10 text-teal-300 border border-teal-400/30">
                <Bot className="h-4 w-4" />
                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 border border-[#18181b]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 font-display text-xs font-bold text-zinc-100">
                  <span>AvtoPoisk AI</span>
                  <span className="rounded bg-teal-400/20 px-1 py-0.2 font-mono text-[9px] text-teal-300">
                    GEMINI
                  </span>
                </div>
                <div className="text-[10px] text-zinc-400">Avto ehtiyot qismlar eksperti</div>
              </div>
            </div>

            <div className="flex items-center gap-1 text-zinc-400">
              <button
                type="button"
                onClick={() => setIsMinimized(!isMinimized)}
                className="hidden rounded-lg p-1.5 hover:bg-white/[0.06] hover:text-zinc-200 sm:block"
              >
                {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 hover:bg-white/[0.06] hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <div className="flex h-[calc(100%-56px)] flex-col">
              {/* Message Thread */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-teal-400 text-zinc-950 font-medium'
                          : 'border border-white/[0.08] bg-[#18181b] text-zinc-200'
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    </div>

                    {/* Matched product recommendations from AvtoPoisk */}
                    {msg.matchedProducts && msg.matchedProducts.length > 0 && (
                      <div className="mt-2 w-full max-w-[90%] space-y-1.5">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-teal-300">
                          Platformadagi mos ehtiyot qismlar:
                        </div>
                        {msg.matchedProducts.map((p) => (
                          <Link
                            key={p.id}
                            href={`/listings/${p.id}`}
                            onClick={() => setIsOpen(false)}
                            className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#18181b]/70 p-2.5 transition-all hover:border-teal-400/40 hover:bg-[#18181b]"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="truncate font-semibold text-zinc-200">{p.title}</div>
                              {p.oemNumber && (
                                <div className="font-mono text-[10px] text-zinc-400">
                                  OEM: {p.oemNumber}
                                </div>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono font-bold text-teal-300">
                                {Number(p.priceUzs).toLocaleString('uz-UZ')} UZS
                              </div>
                              <div className="text-[10px] text-zinc-500">${p.priceUsd}</div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {isLoading && (
                  <div className="flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#18181b] px-4 py-3 text-xs text-zinc-400">
                    <Sparkles className="h-4 w-4 animate-spin text-teal-300" />
                    <span>AvtoPoisk AI javob tayyorlamoqda...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick Prompt Chips */}
              {messages.length <= 3 && !isLoading && (
                <div className="border-t border-white/[0.06] bg-[#141417] px-3 py-2">
                  <div className="mb-1 text-[10px] font-medium text-zinc-500">Tezkor savollar:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => handleSend(q)}
                        className="rounded-lg border border-white/[0.08] bg-[#18181b] px-2 py-1 text-[10px] text-zinc-300 transition-colors hover:border-teal-400/30 hover:text-white"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Input Box */}
              <div className="border-t border-white/[0.08] bg-[#18181b] p-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Qism nomi, mashina yoki muammoni yozing..."
                    className="flex-1 rounded-xl border border-white/[0.1] bg-[#121215] px-3.5 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-teal-400 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    disabled={!input.trim() || isLoading}
                    onClick={() => handleSend()}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-400 text-zinc-950 transition-all hover:bg-teal-300 active:scale-95 disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
