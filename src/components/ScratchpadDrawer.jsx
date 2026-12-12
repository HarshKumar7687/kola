import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckSquare,
  Download,
  Eye,
  FileText,
  MessageSquare,
  PenLine,
  PenTool,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { exportMeetingMarkdown } from '../utils/formatters';

function MarkdownPreview({ text }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-2 text-xs leading-relaxed text-zinc-300">
      {lines.map((line, idx) => {
        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="text-sm font-semibold text-white pt-1">
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={idx} className="text-base font-semibold text-white pt-1">
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
              <span>{line.slice(2)}</span>
            </div>
          );
        }
        if (!line.trim()) return <div key={idx} className="h-1" />;
        return <p key={idx}>{line}</p>;
      })}
    </div>
  );
}

export default function ScratchpadDrawer({
  roomId,
  notes,
  onChangeNotes,
  actionItems,
  onAddActionItem,
  onToggleActionItem,
  onDeleteActionItem,
  participants,
  onSwitchToChat,
  onSwitchToWhiteboard,
  onClose,
}) {
  const [mode, setMode] = useState('edit'); // 'edit' | 'preview'
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [exportedToast, setExportedToast] = useState(false);

  const handleAddAction = (e) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    onAddActionItem(newTaskText, newTaskAssignee);
    setNewTaskText('');
    setNewTaskAssignee('');
  };

  const handleExport = () => {
    exportMeetingMarkdown(
      roomId,
      notes,
      actionItems,
      participants.map((p) => p.name)
    );
    setExportedToast(true);
    setTimeout(() => setExportedToast(false), 2200);
  };

  const completedCount = actionItems.filter((a) => a.completed).length;

  return (
    <motion.aside
      initial={{ opacity: 0, x: 32 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 32 }}
      transition={{ duration: 0.22 }}
      className="spatial-glass-strong flex h-full w-full sm:w-96 shrink-0 flex-col rounded-3xl overflow-hidden shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
        <div className="flex items-center gap-1 rounded-xl bg-white/5 p-1">
          <button
            type="button"
            onClick={onSwitchToChat}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-500 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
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

      {/* Subheader: Live Sync Badge + Edit/Preview Toggle + Export */}
      <div className="flex items-center justify-between border-b border-white/8 bg-zinc-900/40 px-4 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-white/5 p-0.5">
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
              mode === 'edit' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <PenLine className="h-3 w-3" />
            Write
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
              mode === 'preview' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Eye className="h-3 w-3" />
            Preview
          </button>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-medium text-indigo-200 transition hover:bg-indigo-500/25 cursor-pointer"
        >
          <Download className="h-3 w-3" />
          {exportedToast ? 'Exported .md!' : 'Export .md'}
        </button>
      </div>

      {/* Collaborative Markdown Notes Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 border-b border-white/8">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Shared Markdown Notes
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live synced
            </span>
          </div>

          {mode === 'edit' ? (
            <textarea
              value={notes}
              onChange={(e) => onChangeNotes(e.target.value)}
              placeholder="Write shared Markdown notes here..."
              className="h-48 w-full resize-none rounded-2xl border border-white/10 bg-[#0D0D12] p-3 font-mono text-xs leading-relaxed text-zinc-200 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
            />
          ) : (
            <div className="min-h-[12rem] rounded-2xl border border-white/8 bg-[#0D0D12] p-3.5">
              <MarkdownPreview text={notes} />
            </div>
          )}
        </div>

        {/* Action Items Section */}
        <div className="flex-1 flex flex-col overflow-hidden p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Action Items
            </span>
            <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-mono text-zinc-300">
              {completedCount}/{actionItems.length} done
            </span>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {actionItems.map((item) => (
              <div
                key={item.id}
                className={`group flex items-start gap-2.5 rounded-xl border p-2.5 transition ${
                  item.completed
                    ? 'border-white/5 bg-white/[0.02] opacity-70'
                    : 'border-white/10 bg-zinc-900/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleActionItem(item.id)}
                  className="mt-0.5 text-indigo-400 hover:text-indigo-300 cursor-pointer"
                >
                  {item.completed ? (
                    <CheckSquare className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Square className="h-4 w-4" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs leading-snug ${
                      item.completed ? 'line-through text-zinc-500' : 'text-zinc-200'
                    }`}
                  >
                    {item.text}
                  </p>
                  {item.assignee && (
                    <span className="mt-1 inline-block rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-medium text-indigo-300">
                      @{item.assignee}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteActionItem(item.id)}
                  className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                  title="Delete action item"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Add New Action Item */}
          <form onSubmit={handleAddAction} className="mt-3 space-y-2 border-t border-white/8 pt-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder="Add action item..."
                className="flex-1 rounded-xl border border-white/10 bg-zinc-900/90 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                value={newTaskAssignee}
                onChange={(e) => setNewTaskAssignee(e.target.value)}
                placeholder="@owner"
                className="w-20 rounded-xl border border-white/10 bg-zinc-900/90 px-2.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white transition hover:bg-indigo-400 cursor-pointer"
                title="Add action item"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </motion.aside>
  );
}
