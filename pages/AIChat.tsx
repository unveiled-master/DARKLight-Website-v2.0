import React, { useEffect, useState } from 'react';
import { ArrowUp, Bot } from 'lucide-react';

type Source = {
  filename?: string;
  pageNumber?: number;
  content?: string;
};

type ChatResult = {
  query: string;
  answer: string;
  sources: Source[];
};

const CHAT_STORAGE_KEY = 'darklight-ai-chat-v1';

export const AIChat: React.FC = () => {
  const [draft, setDraft] = useState('what is digitalin');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatResult[]>([]);
  const [hasLoadedChat, setHasLoadedChat] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (!saved) return;
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        setMessages(parsed.filter((item): item is ChatResult =>
          item && typeof item.query === 'string' && typeof item.answer === 'string' && Array.isArray(item.sources),
        ));
      }
    } catch {
      // Ignore unavailable storage or invalid saved data and start with an empty chat.
    } finally {
      setHasLoadedChat(true);
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedChat) return;
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // The current chat remains usable if browser storage is full or unavailable.
    }
  }, [messages, hasLoadedChat]);

  const handleSubmit = async () => {
    const query = draft.trim();
    if (!query || isSending) return;
    if (query.length > 4000) {
      setError('Messages must be 4,000 characters or fewer.');
      return;
    }

    setError('');
    setIsSending(true);
    const data = {
      query,
      topK: 2,
    };
    try {
      const queryUrl = import.meta.env.VITE_RAG_QUERY_URL;
      if (!queryUrl) throw new Error('Missing VITE_RAG_QUERY_URL in the environment.');
      const response = await fetch(queryUrl, {
        method: 'post',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await response.json();
      if (!response.ok) {
        const details = Array.isArray(json?.message) ? json.message.join(' ') : json?.message;
        throw new Error(details || 'Unable to send your message. Please try again.');
      }
      if (typeof json?.answer !== 'string') {
        throw new Error('The response did not include an answer. Please try again.');
      }
      setMessages((current) => [...current, {
        query,
        answer: json.answer,
        sources: Array.isArray(json.sources) ? json.sources : [],
      }]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to send your message. Please try again.');
    } finally {
      setIsSending(false);
    }
  }

  return (
    <section className="flex h-screen min-h-screen flex-col bg-gray-950">
      <header className="flex h-14 shrink-0 items-center px-4 md:px-6">
        <div className="flex items-center gap-2.5 text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/15 text-brand-400">
            <Bot size={19} />
          </span>
          <span className="text-sm font-semibold">Darklight Ai</span>
        </div>
      </header>

      <main className={`min-h-0 flex-1 overflow-y-auto px-4 ${messages.length ? 'py-8' : 'flex flex-col items-center justify-center pb-32'}`}>
        {messages.length ? (
          <div className="mx-auto w-full max-w-3xl space-y-6">
            {messages.map((message, messageIndex) => (
              <div key={`${messageIndex}-${message.query}`} className="space-y-6">
                <div className="ml-auto max-w-[85%] rounded-2xl bg-gray-800 px-4 py-3 text-sm leading-6 text-gray-100">
                  {message.query}
                </div>
                <article className="rounded-2xl border border-gray-800 bg-gray-900/70 p-5 text-sm leading-7 text-gray-200">
                  <div className="mb-3 flex items-center gap-2 text-brand-400">
                    <Bot size={18} />
                    <span className="font-semibold">Darklight Ai</span>
                  </div>
                  <p className="whitespace-pre-wrap">{message.answer}</p>
                  {message.sources.length > 0 && (
                    <div className="mt-5 border-t border-gray-800 pt-4">
                      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Sources</h2>
                      <ul className="space-y-2">
                        {message.sources.map((source, index) => (
                          <li key={`${source.filename ?? 'source'}-${source.pageNumber ?? index}`} className="rounded-lg bg-gray-950/70 px-3 py-2 text-xs text-gray-400">
                            <p className="font-medium text-gray-300">
                              {source.filename || `Source ${index + 1}`}
                              {typeof source.pageNumber === 'number' && ` (page ${source.pageNumber})`}
                            </p>
                            {source.content && <p className="mt-1 line-clamp-3">{source.content}</p>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl border border-gray-800 bg-gray-900 text-brand-400">
              <Bot size={28} strokeWidth={1.6} />
            </div>
            <h1 className="text-center text-2xl font-semibold tracking-tight text-gray-100 md:text-3xl">
              What can I help with?
            </h1>
          </>
        )}
      </main>

      <div className="w-full shrink-0 px-4 pb-6 md:pb-8">
        <div className="mx-auto max-w-3xl">
          <label htmlFor="chat-message" className="sr-only">Message Darklight Ai</label>
          <div className="flex items-end gap-3 rounded-3xl border border-gray-700 bg-gray-900 px-4 py-3 shadow-xl shadow-black/20 focus-within:border-gray-500">
            <textarea
              id="chat-message"
              rows={1}
              maxLength={4000}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) event.preventDefault();
              }}
              placeholder="Message Darklight Ai"
              className="max-h-40 min-h-7 flex-1 resize-none bg-transparent py-1 text-sm leading-6 text-gray-100 outline-none placeholder:text-gray-500"
            />
            <button
              type="button"
              aria-label="Send message"
              disabled={!draft.trim() || isSending}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-gray-950 transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:bg-gray-700 disabled:text-gray-500"
              onClick={handleSubmit}
            >
              <ArrowUp size={18} strokeWidth={2.5} />
            </button>
          </div>
          {error && <p role="alert" className="mt-2 px-4 text-sm text-red-400">{error}</p>}
        </div>
      </div>
    </section>
  );
};
