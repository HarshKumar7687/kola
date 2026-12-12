import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Code2,
  Copy,
  File as FileIcon,
  FileText,
  Lock,
  MessageSquare,
  Paperclip,
  PenTool,
  Send,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { formatBytes } from '../utils/formatters';

function RichMessageContent({ content }) {
  const [copiedCode, setCopiedCode] = useState(null);

  if (!content) return null;

  // Split by fenced code blocks ```lang ... ```
  const blocks = content.split(/(```[\s\S]*?```)/g);

  const renderInlineText = (text) => {
    const parts = text.split(/(https?:\/\/[^\s]+|`[^`]+`)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('http://') || part.startsWith('https://')) {
        return (
          <a
            key={idx}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-300 underline decoration-indigo-400/50 underline-offset-2 hover:text-indigo-200 break-all"
          >
            {part}
          </a>
        );
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return (
          <code
            key={idx}
            className="rounded bg-black/45 px-1.5 py-0.5 font-mono text-[11px] text-indigo-200 border border-white/10"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-2 text-xs leading-relaxed text-zinc-200">
      {blocks.map((block, index) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : 'code';
          const codeBody = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;

          return (
            <div
              key={index}
              className="overflow-hidden rounded-xl border border-white/10 bg-[#09090D]"
            >
              <div className="flex items-center justify-between border-b border-white/8 bg-white/[0.03] px-3 py-1 text-[10px] text-zinc-400">
                <span className="inline-flex items-center gap-1 font-mono uppercase">
                  <Code2 className="h-3 w-3 text-indigo-400" />
                  {lang || 'snippet'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(codeBody).catch(() => {});
                    setCopiedCode(index);
                    setTimeout(() => setCopiedCode(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 text-zinc-400 hover:text-white cursor-pointer"
                >
                  {copiedCode === index ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-[11px] text-indigo-100">
                <code>{codeBody}</code>
              </pre>
            </div>
          );
        }

        return (
          <p key={index} className="whitespace-pre-wrap break-words">
            {renderInlineText(block)}
          </p>
        );
      })}
    </div>
  );
}

export default function ChatDrawer({
  selfSocketId,
  messages,
  participants,
  onSendMessage,
  unreadPublicCount,
  unreadPrivateCount,
  onClearUnread,
  onSwitchToScratchpad,
  onSwitchToWhiteboard,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('public'); // 'public' | 'private'
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef(null);
  const scrollEndRef = useRef(null);

  const remoteParticipants = participants.filter((p) => !p.isLocal);

  useEffect(() => {
    if (!selectedRecipientId && remoteParticipants[0]) {
      setSelectedRecipientId(remoteParticipants[0].id);
    }
  }, [remoteParticipants, selectedRecipientId]);

  useEffect(() => {
    onClearUnread(activeTab);
  }, [activeTab, messages.length, onClearUnread]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeTab]);

  const filteredMessages = messages.filter((m) =>
    activeTab === 'public' ? !m.isPrivate : m.isPrivate
  );

  const processFiles = (fileList) => {
    const incoming = Array.from(fileList || []).map((file) => ({
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      size: file.size,
      type: file.type,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
    }));
    if (incoming.length > 0) {
      setAttachments((prev) => [...prev, ...incoming]);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files?.length) {
      processFiles(e.dataTransfer.files);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!draft.trim() && attachments.length === 0) return;

    const recipient = activeTab === 'private' ? selectedRecipientId : undefined;
    onSendMessage(draft, recipient, attachments);
    setDraft('');
    setAttachments([]);
  };

  const insertCodeTemplate = () => {
    setDraft((prev) => `${prev}${prev ? '\n' : ''}\`\`\`js\n// paste snippet here\n\`\`\``);
  };

  return (
    <motion.aside
      initial={{ opacity: 0, x: 32 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 32 }}
      transition={{ duration: 0.22 }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={handleDrop}
      className="spatial-glass-strong relative flex h-full w-full sm:w-96 shrink-0 flex-col rounded-3xl overflow-hidden shadow-2xl"
    >
      {/* Drag & Drop File Overlay */}
      {isDraggingFile && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-indigo-950/85 backdrop-blur-md border-2 border-dashed border-indigo-400 rounded-3xl">
          <UploadCloud className="h-10 w-10 text-indigo-300 mb-2 animate-bounce" />
          <p className="text-sm font-semibold text-white">Drop files or images to share</p>
          <p className="text-xs text-indigo-200 mt-1">Instant preview in chat</p>
        </div>
      )}

      {/* Drawer Top Header + Scratchpad & Whiteboard Tab Switcher */}
      <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
        <div className="flex items-center gap-1 rounded-xl bg-white/5 p-1">
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-500 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
          </button>
          <button
            type="button"
            onClick={onSwitchToScratchpad}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            Notes
          </button>
          <button
            type="button"
            onClick={onSwitchToWhiteboard}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <PenTool className="h-3.5 w-3.5" />
            Board
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Close drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Dual-Mode Tabs: Everyone (Public) vs Direct Messages (Private) */}
      <div className="grid grid-cols-2 gap-2 border-b border-white/8 px-4 py-2.5 bg-zinc-900/40">
        <button
          type="button"
          onClick={() => setActiveTab('public')}
          className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition cursor-pointer ${
            activeTab === 'public'
              ? 'bg-white/10 text-white ring-1 ring-white/15'
              : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Everyone
          {unreadPublicCount > 0 && (
            <span className="h-2 w-2 rounded-full bg-indigo-400 shadow-[0_0_8px_#6366F1]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('private')}
          className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition cursor-pointer ${
            activeTab === 'private'
              ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-500/40'
              : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
          }`}
        >
          <Lock className="h-3.5 w-3.5" />
          Direct Messages
          {unreadPrivateCount > 0 && (
            <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
              {unreadPrivateCount}
            </span>
          )}
        </button>
      </div>

      {/* Recipient Dropdown for Private DMs */}
      {activeTab === 'private' && (
        <div className="border-b border-white/8 bg-indigo-950/20 px-4 py-2.5">
          <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-indigo-300">
            <Lock className="h-3 w-3" />
            Private 1-on-1 Recipient
          </label>
          {remoteParticipants.length > 0 ? (
            <select
              value={selectedRecipientId}
              onChange={(e) => setSelectedRecipientId(e.target.value)}
              className="w-full rounded-xl border border-indigo-500/30 bg-[#121218] px-3 py-2 text-xs text-zinc-100 focus:border-indigo-400 focus:outline-none"
            >
              {remoteParticipants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.role})
                </option>
              ))}
            </select>
          ) : (
            <p className="rounded-xl border border-white/8 bg-[#121218] px-3 py-2 text-[11px] text-zinc-400">
              No other participants in the room yet.
            </p>
          )}
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {filteredMessages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-zinc-500">
            <MessageSquare className="mb-2 h-8 w-8 text-zinc-600" />
            <p className="text-xs font-medium text-zinc-400">
              {activeTab === 'private'
                ? 'No private messages yet'
                : 'No messages in the room yet'}
            </p>
            <p className="mt-1 text-[11px]">
              Supports markdown code snippets, links, and drag-and-drop files.
            </p>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const isSelf = msg.senderId === selfSocketId;
            return (
              <div
                key={msg.id}
                className={`rounded-2xl border p-3 ${
                  msg.isPrivate
                    ? 'border-indigo-500/30 bg-indigo-500/10'
                    : isSelf
                    ? 'border-white/12 bg-white/[0.06]'
                    : 'border-white/8 bg-zinc-900/70'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="truncate text-xs font-semibold text-white">
                      {isSelf ? 'You' : msg.senderName}
                    </span>
                    {msg.isPrivate && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/25 px-2 py-0.5 text-[10px] font-medium text-indigo-200 border border-indigo-400/30">
                        <Lock className="h-2.5 w-2.5" />
                        Private {msg.recipientName ? `→ ${msg.recipientName}` : ''}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-[10px] text-zinc-500">
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <RichMessageContent content={msg.content} />

                {/* Message Attachments */}
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {msg.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="overflow-hidden rounded-xl border border-white/10 bg-black/30 p-2"
                      >
                        {att.previewUrl ? (
                          <img
                            src={att.previewUrl}
                            alt={att.name}
                            className="mb-1.5 max-h-36 w-full rounded-lg object-cover"
                          />
                        ) : null}
                        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-300">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <FileIcon className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                            <span className="truncate">{att.name}</span>
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                            {formatBytes(att.size)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Pending File Attachments Preview */}
      {attachments.length > 0 && (
        <div className="flex gap-2 overflow-x-auto border-t border-white/8 bg-zinc-900/70 px-3 py-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="relative flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px] text-zinc-200 shrink-0"
            >
              {att.previewUrl ? (
                <img
                  src={att.previewUrl}
                  alt={att.name}
                  className="h-7 w-7 rounded object-cover"
                />
              ) : (
                <FileIcon className="h-4 w-4 text-indigo-400" />
              )}
              <span className="max-w-[110px] truncate">{att.name}</span>
              <button
                type="button"
                onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                className="rounded-full p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Composer */}
      <form onSubmit={handleSubmit} className="border-t border-white/8 p-3 space-y-2">
        <textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
          placeholder={
            activeTab === 'private'
              ? 'Send a private message (Shift+Enter for newline)...'
              : 'Message everyone, paste links, or drop files...'
          }
          className="w-full resize-none rounded-xl border border-white/10 bg-zinc-900/90 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
        />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                processFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
              title="Attach file or image"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={insertCodeTemplate}
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
              title="Insert code snippet"
            >
              <Code2 className="h-4 w-4" />
            </button>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-400 cursor-pointer"
          >
            <span>{activeTab === 'private' ? 'Send Private' : 'Send'}</span>
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </motion.aside>
  );
}
