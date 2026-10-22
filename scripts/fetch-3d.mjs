// Microsoft Fluent Emoji 3D(MIT) 그림을 받아 128px webp 로 줄여 src/assets/3d 에 둔다.
//   node scripts/fetch-3d.mjs
// 출처: https://github.com/microsoft/fluentui-emoji (MIT License)
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const OUT = 'src/assets/3d';
const TMP = 'node_modules/.cache/fluent3d';
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });

// 앱 안 이름 : Fluent 폴더 이름
const MAP = {
  rat: 'Mouse face', ox: 'Cow face', tiger: 'Tiger face', rabbit: 'Rabbit face',
  dragon: 'Dragon face', snake: 'Snake', horse: 'Horse face', sheep: 'Ewe',
  monkey: 'Monkey face', rooster: 'Rooster', dog: 'Dog face', pig: 'Pig face',
  clover: 'Four leaf clover', crystal: 'Crystal ball', hearts: 'Two hearts', trophy: 'Trophy',
  calendar: 'Spiral calendar', id: 'Identification card', briefcase: 'Briefcase', money: 'Money bag',
  heart: 'Red heart', people: 'Handshake', herb: 'Herb', cloud: 'Cloud',
  envelope: 'Love letter', food: 'Pot of food', music: 'Musical notes', clock: 'Alarm clock',
  compass: 'Compass', sparkles: 'Sparkles', star: 'Glowing star', sun: 'Sun with face', moon: 'Crescent moon',
  bell: 'Bell', gift: 'Wrapped gift', palette: 'Artist palette',
};

const file = (n) => n.toLowerCase().replace(/ /g, '_');
for (const [key, name] of Object.entries(MAP)) {
  const out = `${OUT}/${key}.webp`;
  if (existsSync(out)) continue;
  const url = `https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/${encodeURIComponent(name)}/3D/${file(name)}_3d.png`;
  const r = await fetch(url);
  if (!r.ok) { console.log('MISS', key, name, r.status); continue; }
  const png = `${TMP}/${key}.png`;
  writeFileSync(png, Buffer.from(await r.arrayBuffer()));
  execFileSync('python', ['-c', `from PIL import Image; im=Image.open(r'${png}').convert('RGBA'); im.thumbnail((128,128)); im.save(r'${out}', 'WEBP', quality=86, method=6)`]);
  console.log('ok', key);
}
