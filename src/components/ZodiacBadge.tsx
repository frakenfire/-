import type { Zodiac } from '../data/zodiac.ts';
import { Art, type ArtName } from './Art.tsx';

// 띠 배지 — 입체 동물 그림. 예전엔 글자 한 자('토', '양')를 담은 원이었는데
// 앱이 허접해 보이는 첫째 까닭이었다(사장님 2026-10-22).
type Props = { zodiac: Zodiac; size?: number; tone?: 'plain' | 'brand' };

export function ZodiacBadge({ zodiac, size = 36, tone = 'plain' }: Props) {
  return (
    <span className={tone === 'brand' ? 'zbadge zbadge--brand' : 'zbadge'} style={{ width: size, height: size }} aria-hidden>
      <Art name={zodiac.id as ArtName} size={Math.round(size * 0.8)} />
    </span>
  );
}
