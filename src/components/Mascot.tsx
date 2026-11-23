// 마스코트: 쪽지를 물고 오는 까치(11-23 교체). 한 캐릭터, 여러 표정.
//   grin    대길, 길, 기분 좋은 날      -> happy
//   happy   기본                        -> base
//   calm    잔잔한 날                   -> calm
//   tired   좀 지쳤어요                 -> sleep
//   anxious 불안해요                    -> careful
//   lonely  외로워요                    -> careful
// 연애 고민에서 점수가 높으면 love 를 쓴다(kkachiFor).
import base from '../assets/kkachi/base.webp';
import happy from '../assets/kkachi/happy.webp';
import calm from '../assets/kkachi/calm.webp';
import careful from '../assets/kkachi/careful.webp';
import love from '../assets/kkachi/love.webp';
import sleep from '../assets/kkachi/sleep.webp';

export type MascotMood = 'grin' | 'happy' | 'calm' | 'tired' | 'anxious' | 'lonely';

export function moodFromScore(score: number): MascotMood {
  if (score >= 88) return 'grin';
  if (score >= 73) return 'happy';
  return 'calm';
}

/** 표정 여섯 장. 화면마다 골라 쓴다(같은 얼굴만 나오면 심심하다, 사장님 11-23) */
export const KKACHI = { base, happy, calm, careful, love, sleep } as const;

const ART: Record<MascotMood, string> = { grin: happy, happy: base, calm, tired: sleep, anxious: careful, lonely: careful };

/** 결과 화면 까치. 오늘 구간이 나쁘면 조심 표정, 연애 고민에서 좋으면 하트 표정 */
export function kkachiFor(score: number, band: 'good' | 'ok' | 'hard', concern: string | null): string {
  if (band === 'hard') return careful;
  if (concern === 'love' && score >= 73) return love;
  return ART[moodFromScore(score)];
}

type Props = {
  size?: number;
  mood?: MascotMood;
  /** 지정 시 점수로 표정 자동 결정 (mood보다 우선) */
  score?: number;
  /** 그림을 직접 고를 때(kkachiFor) */
  src?: string;
  className?: string;
};

export function Mascot({ size = 120, mood = 'happy', score, src, className }: Props) {
  const m: MascotMood = typeof score === 'number' ? moodFromScore(score) : mood;
  return <img src={src ?? ART[m]} width={size} height={size} alt="" aria-hidden className={className ? `kk-bird ${className}` : 'kk-bird'} />;
}
