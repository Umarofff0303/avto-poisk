'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  X,
  ArrowUp,
  RotateCcw,
  Bot,
  User as UserIcon,
  ShoppingBag,
  Minimize2,
  Maximize2,
  ExternalLink,
} from 'lucide-react';

interface MatchedProduct {
  id: string;
  title: string;
  priceUzs: number;
  priceUsd: number;
  condition: string;
  oemNumber?: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  matchedProducts?: MatchedProduct[];
}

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
        'Assalomu alaykum! Men AvtoPoisk platformasining **AI Avto Maslahatchisiman**.\n\nAvtomobilingiz muammosi, kerakli ehtiyot qism, OEM kodlar yoki narxlar bo‘yicha istalgan savolingizni bering.',
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen && !isMinimized) {
      scrollToBottom();
      textareaRef.current?.focus();
    }
  }, [messages, isOpen, isMinimized]);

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
    } catch {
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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        content:
          'Yangi suhbat boshlandi. Qanday avto detal yoki maslahat kerak?',
      },
    ]);
  };

  return (
    <>
      {/* Floating ChatGPT Trigger Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 right-4 z-50 flex items-center gap-2.5 rounded-full bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-xl shadow-slate-900/25 transition-all hover:bg-slate-800 hover:scale-105 active:scale-95 sm:bottom-6 sm:right-6 dark:bg-teal-400 dark:text-zinc-950 dark:hover:bg-teal-300"
          aria-label="AvtoPoisk AI chatini ochish"
        >
          <Sparkles className="h-4 w-4 shrink-0 text-amber-300 dark:text-zinc-950" />
          <span className="font-medium">AvtoPoisk AI</span>
        </button>
      )}

      {/* ChatGPT Style Floating Window */}
      {isOpen && (
        <div
          className={`fixed z-50 flex flex-col overflow-hidden border border-slate-200 bg-white shadow-2xl transition-all dark:border-slate-800 dark:bg-slate-950 ${
            isMinimized
              ? 'bottom-20 right-4 h-14 w-80 rounded-2xl sm:bottom-6 sm:right-6'
              : 'bottom-0 right-0 h-[88vh] w-full rounded-t-3xl sm:bottom-6 sm:right-6 sm:h-[620px] sm:w-[440px] sm:rounded-3xl'
          }`}
        >
          {/* ChatGPT Style Clean Header */}
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-teal-400 dark:text-zinc-950">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  AvtoPoisk AI
                </h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Avto maslahatchi
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={clearChat}
                title="Yangi suhbat"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsMinimized(!isMinimized)}
                className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 sm:block dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <div className="flex flex-1 flex-col overflow-hidden">
              {/* ChatGPT Messages Feed */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-teal-300">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}

                    <div className="max-w-[85%] space-y-2">
                      <div
                        className={`rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-slate-900 text-white dark:bg-teal-400 dark:text-zinc-950'
                            : 'bg-slate-100/80 text-slate-800 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        <div className="whitespace-pre-wrap">{msg.content}</div>
                      </div>

                      {/* Clean Product Chips if matches found */}
                      {msg.matchedProducts && msg.matchedProducts.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <p className="text-[10px] font-semibold text-slate-400">
                            Mos ehtiyot qismlar:
                          </p>
                          {msg.matchedProducts.map((p) => (
                            <Link
                              key={p.id}
                              href={`/listings/${p.id}`}
                              onClick={() => setIsOpen(false)}
                              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-2.5 text-xs transition-colors hover:border-teal-400 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-850"
                            >
                              <div className="min-w-0 pr-2">
                                <p className="truncate font-medium text-slate-900 dark:text-white">
                                  {p.title}
                                </p>
                                {p.oemNumber && (
                                  <span className="font-mono text-[10px] text-slate-400">
                                    OEM: {p.oemNumber}
                                  </span>
                                )}
                              </div>
                              <span className="shrink-0 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                {Number(p.priceUzs).toLocaleString('uz-UZ')} so‘m
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    {msg.role === 'user' && (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <UserIcon className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                ))}

                {isLoading && (
                  <div className="flex items-center gap-2.5 text-slate-400 text-xs">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
                      <Sparkles className="h-3.5 w-3.5 animate-spin text-teal-400" />
                    </div>
                    <span>AvtoPoisk AI javob yozmoqda...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* ChatGPT Style Clean Input Bar at Bottom */}
              <div className="border-t border-slate-100 bg-white p-3 dark:border-slate-850 dark:bg-slate-950">
                <div className="relative flex items-center rounded-2xl border border-slate-200 bg-slate-50/70 p-1.5 focus-within:border-slate-400 focus-within:bg-white dark:border-slate-800 dark:bg-slate-900 dark:focus-within:border-slate-700">
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Xabar yozing (masalan: Cobalt tormoz kolodkasi)..."
                    className="max-h-28 flex-1 resize-none bg-transparent px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    disabled={!input.trim() || isLoading}
                    onClick={() => handleSend()}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition-all hover:opacity-90 disabled:opacity-30 dark:bg-teal-400 dark:text-zinc-950"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1.5 text-center text-[10px] text-slate-400">
                  AvtoPoisk AI avto ehtiyot qismlari bo‘yicha maslahat beradi.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
