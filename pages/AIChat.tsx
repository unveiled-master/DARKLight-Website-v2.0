import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Bot, Check, Copy, LoaderCircle, Sparkles } from 'lucide-react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github-dark.css';

type ChatMessage = {
  id: string;
  query: string;
  answer: string;
};

const CHAT_STORAGE_KEY = 'darklight-ai-chat-v2';
const LEGACY_CHAT_STORAGE_KEY = 'darklight-ai-chat-v1';
const STREAM_CHARS_PER_TICK = 4;
const STREAM_INTERVAL_MS = 12;

const markdownComponents: Components = {
  h1: (props) => <h1 className="mb-4 mt-7 text-2xl font-bold tracking-tight text-white first:mt-0" {...props} />,
  h2: (props) => <h2 className="mb-3 mt-6 text-xl font-semibold tracking-tight text-white first:mt-0" {...props} />,
  h3: (props) => <h3 className="mb-2 mt-5 text-lg font-semibold text-white first:mt-0" {...props} />,
  p: (props) => <p className="mb-4 leading-7 last:mb-0" {...props} />,
  ul: (props) => <ul className="mb-4 list-disc space-y-1.5 pl-6 marker:text-brand-400" {...props} />,
  ol: (props) => <ol className="mb-4 list-decimal space-y-1.5 pl-6 marker:font-semibold marker:text-brand-400" {...props} />,
  li: (props) => <li className="pl-1 leading-7" {...props} />,
  a: (props) => <a className="text-brand-400 underline decoration-brand-400/40 underline-offset-4 hover:text-brand-300" target="_blank" rel="noreferrer" {...props} />,
  blockquote: (props) => <blockquote className="my-4 border-l-2 border-brand-400/70 bg-gray-900/70 py-2 pl-4 pr-3 text-gray-300" {...props} />,
  hr: (props) => <hr className="my-6 border-gray-800" {...props} />,
  table: (props) => <div className="my-5 overflow-x-auto rounded-xl border border-gray-800"><table className="w-full border-collapse text-left text-sm" {...props} /></div>,
  th: (props) => <th className="whitespace-nowrap border-b border-gray-700 bg-gray-900 px-3 py-2.5 font-semibold text-gray-100" {...props} />,
  td: (props) => <td className="border-b border-gray-800 px-3 py-2.5 align-top text-gray-300 last:border-b-0" {...props} />,
  pre: (props) => <pre className="my-4 overflow-x-auto rounded-xl border border-gray-800 bg-[#0d1117] p-4 text-[13px] leading-6" {...props} />,
  code: ({ className, children, ...props }) => (
    <code className={className ?? 'rounded bg-gray-800/90 px-1.5 py-0.5 font-mono text-[0.9em] text-brand-200'} {...props}>
      {children}
    </code>
  ),
  strong: (props) => <strong className="font-semibold text-white" {...props} />,
};

