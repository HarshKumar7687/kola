export function generateRoomCode() {
  const seg = (len) =>
    Array.from({ length: len }, () =>
      'abcdefghjkmnpqrstuvwxyz23456789'.charAt(Math.floor(Math.random() * 31))
    ).join('');
  return `cnx-${seg(4)}-${seg(3)}`;
}

export function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'YU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatTimeClock(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function exportMeetingMarkdown(roomCode, notes, actionItems, participants) {
  const dateStr = new Date().toLocaleString();
  const checklist =
    actionItems.length > 0
      ? actionItems
          .map(
            (item) =>
              `- [${item.completed ? 'x' : ' '}] ${item.text}${item.assignee ? ` (@${item.assignee})` : ''}`
          )
          .join('\n')
      : '- [ ] No action items recorded';

  const md = `# KOLA Meeting Summary — \`${roomCode}\`

- **Date:** ${dateStr}
- **Participants:** ${participants.join(', ')}

## Collaborative Scratchpad Notes

${notes.trim() || '_No notes recorded._'}

## Action Items

${checklist}
`;

  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `KOLA-notes-${roomCode}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
