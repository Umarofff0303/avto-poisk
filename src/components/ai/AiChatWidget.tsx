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
import { useIsTelegram } from '@/context/TelegramContext';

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

export function AiChatWidget({ keyboardOpen = false, hideLauncher = false }: { keyboardOpen?: boolean; hideLauncher?: boolean }) {
  const isTma = useIsTelegram();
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

  useEffect(() => {
    const open = () => setIsOpen(true);
    window.addEventListener('avtopoisk-help', open);
    return () => window.removeEventListener('avtopoisk-help', open);
  }, []);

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

  const floatingBottomClass = isTma
    ? 'md:bottom-24 md:right-4'
    : 'md:bottom-6 md:right-6';

  return (
    <>
      {/* Floating Trigger Button — yields while software keyboard is active */}
      {!hideLauncher && !isOpen && !keyboardOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className={`relative mx-4 mb-4 flex w-fit items-center md:fixed z-50 gap-2 rounded-md border border-[var(--accent)] bg-primary px-3.5 py-2.5 text-xs font-bold text-white hover:bg-primary-hover ${floatingBottomClass}`}
          aria-label="AvtoPoisk AI chatini ochish"
        >
          <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span>AvtoPoisk AI</span>
        </button>
      )}

      {/* Floating Chat Window */}
      {isOpen && !(isMinimized && keyboardOpen) && (
        <div
          role="dialog"
          aria-label="AvtoPoisk AI maslahatchi"
          className={`fixed z-50 flex flex-col overflow-hidden border border-[var(--border)] bg-white shadow-lg ${
            isMinimized
              ? `${floatingBottomClass} h-14 w-80 rounded-md`
              : 'bottom-0 right-0 h-[min(85dvh,calc(var(--vvh,100dvh)-8px))] max-h-[calc(var(--vvh,100dvh)-8px)] w-full rounded-t-md md:bottom-6 md:right-6 md:h-[min(620px,calc(var(--vvh,100dvh)-48px))] md:w-[440px] md:rounded-md'
          }`}
        >
          {/* Header */}
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[#F5F6F8] px-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--accent)] text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-[var(--foreground)]">
                  AvtoPoisk AI
                </h3>
                <p className="text-[10px] text-[var(--muted)]">
                  Avto maslahatchi
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={clearChat}
                title="Yangi suhbat"
                className="rounded p-1.5 text-[var(--muted)] hover:bg-slate-200/70 hover:text-[var(--foreground)]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsMinimized(!isMinimized)}
                className="hidden rounded p-1.5 text-[var(--muted)] hover:bg-slate-200/70 hover:text-[var(--foreground)] sm:block"
              >
                {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Chatni yopish"
                className="rounded p-1.5 text-[var(--muted)] hover:bg-slate-200/70 hover:text-[var(--foreground)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <div className="flex flex-1 flex-col overflow-hidden">
              {/* Messages Feed */}
              <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[var(--foreground)]">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}

                    <div className="max-w-[85%] space-y-2">
                      <div
                        className={`rounded-md px-4 py-2.5 text-xs leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-[var(--accent)] text-white'
                            : 'bg-[#F5F6F8] text-[var(--foreground)]'
                        }`}
                      >
                        <div className="whitespace-pre-wrap">{msg.content}</div>
                      </div>

                      {/* Product Chips */}
                      {msg.matchedProducts && msg.matchedProducts.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <p className="text-[10px] font-semibold text-[var(--muted)]">
                            Mos ehtiyot qismlar:
                          </p>
                          {msg.matchedProducts.map((p) => (
                            <Link
                              key={p.id}
                              href={`/listings/${p.id}`}
                              onClick={() => setIsOpen(false)}
                              className="flex items-center justify-between rounded border border-[var(--border)] bg-white p-2.5 text-xs hover:border-[var(--accent)] hover:bg-slate-50"
                            >
                              <div className="min-w-0 pr-2">
                                <p className="truncate font-medium text-[var(--foreground)]">
                                  {p.title}
                                </p>
                                {p.oemNumber && (
                                  <span className="font-mono text-[10px] tabular-nums text-[var(--muted)]">
                                    OEM: {p.oemNumber}
                                  </span>
                                )}
                              </div>
                              <span className="shrink-0 font-mono font-bold tabular-nums text-emerald-700">
                                {Number(p.priceUzs).toLocaleString('uz-UZ')} so‘m
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    {msg.role === 'user' && (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-200 text-slate-700">
                        <UserIcon className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                ))}

                {isLoading && (
                  <div className="flex items-center gap-2.5 text-xs text-[var(--muted)]">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100">
                      <Sparkles className="h-3.5 w-3.5 animate-pulse text-[var(--accent)]" />
                    </div>
                    <span>AvtoPoisk AI javob yozmoqda...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Input Bar */}
              <div className="border-t border-[var(--border)] bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
                <div className="relative flex items-center rounded-md border border-[var(--border)] bg-[#F5F6F8] p-1.5 focus-within:border-[var(--accent)] focus-within:bg-white">
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Xabar yozing (masalan: Cobalt tormoz kolodkasi)..."
                    className="max-h-28 flex-1 resize-none bg-transparent px-3 py-1.5 text-base text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none sm:text-xs"
                  />
                  <button
                    type="button"
                    disabled={!input.trim() || isLoading}
                    onClick={() => handleSend()}
                    aria-label="Yuborish"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1.5 text-center text-[10px] text-[var(--muted)]">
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
