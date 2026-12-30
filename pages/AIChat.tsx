import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowUp, Bot, Sparkles } from 'lucide-react';

type ChatResult = {
  query: string;
  answer: string;
};

const CHAT_STORAGE_KEY = 'darklight-ai-chat-v1';
const MAX_MESSAGE_LENGTH = 4000;
const STREAM_CHUNK_SIZE = 3;
const STREAM_INTERVAL_MS = 14;

export const AIChat: React.FC = () => {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatResult[]>([]);
  const [hasLoadedChat, setHasLoadedChat] = useState(false);
  const [streamingMessageIndex, setStreamingMessageIndex] = useState<number | null>(null);
  const [streamedAnswer, setStreamedAnswer] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (!saved) return;
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        setMessages(parsed.filter((item): item is ChatResult =>
          item && typeof item.query === 'string' && typeof item.answer === 'string',
        ));
      }
    } catch {
      // Start with an empty chat when storage is unavailable or invalid.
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

  // The API returns a complete answer. Reveal it in small chunks to create
  // a natural reading effect without requiring server-side streaming.
  useEffect(() => {
    if (streamingMessageIndex === null) return;
    const fullAnswer = messages[streamingMessageIndex]?.answer;
    if (typeof fullAnswer !== 'string') {
      setStreamingMessageIndex(null);
      return;
    }

    const interval = window.setInterval(() => {
      setStreamedAnswer((current) => {
        const nextLength = Math.min(current.length + STREAM_CHUNK_SIZE, fullAnswer.length);
        if (nextLength >= fullAnswer.length) {
          window.clearInterval(interval);
          window.setTimeout(() => setStreamingMessageIndex(null), 0);
        }
        return fullAnswer.slice(0, nextLength);
      });
    }, STREAM_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [streamingMessageIndex, messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, streamedAnswer]);

  const handleSubmit = async () => {
    const query = draft.trim();
    if (!query || isSending) return;
    if (query.length > MAX_MESSAGE_LENGTH) {
      setError('Messages must be 4,000 characters or fewer.');
      return;
    }

    setError('');
    setDraft('');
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

      setMessages((current) => {
        const next = [...current, { query, answer: json.answer }];
        setStreamingMessageIndex(next.length - 1);
        setStreamedAnswer('');
        return next;
      });
    } catch (requestError) {
      setDraft(query);
      setError(requestError instanceof Error ? requestError.message : 'Unable to send your message. Please try again.');
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleDraftChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(event.target.value);
    event.target.style.height = 'auto';
    event.target.style.height = `${Math.min(event.target.scrollHeight, 160)}px`;
  };

  return (
    <section className="flex h-screen min-h-screen flex-col bg-gray-950">
      <header className="flex h-14 shrink-0 items-center border-b border-gray-800/80 px-4 md:px-6">
        <div className="flex items-center gap-2.5 text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/15 text-brand-400">
            <Bot size={19} />
          </span>
          <span className="text-sm font-semibold">Darklight Ai</span>
          <span className="ml-1 rounded-full border border-gray-700 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-gray-500">Knowledge assistant</span>
        </div>
      </header>

      <main className={`min-h-0 flex-1 overflow-y-auto px-4 ${messages.length ? 'py-8' : 'flex flex-col items-center justify-center pb-24'}`}>
        {messages.length ? (
          <div className="mx-auto w-full max-w-3xl space-y-8">
            {messages.map((message, messageIndex) => {
              const isStreaming = streamingMessageIndex === messageIndex;
              const answer = isStreaming ? streamedAnswer : message.answer;

              return (
                <div key={`${messageIndex}-${message.query}`} className="space-y-6">
                  <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-gray-800 px-4 py-3 text-sm leading-6 text-gray-100 sm:max-w-[80%]">
                    <p className="whitespace-pre-wrap break-words">{message.query}</p>
                  </div>

                  <article className="min-w-0 text-sm leading-7 text-gray-200">
                    <div className="mb-3 flex items-center gap-2 text-brand-400">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/10">
                        <Bot size={17} />
                      </span>
                      <span className="font-semibold">Darklight Ai</span>
                    </div>
                    <div className="markdown-answer break-words text-gray-200 [&_h1]:mb-3 [&_h1]:mt-7 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-lg [&_h3]:font-semibold [&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-6 [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-white [&_em]:italic [&_a]:text-brand-400 [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:border-brand-500 [&_blockquote]:pl-4 [&_blockquote]:text-gray-400 [&_hr]:my-6 [&_hr]:border-gray-800 [&_th]:bg-gray-800 [&_th]:px-3 [&_th]:py-2 [&_td]:border-t [&_td]:border-gray-800 [&_td]:px-3 [&_td]:py-2 [&_img]:my-4 [&_img]:rounded-xl">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          a: ({ node: _node, ...props }) => (
                            <a {...props} target="_blank" rel="noopener noreferrer" />
                          ),
                          table: ({ node: _node, ...props }) => (
                            <div className="my-4 overflow-x-auto rounded-xl border border-gray-800">
                              <table {...props} />
                            </div>
                          ),
                          pre: ({ node: _node, ...props }) => (
                            <pre {...props} className="my-4 overflow-x-auto rounded-xl border border-gray-800 bg-gray-900 p-4 text-[13px] leading-6" />
                          ),
                          code: ({ node: _node, className, children, ...props }) => (
                            <code
                              {...props}
                              className={`${className ?? ''} rounded-md bg-gray-800/80 px-1.5 py-0.5 font-mono text-[0.9em] text-brand-200`}
                            >
                              {children}
                            </code>
                          ),
                        }}
                      >
                        {answer}
                      </ReactMarkdown>
                      {isStreaming && <span aria-label="Writing response" className="ml-1 inline-block h-4 w-1 animate-pulse rounded-full bg-brand-400 align-middle" />}
                    </div>
                  </article>
                </div>
              );
            })}
            {isSending && (
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-400" />
                Thinking…
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-2 text-center">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-gray-800 bg-gray-900 text-brand-400 shadow-lg shadow-black/20">
              <Sparkles size={29} strokeWidth={1.5} />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-gray-100 md:text-3xl">
              What can I help with?
            </h1>
            <p className="mt-3 max-w-md text-sm leading-6 text-gray-500">
              Ask a question about your documents, concepts, or projects. I’ll help you work through it.
            </p>
          </div>
        )}
      </main>

      <div className="w-full shrink-0 px-4 pb-5 pt-3 md:pb-7">
        <div className="mx-auto max-w-3xl">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSubmit();
            }}
            className="rounded-3xl border border-gray-700 bg-gray-900 px-4 py-3 shadow-xl shadow-black/20 transition focus-within:border-gray-500"
          >
            <label htmlFor="chat-message" className="sr-only">Message Darklight Ai</label>
            <textarea
              ref={textareaRef}
              id="chat-message"
              rows={1}
              maxLength={MAX_MESSAGE_LENGTH}
              value={draft}
              onChange={handleDraftChange}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  if (draft.trim() && !isSending) void handleSubmit();
                }
              }}
              placeholder="Message Darklight Ai"
              className="max-h-40 min-h-7 w-full resize-none bg-transparent py-1 text-sm leading-6 text-gray-100 outline-none placeholder:text-gray-500"
            />
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[11px] text-gray-600">Enter to send · Shift + Enter for a new line</span>
              <button
                type="submit"
                aria-label="Send message"
                disabled={!draft.trim() || isSending}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-gray-950 transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:bg-gray-700 disabled:text-gray-500"
              >
                <ArrowUp size={18} strokeWidth={2.5} />
              </button>
            </div>
          </form>
          {error && <p role="alert" className="mt-2 px-4 text-sm text-red-400">{error}</p>}
          <p className="mt-2 text-center text-[11px] text-gray-600">Darklight Ai can make mistakes. Check important information.</p>
        </div>
      </div>
    </section>
  );
};
