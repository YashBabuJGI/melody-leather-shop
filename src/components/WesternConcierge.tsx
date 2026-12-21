import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { ArrowDown, ArrowRight, LoaderCircle, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { Product } from '@/types/product';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';

type ChatRole = 'user' | 'assistant';
type Source = { url: string; label: string };
type BeltConfiguration = {
  strapId: string | null;
  buckleId: string | null;
  size: string | null;
  gender: 'male' | 'female' | null;
};
type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  products?: Product[];
  sources?: Source[];
  beltConfiguration?: BeltConfiguration | null;
  welcome?: boolean;
};

const intro: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  welcome: true,
  content: "Welcome to Wyoming Spur. I can help you discover our belts, buckles and accessories, explain the craft, or look up a general question with sources. What are you curious about?",
};

const starterQuestions = [
  'What is a concho?',
  'Help me choose a belt',
  'Show me silver buckles',
];

function isProduct(value: unknown): value is Product {
  if (!value || typeof value !== 'object') return false;
  const product = value as Partial<Product>;
  return typeof product.id === 'string'
    && typeof product.name === 'string'
    && typeof product.category === 'string'
    && typeof product.price === 'number'
    && typeof product.image === 'string';
}

export default function WesternConcierge() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([intro]);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const scrollContainer = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const container = scrollContainer.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [messages, isSending, isOpen]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const sendMessage = async (value: string) => {
    const content = value.trim();
    if (!content || isSending) return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
    };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setDraft('');
    setErrorMessage('');
    setIsSending(true);

    try {
      const { data, error } = await supabase.functions.invoke('western-concierge', {
        body: {
          messages: nextMessages
            .filter((message) => !message.welcome)
            .map(({ role, content: messageContent }) => ({ role, content: messageContent })),
        },
      });
      if (error) throw error;

      const answer = typeof data?.answer === 'string' ? data.answer : '';
      if (!answer) throw new Error('The concierge returned an empty answer.');
      const products = Array.isArray(data.products) ? data.products.filter(isProduct) : [];
      const sources = Array.isArray(data.sources)
        ? data.sources.filter((source: unknown): source is Source => (
          !!source && typeof source === 'object'
          && typeof (source as Source).url === 'string'
          && typeof (source as Source).label === 'string'
        ))
        : [];

      const configuration = data.beltConfiguration && typeof data.beltConfiguration === 'object'
        ? data.beltConfiguration as BeltConfiguration
        : null;

      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: answer,
        products,
        sources,
        beltConfiguration: configuration,
      }]);
    } catch (error) {
      console.error('Wyoming Spur concierge request failed:', error);
      setErrorMessage('I couldn’t complete that reply just now. Your question is still here—please try again.');
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(draft);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(draft);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col items-end gap-3 sm:bottom-7 sm:right-7">
      {isOpen && (
        <section
          aria-label="Wyoming Spur concierge chat"
          className="flex h-[min(680px,calc(100dvh-120px))] w-[min(410px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl animate-fade-in"
        >
          <header className="flex items-center justify-between gap-3 bg-primary px-5 py-4 text-primary-foreground">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary-foreground/30 bg-primary-foreground/10">
                <Sparkles className="h-5 w-5 text-accent" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-serif text-lg font-semibold">Wyoming Spur</h2>
                <p className="text-xs text-primary-foreground/75">WESTERN LEATHER CONCIERGE</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close concierge"
              onClick={() => setIsOpen(false)}
              className="shrink-0 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <X className="h-5 w-5" />
            </Button>
          </header>

          <div className="flex items-center gap-2 border-b border-border bg-muted/50 px-5 py-2.5 text-xs text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-accent" />
            Product facts come from our collection. Web answers include sources.
          </div>

          <div ref={scrollContainer} className="flex-1 space-y-4 overflow-y-auto bg-background/70 p-4 sm:p-5">
            {messages.map((message) => (
              <article key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`min-w-0 max-w-[92%] ${message.role === 'user'
                  ? 'rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground'
                  : 'w-full rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-3 text-card-foreground shadow-sm'
                }`}>
                  <div className={`text-sm leading-6 ${message.role === 'assistant' ? 'prose prose-sm max-w-none prose-p:my-2 prose-headings:mb-2 prose-headings:mt-3 prose-ul:my-2 prose-li:my-0.5 prose-strong:text-foreground' : 'whitespace-pre-wrap'}`}>
                    {message.role === 'assistant' ? (
                      <ReactMarkdown
                        components={{
                          a: ({ href, children }) => (
                            <a href={href} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-2">
                              {children}
                            </a>
                          ),
                        }}
                      >
                        {message.content}
                      </ReactMarkdown>
                    ) : message.content}
                  </div>

                  {message.products && message.products.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {message.products.map((product) => (
                        <Link
                          key={product.id}
                          to={`/product/${product.id}`}
                          onClick={() => setIsOpen(false)}
                          className="group overflow-hidden rounded-xl border border-border bg-background transition-transform hover:-translate-y-0.5"
                        >
                          <img src={product.image} alt={product.name} className="h-24 w-full object-cover" loading="lazy" />
                          <div className="p-2.5">
                            <p className="line-clamp-2 text-xs font-semibold leading-4 group-hover:text-primary">{product.name}</p>
                            <p className="mt-1 text-xs text-muted-foreground">${product.price.toLocaleString()}</p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {message.beltConfiguration && (
                    <Button
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => {
                        navigate('/belt-builder', { state: { conciergeConfiguration: message.beltConfiguration } });
                        setIsOpen(false);
                      }}
                    >
                      Open this design in the Belt Builder
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  )}

                  {message.sources && message.sources.length > 0 && (
                    <div className="mt-3 border-t border-border pt-2">
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Sources</p>
                      <div className="flex flex-wrap gap-1.5">
                        {message.sources.slice(0, 4).map((source) => (
                          <a
                            key={source.url}
                            href={source.url}
                            target="_blank"
                            rel="noreferrer"
                            className="max-w-full truncate rounded-full border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {source.label}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            ))}

            {messages.length === 1 && (
              <div className="flex flex-wrap gap-2 pl-1">
                {starterQuestions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    disabled={isSending}
                    onClick={() => void sendMessage(question)}
                    className="rounded-full border border-border bg-card px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50"
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}

            {isSending && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
                <LoaderCircle className="h-4 w-4 animate-spin text-primary" />
                Checking the collection and trusted sources…
              </div>
            )}

            {errorMessage && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-foreground">
                <p>{errorMessage}</p>
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto px-0 pt-1 text-primary"
                  onClick={() => {
                    const lastUserMessage = [...messages].reverse().find((message) => message.role === 'user');
                    if (lastUserMessage) void sendMessage(lastUserMessage.content);
                  }}
                >
                  Try again <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-border bg-card p-3 sm:p-4">
            <Input
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about a product or anything else…"
              maxLength={1500}
              aria-label="Message Wyoming Spur concierge"
              disabled={isSending}
              className="h-11 rounded-full bg-background px-4 text-sm"
            />
            <Button
              type="submit"
              size="icon"
              aria-label="Send message"
              disabled={!draft.trim() || isSending}
              className="h-11 w-11 shrink-0 rounded-full"
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </section>
      )}

      <Button
        onClick={() => setIsOpen((current) => !current)}
        aria-label={isOpen ? 'Close Wyoming Spur concierge' : 'Ask Wyoming Spur'}
        className="group h-14 gap-2 rounded-full px-4 shadow-xl transition-all hover:-translate-y-0.5"
      >
        {isOpen ? <ArrowDown className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        <span className="hidden sm:inline">{isOpen ? 'Keep browsing' : 'Ask Wyoming Spur'}</span>
      </Button>
    </div>
  );
}