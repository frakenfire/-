// 민화 그림(투명 PNG)을 앱용 webp 로 줄여 src/assets/art 에 넣는다.
//   node scripts/pack-art.mjs <png 폴더>
// 그림은 우리 앱 전용으로 그렸다(GPT Image 2.5, 호랑이 한 장을 화풍 기준으로). 투명 여백을 잘라
// 정사각 192px 로 맞춘다. 화면에서 가장 크게 쓰는 자리가 88px 이라 2배 화면까지 선명하다.
import { readdirSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const src = process.argv[2];
const OUT = 'src/assets/art';
mkdirSync(OUT, { recursive: true });
const pngs = readdirSync(src).filter((f) => /^[a-z]+\.png$/.test(f));
const py = `
import sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
box = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
if box: im = im.crop(box)
w, h = im.size
s = max(w, h)
sq = Image.new('RGBA', (s, s), (0, 0, 0, 0))
sq.paste(im, ((s - w) // 2, (s - h) // 2))
sq = sq.resize((192, 192), Image.LANCZOS)
sq.save(out, 'WEBP', quality=88, method=6)
`;
for (const f of pngs) {
  execFileSync('python', ['-c', py, `${src}/${f}`, `${OUT}/${f.replace('.png', '.webp')}`]);
  console.log('ok', f);
}
