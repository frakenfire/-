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

SHOTS = [  # 12-14 새 화면: scripts/store-shots.mjs 로 찍고 위 여백을 잘라 1~5.png 로
    ('1', '매일 까치가\n오늘 운세를 물어다 줘요', '생일만 넣으면 사주로 본 오늘 점수와 한마디'),
    ('2', '사주로 본\n오늘 쪽지가 와요', '오늘의 결론과 그 이유, 오늘 할 일까지'),
    ('3', '높은 운과 낮은 운을\n바로 더 볼 수 있어요', '직장운, 금전운, 애정운 중에서 골라요'),
    ('4', '궁금한 건\n까치에게 물어봐요', 'AI 답변 5번 무료, 광고 한 번에 3번씩 더'),
    ('5', '지금 상황에 맞춘\n오늘의 답을 알려 줘요', '이직, 돈, 연애 상황을 고르면 질문과 답이 와요'),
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
