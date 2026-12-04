# 까치 대화 데이터의 AI 티를 걷어낸다(12-04, 근거: im-not-ai / k-skill korean-humanizer).
#   python scripts/humanize-copy.py        → 바꾸고 바뀐 수를 찍는다
# 1) '~는 편이 좋겠어요' 189번 → '~는 게 좋겠어요'. '편이' 가 붙은 완곡이 AI 티의 핵심(G-1).
#    '~세요' 로 몰아 바꾸지 않는다(12-03 사장님: 세요로 왜 바꾸는 거지, 시키는 말투가 된다)
# 2) '~는 것으로 충분해요' → '~면 충분해요'
# 3) 연결어미 뒤 쉼표 '으니, / 지만, / 는데, / 라,' → 쉼표 없이(C-11, AI 글에 4.8배 많다)
import glob, io, re

files = [f for f in glob.glob('src/data/kkachi*.ts') + glob.glob('src/data/situation/*.ts') if not f.endswith('.test.ts')]
total = [0, 0, 0]

def enough(m):
    stem = m.group(1)
    last = stem[-1]
    has_b = 0xAC00 <= ord(last) <= 0xD7A3 and (ord(last) - 0xAC00) % 28 != 0
    return f'{stem}{"으면" if has_b else "면"} 충분해요'

for f in files:
    s = io.open(f, encoding='utf-8').read()
    s, n1 = re.subn(r'는 편이 좋겠어요', '는 게 좋겠어요', s)
    s, n2 = re.subn(r'(\S+)는 것으로 충분해요', enough, s)
    s, n3 = re.subn(r'(으니|지만|는데|라), ', r'\1 ', s)
    if n1 or n2 or n3:
        io.open(f, 'w', encoding='utf-8', newline='').write(s)
    total = [total[0] + n1, total[1] + n2, total[2] + n3]
print('hedge', total[0], 'enough', total[1], 'comma', total[2])
