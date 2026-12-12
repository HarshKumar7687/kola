export const CAMERA_FILTERS = [
  {
    id: 'none',
    label: 'Original',
    swatch: 'from-zinc-600 to-zinc-800',
    desc: 'Unfiltered camera',
  },
  {
    id: 'blur',
    label: 'Portrait Blur',
    swatch: 'from-indigo-400 to-indigo-700',
    desc: 'Soft radial bokeh',
  },
  {
    id: 'aurora',
    label: 'Aurora Studio',
    swatch: 'from-cyan-400 via-indigo-500 to-fuchsia-500',
    desc: 'Northern lights aura',
  },
  {
    id: 'cyber-noir',
    label: 'Cyber Noir',
    swatch: 'from-violet-500 via-fuchsia-600 to-indigo-900',
    desc: 'Neon cinema grade',
  },
  {
    id: 'golden-hour',
    label: 'Golden Hour',
    swatch: 'from-amber-400 via-orange-500 to-rose-600',
    desc: 'Warm studio sunset',
  },
  {
    id: 'spatial-grid',
    label: 'Spatial Grid',
    swatch: 'from-sky-400 to-blue-700',
    desc: 'Blueprint HUD bokeh',
  },
  {
    id: 'monochrome',
    label: 'Editorial B&W',
    swatch: 'from-zinc-200 to-zinc-700',
    desc: 'Crisp film noir',
  },
];

export const ROOM_BACKDROPS = [
  {
    id: 'obsidian',
    label: 'Obsidian Grid',
    swatch: 'from-indigo-600 to-zinc-900',
    bgStyle: {
      backgroundColor: '#09090B',
      backgroundImage:
        'radial-gradient(circle at 20% 15%, rgba(99, 102, 241, 0.14), transparent 42%), radial-gradient(circle at 80% 85%, rgba(139, 92, 246, 0.12), transparent 45%), linear-gradient(to right, rgba(255, 255, 255, 0.025) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.025) 1px, transparent 1px)',
      backgroundSize: '100% 100%, 100% 100%, 48px 48px, 48px 48px',
    },
  },
  {
    id: 'aurora',
    label: 'Midnight Aurora',
    swatch: 'from-emerald-400 via-cyan-500 to-indigo-700',
    bgStyle: {
      backgroundColor: '#060B0E',
      backgroundImage:
        'radial-gradient(ellipse at 18% 20%, rgba(16, 185, 129, 0.2), transparent 48%), radial-gradient(ellipse at 82% 18%, rgba(6, 182, 212, 0.18), transparent 45%), radial-gradient(circle at 50% 90%, rgba(99, 102, 241, 0.18), transparent 55%)',
    },
  },
  {
    id: 'solaris',
    label: 'Solaris Dusk',
    swatch: 'from-amber-500 via-rose-500 to-purple-800',
    bgStyle: {
      backgroundColor: '#0B080C',
      backgroundImage:
        'radial-gradient(circle at 15% 20%, rgba(245, 158, 11, 0.18), transparent 46%), radial-gradient(circle at 85% 78%, rgba(244, 63, 94, 0.18), transparent 48%), radial-gradient(circle at 50% 50%, rgba(168, 85, 247, 0.1), transparent 60%)',
    },
  },
  {
    id: 'cyber',
    label: 'Cyber Synth',
    swatch: 'from-fuchsia-500 via-indigo-500 to-cyan-400',
    bgStyle: {
      backgroundColor: '#080712',
      backgroundImage:
        'radial-gradient(circle at 25% 15%, rgba(217, 70, 239, 0.2), transparent 45%), radial-gradient(circle at 75% 85%, rgba(34, 211, 238, 0.16), transparent 45%), linear-gradient(to right, rgba(99, 102, 241, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(217, 70, 239, 0.05) 1px, transparent 1px)',
      backgroundSize: '100% 100%, 100% 100%, 40px 40px, 40px 40px',
    },
  },
  {
    id: 'void',
    label: 'Pure Void',
    swatch: 'from-zinc-700 to-black',
    bgStyle: {
      backgroundColor: '#050507',
      backgroundImage: 'none',
    },
  },
];

export function getCameraFilterLabel(filterId) {
  return CAMERA_FILTERS.find((f) => f.id === filterId)?.label || 'Original';
}
