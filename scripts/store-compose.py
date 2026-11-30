# 스토어 미리보기 이미지(636x1048) 합성: 하늘빛 바탕 + 두 줄 제목 + 회색 한 줄 + 화면 캡처 카드.
#   python -I -X utf8 scripts/store-compose.py <캡처폴더> <출력폴더>
# 캡처는 scripts/store-shots.mjs 가 만든 390x844 @2x
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'node_modules', 'pretendard', 'dist', 'public', 'static', 'alternative')
bold = ImageFont.truetype(os.path.join(FONT, 'Pretendard-Bold.ttf'), 40)
sub = ImageFont.truetype(os.path.join(FONT, 'Pretendard-Medium.ttf'), 22)
W, H = 636, 1048
BG, INK, GRAY = (234, 243, 255), (25, 31, 40), (107, 118, 132)

SHOTS = [
    ('1-home', '매일 까치가\n오늘 쪽지를 물어다 줘요', '생일만 넣으면 사주로 본 오늘의 한마디'),
    ('2-concern', '지금 제일 걸리는\n고민 하나를 골라요', '일, 돈, 연애, 사람, 몸, 마음'),
    ('3-note', '사주로 본\n오늘의 답이 나와요', '생길 일과 그 이유, 오늘 할 일까지'),
    ('4-ai', '궁금한 건\n까치에게 물어봐요', 'AI 답변 2번 무료, 광고 한 번에 2번씩 더'),
    ('5-home-done', '내일 또\n새 쪽지가 와요', '어제 정한 일은 까치가 이어서 물어봐요'),
]
CX0, CX1, CY, R = 48, 588, 244, 36

for i, (name, title, line) in enumerate(SHOTS):
    im = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(im)
    y = 70
    for t in title.split('\n'):
        w = d.textlength(t, font=bold)
        d.text(((W - w) / 2, y), t, font=bold, fill=INK)
        y += 54
    w = d.textlength(line, font=sub)
    d.text(((W - w) / 2, y + 14), line, font=sub, fill=GRAY)

    cw = CX1 - CX0
    shot = Image.open(os.path.join(src, name + '.png')).convert('RGB')
    # 화면 위 빈 여백은 잘라 내용이 카드 위쪽부터 보이게
    g = shot.convert('L').point(lambda v: 255 if v < 245 else 0)
    top = g.getbbox()[1] if g.getbbox() else 0
    shot = shot.crop((0, max(0, top - 56), shot.width, shot.height))
    s = cw / shot.width
    shot = shot.resize((cw, round(shot.height * s)), Image.LANCZOS).crop((0, 0, cw, H - CY))
    # 그림자
    sh = Image.new('L', (W, H), 0)
    ImageDraw.Draw(sh).rounded_rectangle((CX0, CY + 6, CX1, H + R), R, fill=40)
    sh = sh.filter(ImageFilter.GaussianBlur(14))
    im.paste((150, 170, 200), (0, 0), sh)
    mask = Image.new('L', (cw, H - CY), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, cw - 1, H - CY + R), R, fill=255)
    im.paste(shot, (CX0, CY), mask)
    im.save(os.path.join(out, f'store-{i + 1}.png'))
print('ok')
