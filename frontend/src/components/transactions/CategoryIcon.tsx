import { categoryIcon } from '@/lib/icons';
import { cn } from '@/lib/cn';

export function CategoryIcon({ icon, color, size = 'md' }: { icon: string; color: string; size?: 'sm' | 'md' }) {
  const Icon = categoryIcon(icon);
  return (
    <span
      className={cn('grid shrink-0 place-items-center rounded-xl', size === 'md' ? 'h-10 w-10' : 'h-8 w-8')}
      style={{ backgroundColor: `${color}1f`, color, boxShadow: `inset 0 0 0 1px ${color}33` }}
    >
      <Icon className={size === 'md' ? 'h-[18px] w-[18px]' : 'h-4 w-4'} />
    </span>
  );
}
