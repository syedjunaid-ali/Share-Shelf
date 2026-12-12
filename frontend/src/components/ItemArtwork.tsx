import { BookOpen, ChefHat, Compass, Dices, Hammer, Lamp, Leaf, Package, Sparkles, Wrench } from 'lucide-react';
import { resolveImageUrl } from '../lib/api';
import type { ItemType } from '../types';

const PALETTES: Record<string, { bg: string; accent: string; ink: string }> = {
  'Sci-Fi & Fantasy': { bg: '#1F3A52', accent: '#E8B86D', ink: '#F5EFE6' },
  'Design & Tech': { bg: '#273B35', accent: '#8CC0AA', ink: '#F7F5F0' },
  'Cooking & Food': { bg: '#7A3E2E', accent: '#F3C892', ink: '#FFF8F0' },
  'Nature & Gardening': { bg: '#2C5138', accent: '#B9D6A3', ink: '#F4F8F2' },
  Fiction: { bg: '#4E3959', accent: '#E4B7C5', ink: '#FAF6FB' },
  'Tools & DIY': { bg: '#EFE6D8', accent: '#B85D3B', ink: '#2B241D' },
  'Kitchen & Baking': { bg: '#F4E8DE', accent: '#C2623C', ink: '#322219' },
  'Camping & Outdoors': { bg: '#E3ECE5', accent: '#1F4E3D', ink: '#1E2D24' },
  'Board Games': { bg: '#E7ECF4', accent: '#34597E', ink: '#1D2938' },
  'Home & Cleaning': { bg: '#E5EFEF', accent: '#2E6F6D', ink: '#182C2B' },
};

function getIcon(category: string, itemType: ItemType) {
  const lower = category.toLowerCase();
  if (itemType === 'book') {
    if (lower.includes('nature') || lower.includes('garden')) return Leaf;
    if (lower.includes('cook')) return ChefHat;
    if (lower.includes('sci-fi')) return Sparkles;
    return BookOpen;
  }
  if (lower.includes('tool')) return Wrench;
  if (lower.includes('kitchen')) return ChefHat;
  if (lower.includes('camp')) return Compass;
  if (lower.includes('game')) return Dices;
  if (lower.includes('clean') || lower.includes('home')) return Lamp;
  if (lower.includes('garden')) return Leaf;
  return Hammer;
}

export function ItemArtwork({
  title,
  itemType,
  category,
  authorOrBrand,
  imageUrl,
  className = 'h-48',
}: {
  title: string;
  itemType: ItemType;
  category: string;
  authorOrBrand?: string;
  imageUrl?: string;
  className?: string;
}) {
  const resolved = resolveImageUrl(imageUrl);
  if (resolved) {
    return (
      <div className={`w-full overflow-hidden bg-[#efe8dc] ${className}`}>
        <img src={resolved} alt={title} className="h-full w-full object-cover" />
      </div>
    );
  }

  const palette =
    PALETTES[category] ||
    (itemType === 'book'
      ? { bg: '#264653', accent: '#E9C46A', ink: '#F8F6F2' }
      : { bg: '#EFE8DC', accent: '#1F4E3D', ink: '#1E2420' });
  const Icon = getIcon(category, itemType);

  if (itemType === 'book') {
    return (
      <div
        className={`relative flex w-full items-center justify-center overflow-hidden p-4 ${className}`}
        style={{ background: `linear-gradient(135deg, ${palette.bg} 0%, #151c18 100%)` }}
      >
        <div
          className="relative flex h-full max-h-36 w-32 flex-col justify-between rounded-r-lg rounded-l-sm p-3 shadow-xl"
          style={{
            background: palette.bg,
            border: '1px solid rgba(255,255,255,0.22)',
            borderLeft: `7px solid ${palette.accent}`,
            color: palette.ink,
          }}
        >
          <div className="flex items-center justify-between opacity-85">
            <Icon size={14} color={palette.accent} />
            <span className="text-[10px] uppercase tracking-widest">Book</span>
          </div>
          <div>
            <div className="font-display line-clamp-3 text-sm font-bold leading-tight">{title}</div>
            {authorOrBrand && <div className="mt-1 truncate text-[11px] opacity-75">{authorOrBrand}</div>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex w-full flex-col items-center justify-center p-5 ${className}`}
      style={{ background: `linear-gradient(145deg, ${palette.bg} 0%, #f7f3eb 100%)`, color: palette.ink }}
    >
      <div
        className="grid h-16 w-16 place-items-center rounded-2xl border border-black/10 bg-white shadow-md"
        style={{ color: palette.accent }}
      >
        <Icon size={30} strokeWidth={1.9} />
      </div>
      {authorOrBrand ? (
        <span className="mt-2.5 max-w-[90%] truncate rounded-full border border-black/10 bg-white/80 px-3 py-0.5 text-xs font-semibold">
          {authorOrBrand}
        </span>
      ) : (
        <span className="mt-2 inline-flex items-center gap-1 text-xs opacity-65">
          <Package size={13} /> Household Item
        </span>
      )}
    </div>
  );
}
