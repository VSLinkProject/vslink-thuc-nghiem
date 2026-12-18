"""Chon 12 tu (2 bo x 6) cho thuc nghiem TN2 theo luat D3 — chay lai duoc, ket qua giong nhau.

Chay tu goc repo:  python scripts/chon-tu/chon_tu.py
Vao (cung thu muc):
  pt6_theo_tu.csv               top-1 tung tu tren test VSL400 (ca video / cat kieu web), lan chay W4b (25 hinh/giay)
  phan_loai_tu_mot_hai_tay.csv  tu mot tay / hai tay (165 / 235)
  du_doan_test.npz              du doan cua mo hinh B1 (3 seed) tren test -> ma tran nham lan
Vao (trong repo): static/du-lieu/video-mau.json, static/du-lieu/khung-mau/chi-muc.json, src/lib/du-lieu/tu-vung.json
Ra: bo_tu_TN2.json (cung thu muc) + in bang.

Luat:
  1. video QIPEDC "tot", mo hinh nhan dung video mau voi p >= 0,90; khung xuong mau da kiem chung
  2. top-1 >= 85% (ca video va cat kieu web)
  3. bo 8 tu PIISE va Me / Sach / Doc
  4. cap de nham = hai ung vien co nham lan qua lai (3 seed); moi bo 2 cap, khong cap nao cheo 2 bo
  5. hai bo cung thanh phan tay; them tu mot tay de can bang thoi luong, top-1, p video
Ghi chu: 41 ung vien chi co 5 cap de nham va deu la tu hai tay -> moi bo 4 tu hai tay + 2 tu mot tay
(khong xep duoc 3 + 3 nhu thiet ke ban dau). Cap de nham lay tu B1, khong phai tu chinh tep onnx tren web.
"""
import csv
import itertools
import json
import os

import numpy as np

DAY = os.path.dirname(os.path.abspath(__file__))
GOC = os.path.abspath(os.path.join(DAY, '..', '..'))
nhan = [t['tu'] for t in json.load(open(os.path.join(GOC, 'src/lib/du-lieu/tu-vung.json'), encoding='utf-8'))['tu']]
vm = json.load(open(os.path.join(GOC, 'static/du-lieu/video-mau.json'), encoding='utf-8'))['tu']
km = json.load(open(os.path.join(GOC, 'static/du-lieu/khung-mau/chi-muc.json'), encoding='utf-8'))['tu']
acc = {r['Từ']: (float(r['Top-1 cả video']), float(r['Top-1 cắt kiểu web']), int(r['Số video']))
       for r in csv.DictReader(open(os.path.join(DAY, 'pt6_theo_tu.csv'), encoding='utf-8-sig'))}
hai = {int(r['y']): r['hai_tay'] == 'True' for r in csv.DictReader(open(os.path.join(DAY, 'phan_loai_tu_mot_hai_tay.csv'), encoding='utf-8'))}
PIISE = {'Con bò', 'Con rùa', 'Giám đốc', 'Mũ', 'Ngân hàng', 'Quả cam', 'Siêu thị', 'Trứng'}
TRANG_WEB = {'Mẹ', 'Sách', 'Đọc'}

d = np.load(os.path.join(DAY, 'du_doan_test.npz'), allow_pickle=True)
Y = d['y']
C = np.zeros((400, 400))
for s in ('s42', 's1', 's7'):
    np.add.at(C, (Y, d[f'30 hình/giây, lấy mẫu kiểu web|B1_{s}|pred']), 1)
n_lop = np.bincount(Y, minlength=400)

ung = []
for i, t in enumerate(nhan):
    v, k, a = vm[str(i)], km[str(i)], acc.get(t)
    if v['trang_thai'] != 'tot' or v['chinh']['p'] < 0.90 or not k.get('kiem_chung'):
        continue
    if a is None or min(a[0], a[1]) < 0.85 or t in PIISE or t in TRANG_WEB:
        continue
    ung.append(i)
cap = sorted(((C[i, j] + C[j, i]) / (3 * (n_lop[i] + n_lop[j])), i, j)
             for i, j in itertools.combinations(ung, 2) if C[i, j] + C[j, i] > 0)[::-1]
print(f'{len(ung)} ung vien · {len(cap)} cap de nham:')
for r, i, j in cap:
    print(f'  {r:.3f}  {nhan[i]} ({2 if hai[i] else 1} tay) <-> {nhan[j]} ({2 if hai[j] else 1} tay)')


def info(i):
    a = acc[nhan[i]]
    return dict(i=i, tu=nhan[i], tay=2 if hai[i] else 1, top1_ca=a[0], top1_web=a[1], so_video=a[2],
                giay=km[str(i)]['giay'], p_video=vm[str(i)]['chinh']['p'], ma_video=vm[str(i)]['chinh']['ma'])


T = {n: i for i, n in enumerate(nhan)}
# 5 cap -> 2 bo, khong cap nao cheo bo (Tra o ca 3 cap cua bo B)
A0 = [T[w] for w in ('Tàu hỏa', 'Tỉnh', 'Xe máy', 'Xe đạp')]
B0 = [T[w] for w in ('Sữa', 'Trà', 'Nồi cơm điện', 'Quả dừa')]
nham = lambda i, ds: any(C[i, j] + C[j, i] > 0 for j in ds)
don1 = [i for i in ung if not hai[i] and i not in A0 + B0]
tb = lambda S, k: np.mean([info(i)[k] for i in S])
tot = None
for a in itertools.combinations(don1, 2):
    if any(nham(x, B0) for x in a) or C[a[0], a[1]] + C[a[1], a[0]] > 0:
        continue
    for b in itertools.combinations([i for i in don1 if i not in a], 2):
        if any(nham(x, A0 + list(a)) for x in b) or C[b[0], b[1]] + C[b[1], b[0]] > 0:
            continue
        A, B = A0 + list(a), B0 + list(b)
        chi_phi = sum(abs(tb(A, k) - tb(B, k)) for k in ('giay', 'top1_web', 'p_video')) + 0.05 * sum('(' in nhan[i] for i in a + b)
        if tot is None or chi_phi < tot[0]:
            tot = (chi_phi, A, B)
_, A, B = tot
du_phong = sorted([i for i in don1 if i not in A + B and not nham(i, A + B)], key=lambda i: -info(i)['top1_web'])[:3]
ra = {'A': [info(i) for i in A], 'B': [info(i) for i in B], 'du_phong_1_tay': [info(i) for i in du_phong]}
for k in ('A', 'B'):
    S = ra[k]
    print(f'Bo {k}: TB {np.mean([s["giay"] for s in S]):.2f} s · top-1 web {np.mean([s["top1_web"] for s in S]):.3f} · p video {np.mean([s["p_video"] for s in S]):.3f}')
    for s in S:
        print(f'  {s["i"]:3d} {s["tu"]:<14} {s["tay"]} tay  top-1 {s["top1_ca"]:.2f}/{s["top1_web"]:.2f} (n={s["so_video"]})  {s["giay"]:.2f} s  p {s["p_video"]}')
print('Du phong:', ', '.join(s['tu'] for s in ra['du_phong_1_tay']))
print('Nham cheo 2 bo (3 seed):', int(sum(C[i, j] + C[j, i] for i in A for j in B)))
json.dump(ra, open(os.path.join(DAY, 'bo_tu_TN2.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
