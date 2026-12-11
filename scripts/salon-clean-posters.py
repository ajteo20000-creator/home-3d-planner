# 유리 시트지용 포스터 정리: 매장·제휴 이름을 지우고 Rray 로고를 가운데로 (회사 자료는 salon-brand/에만, 저장소엔 이 스크립트만)
import numpy as np
from PIL import Image

def bg_fill(a, x0, x1, y0, y1, pad=8):
    """사각형 안을 좌우 바깥 색으로 가로 보간해 지운다"""
    L = a[y0:y1, x0 - pad:x0].mean(axis=1)
    R = a[y0:y1, x1:x1 + pad].mean(axis=1)
    t = np.linspace(0, 1, x1 - x0)[None, :, None]
    a[y0:y1, x0:x1] = L[:, None, :] * (1 - t) + R[:, None, :] * t

def move(a, src, x0, x1, y0, y1, dx):
    """글자 부분만(바탕과 다른 픽셀) dx만큼 옮겨 붙인다"""
    patch = src[y0:y1, x0:x1].astype(float)
    bg = a[y0:y1, x0 + dx:x1 + dx].astype(float)
    diff = np.abs(patch - bg).max(axis=2, keepdims=True)
    al = np.clip((diff - 6) / 30, 0, 1)
    a[y0:y1, x0 + dx:x1 + dx] = bg * (1 - al) + patch * al

# 1) BACKBONE: 'Rray | 알레이헤어 신대방점' → 'Rray | 알레이헤어' 가운데
im = Image.open('salon-brand/poster-backbone.jpg').convert('RGB')
a = np.asarray(im).astype(float); src = a.copy()
W = a.shape[1]
y0, y1 = 38, 114
g0, g1 = 165, 427              # 로고 + 알레이헤어
bg_fill(a, 150, 560, y0, y1)
dx = int(round(W / 2 - (171 + 421) / 2))
move(a, src, g0, g1, y0, y1, dx)
Image.fromarray(a.clip(0, 255).astype('uint8')).save('salon-brand/poster-backbone-glass.jpg', quality=92)

# 2) 힐링헤드스파: '수지헤어센스 × Rray 연구소' → Rray 로고만 가운데
im = Image.open('salon-brand/poster-healing-head-spa.jpg').convert('RGB')
a = np.asarray(im).astype(float); src = a.copy()
W, H = im.size
import sys
box = [int(v) for v in sys.argv[1:7]] if len(sys.argv) > 6 else None
if box:
    lx0, lx1, ly0, ly1, cx0, cx1 = box
    bg_fill(a, cx0, cx1, ly0, ly1)
    # 로고를 1.4배로 키워 가운데에(글자 부분만 섞어 붙임)
    k = 1.4
    patch = Image.fromarray(src[ly0:ly1, lx0:lx1].clip(0, 255).astype('uint8'))
    pw, ph = int(patch.width * k), int(patch.height * k)
    patch = np.asarray(patch.resize((pw, ph), Image.LANCZOS)).astype(float)
    cx, cy = W // 2, (ly0 + ly1) // 2 + 4
    X0, Y0 = cx - pw // 2, cy - ph // 2
    bg = a[Y0:Y0 + ph, X0:X0 + pw]
    ref = patch[:, :4].mean(axis=1, keepdims=True)  # 로고 조각 자신의 바탕색과 비교 → 바탕은 안 덮음
    diff = np.abs(patch - ref).max(axis=2, keepdims=True)
    al = np.clip((diff - 8) / 30, 0, 1)
    a[Y0:Y0 + ph, X0:X0 + pw] = bg * (1 - al) + patch * al
    Image.fromarray(a.clip(0, 255).astype('uint8')).save('salon-brand/poster-healing-head-spa-glass.jpg', quality=92)
