import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Send,
  Bot,
  AlertCircle,
  MessageSquare,
  User,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { CompanionMessage } from '@/types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const WELCOME_MESSAGE: CompanionMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hallo. Ich unterstütze dich bei medizinischer Fachsprache, Formulierungen für die Fachsprachenprüfung und Rückfragen zu Aufgaben. Womit soll ich dir helfen?',
  createdAt: new Date().toISOString(),
};

const QUICK_ACTIONS = [
  'Was bedeutet Anamnese?',
  'Tipps für das Arzt-Patienten-Gespräch',
  'Unterschied: Befund vs. Diagnose',
  'Wie bereite ich mich auf die FSP vor?',
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatTimestamp(isoString: string): string {
  try {
    const date = new Date(isoString);
    return date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Sub-Components
// ---------------------------------------------------------------------------

function MessageBubble({ message }: { message: CompanionMessage }) {
  const isUser = message.role === 'user';

  return (
    <div
      className={cn(
        'flex gap-3',
        isUser ? 'flex-row-reverse' : 'flex-row',
      )}
    >
      {/* Avatar */}
      <div
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
          isUser ? 'bg-brand-100' : 'bg-amber-100',
        )}
      >
        {isUser ? (
          <User className="h-4 w-4 text-brand-600" />
        ) : (
          <Bot className="h-4 w-4 text-amber-600" />
        )}
      </div>

      {/* Bubble */}
      <div
        className={cn(
          'max-w-[80%] rounded-2xl px-4 py-2.5',
          isUser
            ? 'rounded-tr-md bg-brand-500 text-white'
            : 'rounded-tl-md bg-neutral-100 text-neutral-800',
        )}
      >
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
        <p
          className={cn(
            'mt-1.5 text-xs',
            isUser ? 'text-brand-200' : 'text-neutral-400',
          )}
        >
          {formatTimestamp(message.createdAt)}
        </p>
      </div>
    </div>
  );
}

function SystemErrorMessage({ text }: { text: string }) {
  return (
    <div className="flex justify-center">
      <div className="flex items-center gap-2 rounded-lg bg-error-50 px-4 py-2 text-sm text-error-600">
        <AlertCircle className="h-4 w-4 shrink-0" />
        {text}
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100">
        <Bot className="h-4 w-4 text-amber-600" />
      </div>
      <div className="rounded-2xl rounded-tl-md bg-neutral-100 px-4 py-3">
        <div className="flex items-center gap-1">
          <span className="h-2 w-2 animate-bounce rounded-full bg-neutral-400 [animation-delay:0ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-neutral-400 [animation-delay:150ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-neutral-400 [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  );
}

function QuickActionChips({
  onSelect,
  disabled,
}: {
  onSelect: (text: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {QUICK_ACTIONS.map((action) => (
        <button
          key={action}
          disabled={disabled}
          onClick={() => onSelect(action)}
          className={cn(
            'rounded-full border border-brand-200 bg-brand-50/50 px-3 py-1.5 text-sm font-medium text-brand-600 transition-colors',
            'hover:bg-brand-100 hover:border-brand-300',
            'disabled:cursor-not-allowed disabled:opacity-50',
          )}
        >
          {action}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function Companion() {
  const queryClient = useQueryClient();
  const [inputValue, setInputValue] = useState('');
  const [localMessages, setLocalMessages] = useState<CompanionMessage[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // ---- Fetch history ----
  const {
    data: historyMessages,
    isLoading,
    error: historyError,
  } = useQuery({
    queryKey: ['companion', 'history'],
    queryFn: () => api.get<CompanionMessage[]>('/companion/history'),
  });

  // Build the full messages array
  const serverMessages = historyMessages ?? [];
  const hasHistory = serverMessages.length > 0;
  const allMessages: CompanionMessage[] = hasHistory
    ? [...serverMessages, ...localMessages]
    : [WELCOME_MESSAGE, ...localMessages];

  const showQuickActions = localMessages.length === 0 && !hasHistory;

  // ---- Send mutation ----
  const sendMutation = useMutation({
    mutationFn: (message: string) =>
      api.post<{ message: CompanionMessage }>('/companion/chat', { message }),
    onMutate: (messageText) => {
      const userMessage: CompanionMessage = {
        id: `local-${Date.now()}`,
        role: 'user',
        content: messageText,
        createdAt: new Date().toISOString(),
      };
      setLocalMessages([userMessage]);
      return { userMessage };
    },
    onSuccess: (data, _messageText, context) => {
      queryClient.setQueryData<CompanionMessage[]>(['companion', 'history'], (current = []) => [
        ...current,
        ...(context?.userMessage ? [context.userMessage] : []),
        data.message,
      ]);
      setLocalMessages([]);
      setErrorMessage(null);
      queryClient.invalidateQueries({ queryKey: ['companion', 'history'] });
    },
    onError: () => {
      setLocalMessages([]);
      setErrorMessage('Die Nachricht konnte nicht gesendet werden. Bitte versuchen Sie es erneut.');
    },
  });

  // ---- Auto-scroll to bottom ----
  const scrollToBottom = useCallback(() => {
    const el = scrollContainerRef.current;
    if (el) {
      // Use requestAnimationFrame to wait for DOM update
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
      });
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [allMessages.length, sendMutation.isPending, scrollToBottom]);

  // ---- Handlers ----
  const handleSend = useCallback(
    (text?: string) => {
      const messageText = (text ?? inputValue).trim();
      if (!messageText || sendMutation.isPending) return;

      setInputValue('');
      setErrorMessage(null);

      sendMutation.mutate(messageText);
    },
    [inputValue, sendMutation],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ---- Loading State ----
  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Chat wird geladen..." />
      </div>
    );
  }

  // ---- Error State ----
  if (historyError) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-6 w-6" />}
        title="Chat konnte nicht geladen werden"
        description="Der Chatverlauf konnte nicht geladen werden. Bitte versuchen Sie es erneut."
        action={
          <Button
            variant="outline"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['companion', 'history'] })}
          >
            Erneut versuchen
          </Button>
        }
      />
    );
  }

  // ---- Render ----
  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col">
      {/* Header */}
      <div className="shrink-0 border-b border-neutral-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100">
              <Bot className="h-5 w-5 text-amber-600" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-neutral-800">Lern-Companion</h1>
            <p className="text-xs text-neutral-500">
              Dein KI-Lernbegleiter für die Fachsprachenprüfung
            </p>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto py-4"
      >
        <div className="space-y-4">
          {allMessages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}

          {/* Error Message */}
          {errorMessage && <SystemErrorMessage text={errorMessage} />}

          {/* Typing Indicator */}
          {sendMutation.isPending && <TypingIndicator />}
        </div>
      </div>

      {/* Quick Actions */}
      {showQuickActions && (
        <div className="shrink-0 border-t border-neutral-100 px-1 pb-3 pt-3">
          <p className="mb-2 text-xs font-medium text-neutral-500">Schnellstart:</p>
          <QuickActionChips
            onSelect={(text) => handleSend(text)}
            disabled={sendMutation.isPending}
          />
        </div>
      )}

      {/* Input Area */}
      <div className="shrink-0 border-t border-neutral-200 pt-4">
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Textarea
              ref={textareaRef}
              placeholder="Schreiben Sie Ihre Frage..."
              autoResize
              rows={1}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              className="max-h-32"
            />
          </div>
          <Button
            size="md"
            disabled={!inputValue.trim() || sendMutation.isPending}
            loading={sendMutation.isPending}
            onClick={() => handleSend()}
            className="shrink-0"
            iconLeft={<Send className="h-4 w-4" />}
          >
            <span className="sr-only sm:not-sr-only">Senden</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
