import type { ConcernKey } from '../data/concerns.ts';

// 민화 그림. 우리 앱 전용으로 그렸다(GPT Image 2.5, 호랑이 한 장을 화풍 기준으로, scripts/pack-art.mjs).
// 3D 이모지 그림은 AI 로 찍어낸 앱 티가 난다는 말을 듣고 걷었다(사장님 2026-10-22).
const FILES = import.meta.glob('../assets/art/*.webp', { eager: true, import: 'default' }) as Record<string, string>;

export type ArtName =
  | 'rat' | 'ox' | 'tiger' | 'rabbit' | 'dragon' | 'snake' | 'horse' | 'sheep' | 'monkey' | 'rooster' | 'dog' | 'pig'
  | 'crystal' | 'hearts' | 'trophy' | 'calendar' | 'id' | 'briefcase' | 'money' | 'heart' | 'people'
  | 'herb' | 'cloud' | 'envelope' | 'food' | 'music' | 'clock' | 'compass' | 'sparkles' | 'star' | 'gift' | 'palette';

export const CONCERN_ART: Record<ConcernKey, ArtName> = {
  work: 'briefcase', money: 'money', love: 'heart', people: 'people', health: 'herb', mind: 'cloud',
};

export function Art({ name, size = 40, className }: { name: ArtName; size?: number; className?: string }) {
  return (
    <img
      className={className ? `art ${className}` : 'art'}
      src={FILES[`../assets/art/${name}.webp`]}
      width={size}
      height={size}
      alt=""
      aria-hidden
      draggable={false}
    />
  );
}
