import type { ConcernKey } from '../data/concerns.ts';

// 입체 그림. Microsoft Fluent Emoji 3D(MIT) 를 128px webp 로 줄여 앱에 넣었다(scripts/fetch-3d.mjs).
// 선 아이콘과 글자 배지만 있으니 앱이 허접해 보인다는 말을 듣고(사장님 2026-10-22),
// 점신처럼 둥근 입체 그림을 쓴다. 글자 이모지가 아니라 그림 파일이라 기기마다 모양이 같다.
const FILES = import.meta.glob('../assets/3d/*.webp', { eager: true, import: 'default' }) as Record<string, string>;

export type ArtName =
  | 'rat' | 'ox' | 'tiger' | 'rabbit' | 'dragon' | 'snake' | 'horse' | 'sheep' | 'monkey' | 'rooster' | 'dog' | 'pig'
  | 'clover' | 'crystal' | 'hearts' | 'trophy' | 'calendar' | 'id' | 'briefcase' | 'money' | 'heart' | 'people'
  | 'herb' | 'cloud' | 'envelope' | 'food' | 'music' | 'clock' | 'compass' | 'sparkles' | 'star' | 'sun' | 'moon'
  | 'bell' | 'gift' | 'palette';

export const CONCERN_ART: Record<ConcernKey, ArtName> = {
  work: 'briefcase', money: 'money', love: 'heart', people: 'people', health: 'herb', mind: 'cloud',
};

export function Art({ name, size = 40, className }: { name: ArtName; size?: number; className?: string }) {
  return (
    <img
      className={className ? `art ${className}` : 'art'}
      src={FILES[`../assets/3d/${name}.webp`]}
      width={size}
      height={size}
      alt=""
      aria-hidden
      draggable={false}
    />
  );
}
