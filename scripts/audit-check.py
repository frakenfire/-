# audit-chat 결과(텍스트)를 상황마다 기계로 검사한다: 할 일·하지 말 일 3개, AI 금지 말, AI 숫자가 화면과 맞는지, 같은 문장 반복
#   python -I scripts/audit-check.py shots/audit.txt
import re, sys
t = open(sys.argv[1], encoding='utf-8').read()
blocks = [b for b in re.split(r'^===== ', t, flags=re.M) if b.strip()]
BANNED = re.compile('기운|흐름|에너지|운명|습니다|답니다|당신|풀이했|채워졌|보셔|하셔|드셔|관성|지나갔')
bad = 0
for b in blocks:
    name = b.split('\n')[0]
    lines = [l.strip() for l in b.split('\n') if l.strip()]
    probs = []
    def section(a, z):
        if a not in lines or z not in lines: return []
        return lines[lines.index(a) + 1:lines.index(z)]
    dos = section('오늘 할 일', '오늘 하지 말아야 할 일')
    donts_end = next((l for l in lines if l in ('직장운', '금전운', '애정운', '대인운', '건강운', '마음운')), None)
    donts = section('오늘 하지 말아야 할 일', donts_end) if donts_end else []
    if len(dos) != 3: probs.append(f'할 일 {len(dos)}개')
    if len(donts) != 3: probs.append(f'하지 말 일 {len(donts)}개')
    score = next((int(l[:-1]) for l in lines if re.fullmatch(r'\d+점', l)), None)
    delta = next((l for l in lines if l.startswith('어제보다') and l.endswith(('상승', '하락'))), '')
    m = re.search(r'(\d+)점 (상승|하락)', delta)
    yest = score - (int(m.group(1)) if m.group(2) == '상승' else -int(m.group(1))) if (m and score) else None
    ai = b.split('질문에는 AI가 답해요')[1].split('오늘은 여기까지 할게요')[0] if '질문에는 AI가 답해요' in b else ''
    if not ai.strip(): probs.append('AI 답 없음')
    for w in BANNED.findall(ai): probs.append(f'금지말 {w}')
    # AI가 말한 '오늘 N점' 이 화면 점수와 다른지, '어제 N점' 이 어제 점수와 다른지
    for n in re.findall(r'오늘(?:은)? ?(\d+)점', ai):
        if score and int(n) != score: probs.append(f'오늘 점수 틀림 {n}≠{score}')
    for n in re.findall(r'어제(?:는)? ?(\d+)점', ai):
        if yest and int(n) != yest: probs.append(f'어제 점수 틀림 {n}≠{yest}')
    sents = [s for s in re.split(r'(?<=[.?!])\s+|\n', b) if len(s) > 15]
    dup = {s for s in sents if sents.count(s) > 1 and not s.startswith(('오늘의 쪽지',))}
    if dup: probs.append('같은 문장 반복: ' + ' / '.join(list(dup)[:2]))
    if probs: bad += 1
    print(('문제 ' if probs else '통과 ') + name + ('  ' + '; '.join(probs) if probs else ''))
print(f'\n{len(blocks)}개 상황 중 문제 {bad}개')