export const AIChat: React.FC = () => {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [pendingQuery, setPendingQuery] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [visibleAnswers, setVisibleAnswers] = useState<Record<string, string>>({});
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [hasLoadedChat, setHasLoadedChat] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY)
        ?? localStorage.getItem(LEGACY_CHAT_STORAGE_KEY);
      if (!saved) return;

      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const restored = parsed
          .filter((item) => item && typeof item.query === 'string' && typeof item.answer === 'string')
          .map((item, index) => ({
            id: typeof item.id === 'string' ? item.id : `restored-${index}-${Date.now()}`,
            query: item.query as string,
            answer: item.answer as string,
          }));
        setMessages(restored);
        setVisibleAnswers(Object.fromEntries(restored.map((message) => [message.id, message.answer])));
      }
    } catch {
      // Start with an empty chat if storage is unavailable or invalid.
    } finally {
      setHasLoadedChat(true);
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedChat) return;
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Keep the current chat usable if browser storage is unavailable.
    }
  }, [messages, hasLoadedChat]);

  useEffect(() => {
    if (!streamingMessageId) return;
    const message = messages.find((item) => item.id === streamingMessageId);
    if (!message) {
      setStreamingMessageId(null);
      return;
    }

    let position = 0;
    const timer = window.setInterval(() => {
      position = Math.min(position + STREAM_CHARS_PER_TICK, message.answer.length);
      setVisibleAnswers((current) => ({ ...current, [message.id]: message.answer.slice(0, position) }));
      if (position >= message.answer.length) {
        window.clearInterval(timer);
        setStreamingMessageId(null);
      }
    }, STREAM_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [streamingMessageId, messages]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || !shouldAutoScrollRef.current) return;
    container.scrollTo({ top: container.scrollHeight, behavior: 'auto' });
  }, [messages, visibleAnswers, pendingQuery]);

  const handleSubmit = async () => {
    const query = draft.trim();
    if (!query || isSending || streamingMessageId) return;
    if (query.length > 4000) {
      setError('Messages must be 4,000 characters or fewer.');
      return;
    }

    setError('');
    setDraft('');
    setPendingQuery(query);
    shouldAutoScrollRef.current = true;
    setIsSending(true);

    try {
      const queryUrl = import.meta.env.VITE_RAG_QUERY_URL;
      if (!queryUrl) throw new Error('Missing VITE_RAG_QUERY_URL in the environment.');

      const response = await fetch(queryUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, topK: 2 }),
      });
      const json = await response.json();

      if (!response.ok) {
        const details = Array.isArray(json?.message) ? json.message.join(' ') : json?.message;
        throw new Error(details || 'Unable to send your message. Please try again.');
      }
      if (typeof json?.answer !== 'string') {
        throw new Error('The response did not include an answer. Please try again.');
      }

      const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `message-${Date.now()}`;
      setMessages((current) => [...current, { id, query, answer: json.answer }]);
      setVisibleAnswers((current) => ({ ...current, [id]: '' }));
      setStreamingMessageId(id);
    } catch (requestError) {
      setDraft(query);
      setError(requestError instanceof Error ? requestError.message : 'Unable to send your message. Please try again.');
    } finally {
      setIsSending(false);
      setPendingQuery(null);
      textareaRef.current?.focus();
    }
  };

  const copyAnswer = async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.answer);
      setCopiedMessageId(message.id);
      window.setTimeout(() => setCopiedMessageId((current) => current === message.id ? null : current), 1600);
    } catch {
      setError('Could not copy this response. Check your browser clipboard permissions.');
    }
  };

  return (
    <section className="flex h-screen min-h-screen flex-col overflow-hidden bg-gray-950 text-gray-100">
      <header className="z-10 flex h-14 shrink-0 items-center border-b border-gray-800/80 bg-gray-950/95 px-4 backdrop-blur md:px-6">
        <div className="flex items-center gap-2.5 text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/15 text-brand-400">
            <Bot size={19} />
          </span>
          <span className="text-sm font-semibold tracking-tight">Darklight AI</span>
          <span className="ml-1 hidden items-center gap-1 rounded-full border border-gray-800 px-2 py-0.5 text-[10px] font-medium text-gray-500 sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Knowledge assistant
          </span>
        </div>
      </header>

      <main
        ref={messagesContainerRef}
        onScroll={(event) => {
          const element = event.currentTarget;
          shouldAutoScrollRef.current =
            element.scrollHeight - element.scrollTop - element.clientHeight < 120;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-8"
      >
        {messages.length === 0 && !pendingQuery ? (
          <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center pb-16 text-center">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-gray-800 bg-gray-900 text-brand-400 shadow-lg shadow-black/20">
              <Sparkles size={29} strokeWidth={1.5} />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-gray-100 md:text-3xl">
              What can I help with?
            </h1>
            <p className="mt-3 max-w-md text-sm leading-6 text-gray-500">
              Ask a question about microcontrollers, electronics, or anything in the Darklight knowledge base.
            </p>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl space-y-8 pb-8">
            {messages.map((message) => {
              const isStreaming = streamingMessageId === message.id;
              const visibleAnswer = visibleAnswers[message.id] ?? message.answer;

              return (
                <div key={message.id} className="space-y-5">
                  <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-gray-800 px-4 py-3 text-sm leading-6 text-gray-100 shadow-sm md:max-w-[80%]">
                    <p className="whitespace-pre-wrap break-words">{message.query}</p>
                  </div>

                  <article className="group/answer min-w-0">
                    <div className="mb-3 flex items-center gap-2 text-brand-400">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/10">
                        <Bot size={17} />
                      </span>
                      <span className="text-sm font-semibold text-gray-200">Darklight AI</span>
                    </div>

                    <div className="min-w-0 break-words text-[14px] leading-7 text-gray-200 md:text-[15px]">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        rehypePlugins={[rehypeHighlight]}
                        components={markdownComponents}
                      >
                        {visibleAnswer}
                      </ReactMarkdown>
                      {isStreaming && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse rounded-sm bg-brand-400" aria-label="Generating response" />}
                    </div>

                    {!isStreaming && (
                      <div className="mt-3 flex items-center">
                        <button
                          type="button"
                          onClick={() => copyAnswer(message)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-gray-500 transition hover:bg-gray-900 hover:text-gray-200"
                          aria-label="Copy response"
                        >
                          {copiedMessageId === message.id ? <Check size={14} /> : <Copy size={14} />}
                          {copiedMessageId === message.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    )}
                  </article>
                </div>
              );
            })}
            {isSending && pendingQuery && (
              <div className="space-y-5" role="status" aria-live="polite">
                <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-gray-800 px-4 py-3 text-sm leading-6 text-gray-100 shadow-sm md:max-w-[80%]">
                  <p className="whitespace-pre-wrap break-words">{pendingQuery}</p>
                </div>
                <div className="flex items-center gap-3 text-sm text-gray-400">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/10 text-brand-400">
                    <Bot size={17} />
                  </span>
                  <LoaderCircle size={15} className="animate-spin text-brand-400" />
                  <span>Thinking through your question…</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </main>

      <footer className="w-full shrink-0 px-4 pb-5 pt-2 md:pb-7">
        <div className="mx-auto max-w-3xl">
          <label htmlFor="chat-message" className="sr-only">Message Darklight AI</label>
          <div className="flex items-end gap-3 rounded-3xl border border-gray-700/90 bg-gray-900 px-4 py-3 shadow-xl shadow-black/20 transition focus-within:border-gray-500">
            <textarea
              ref={textareaRef}
              id="chat-message"
              rows={1}
              maxLength={4000}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder="Message Darklight AI"
              className="max-h-40 min-h-7 flex-1 resize-none bg-transparent py-1 text-sm leading-6 text-gray-100 outline-none placeholder:text-gray-500"
              aria-describedby={error ? 'chat-error' : undefined}
            />
            <button
              type="button"
              aria-label="Send message"
              disabled={!draft.trim() || isSending || Boolean(streamingMessageId)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-gray-950 transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:bg-gray-700 disabled:text-gray-500"
              onClick={() => void handleSubmit()}
            >
              {isSending ? <LoaderCircle size={18} className="animate-spin" /> : <ArrowUp size={18} strokeWidth={2.5} />}
            </button>
          </div>
          {error && <p id="chat-error" role="alert" className="mt-2 px-4 text-sm text-red-400">{error}</p>}
          <p className="mt-2 text-center text-[11px] text-gray-600">Darklight AI can make mistakes. Check important information.</p>
        </div>
      </footer>
    </section>
  );
};
