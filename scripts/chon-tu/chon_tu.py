"""Chon 12 tu (2 bo x 6) cho thuc nghiem TN2 theo luat D3 — chay lai duoc, ket qua giong nhau.

Chay tu goc repo:  python scripts/chon-tu/chon_tu.py
Vao (cung thu muc), UU TIEN so cua DUNG tep onnx tren web neu co:
  w10_theo_tu.csv, w10_nham.csv   (cell Kaggle W10: vsl400.onnx tren toan bo test VSL400) — neu co thi dung
  pt6_theo_tu.csv, du_doan_test.npz (ban cu: so cua mo hinh trong notebook / B1) — chi dung khi chua co W10
  phan_loai_tu_mot_hai_tay.csv     tu mot tay / hai tay (165 / 235)
Vao (trong repo): static/models/vsl400.onnx, static/du-lieu/{video-mau.json, khung-mau/}, src/lib/du-lieu/tu-vung.json
Ra: bo_tu_TN2.json + in bang.

Luat (ghi truoc):
  1. video QIPEDC "tot" (p video >= 0,90 theo lan duyet); trang Quan tri cham lai bang mo hinh dang chay
  2. top-1 >= 85% tren test (ca video va cat kieu web), it nhat 15 video test (de so top-1 dang tin)
  3. khung xuong mau da kiem chung VA mo hinh web (vsl400.onnx) xep hang 1  <- them 18/12 (Tra hang 2)
  4. bo 8 tu PIISE va Me / Sach / Doc
  5. cap de nham = hai ung vien co nham lan qua lai tren test; moi bo >= 2 cap, khong nham cheo 2 bo
  6. hai bo cung so tu hai tay (uu tien gan 3 + 3); can bang thoi luong, top-1, p video
"""
import csv
import itertools
import json
import os

import numpy as np

DAY = os.path.dirname(os.path.abspath(__file__))
GOC = os.path.abspath(os.path.join(DAY, '..', '..'))
doc = lambda p: json.load(open(os.path.join(GOC, p), encoding='utf-8'))
nhan = [t['tu'] for t in doc('src/lib/du-lieu/tu-vung.json')['tu']]
vm = doc('static/du-lieu/video-mau.json')['tu']
km = doc('static/du-lieu/khung-mau/chi-muc.json')['tu']
hai = {int(r['y']): r['hai_tay'] == 'True' for r in csv.DictReader(open(os.path.join(DAY, 'phan_loai_tu_mot_hai_tay.csv'), encoding='utf-8'))}
PIISE = {'Con bò', 'Con rùa', 'Giám đốc', 'Mũ', 'Ngân hàng', 'Quả cam', 'Siêu thị', 'Trứng'}
TRANG_WEB = {'Mẹ', 'Sách', 'Đọc'}

# ---- top-1 tung tu + ma tran nham lan --------------------------------------------------------
C = np.zeros((400, 400))
w10 = os.path.join(DAY, 'w10_theo_tu.csv')
if os.path.exists(w10):
    NGUON = 'W10: vsl400.onnx (web) tren test VSL400'
    acc, n_lop = {}, np.zeros(400)
    for r in csv.DictReader(open(w10, encoding='utf-8')):
        y = int(r['y'])
        if r['top1_ca_video'] and r['top1_cat_web']:
            acc[nhan[y]] = (float(r['top1_ca_video']), float(r['top1_cat_web']), int(r['so_video']))
        n_lop[y] = int(r['so_video_web'])
    for r in csv.DictReader(open(os.path.join(DAY, 'w10_nham.csv'), encoding='utf-8')):
        if r['kieu'] == 'cat_web':
            C[int(r['y_that']), int(r['y_doan'])] += int(r['so_lan'])
    SO_LAN_CHAY = 1
else:
    NGUON = 'CU: pt6 (mo hinh notebook) + B1 3 seed — CHUA phai tep onnx web'
    acc = {r['Từ']: (float(r['Top-1 cả video']), float(r['Top-1 cắt kiểu web']), int(r['Số video']))
           for r in csv.DictReader(open(os.path.join(DAY, 'pt6_theo_tu.csv'), encoding='utf-8-sig'))}
    d = np.load(os.path.join(DAY, 'du_doan_test.npz'), allow_pickle=True)
    Y = d['y']
    for s in ('s42', 's1', 's7'):
        np.add.at(C, (Y, d[f'30 hình/giây, lấy mẫu kiểu web|B1_{s}|pred']), 1)
    n_lop = np.bincount(Y, minlength=400)
    SO_LAN_CHAY = 3
print('Nguon so lieu:', NGUON)

# ---- luat 3: khung mau phai duoc mo hinh web xep hang 1 --------------------------------------
hang_khung = {}
try:
    import onnxruntime as ort
    ss = ort.InferenceSession(os.path.join(GOC, 'static/models/vsl400.onnx'))
    X = np.stack([np.fromfile(os.path.join(GOC, f'static/du-lieu/khung-mau/{i:03d}.bin'), dtype='<i2').reshape(60, 75, 2)
                  .astype(np.float32) / 10000 for i in range(400)])
    P = ss.run(None, {ss.get_inputs()[0].name: X})[0]
    hang_khung = {i: int((P[i] > P[i, i]).sum() + 1) for i in range(400)}
    print('Khung mau khong hang 1 voi vsl400.onnx:', [(nhan[i], h) for i, h in hang_khung.items() if h > 1])
except ImportError:
    print('!! chua co onnxruntime (pip install onnxruntime) -> BO QUA luat 3 phan mo hinh')

ung = []
for i, t in enumerate(nhan):
    v, k, a = vm[str(i)], km[str(i)], acc.get(t)
    if v['trang_thai'] != 'tot' or v['chinh']['p'] < 0.90 or not k.get('kiem_chung') or hang_khung.get(i, 1) != 1:
        continue
    if a is None or min(a[0], a[1]) < 0.85 or a[2] < 15 or t in PIISE or t in TRANG_WEB:
        continue
    ung.append(i)
json.dump(ung, open(os.path.join(DAY, 'ung_vien.json'), 'w'))
nham = lambda i, j: C[i, j] + C[j, i] > 0
cap = sorted(((C[i, j] + C[j, i]) / (SO_LAN_CHAY * max(n_lop[i] + n_lop[j], 1)), i, j)
             for i, j in itertools.combinations(ung, 2) if nham(i, j))[::-1]
print(f'{len(ung)} ung vien · {len(cap)} cap de nham:')
for r, i, j in cap[:20]:
    print(f'  {r:.3f}  {nhan[i]} ({2 if hai[i] else 1} tay) <-> {nhan[j]} ({2 if hai[j] else 1} tay)')


def info(i):
    a = acc[nhan[i]]
    return dict(i=i, tu=nhan[i], tay=2 if hai[i] else 1, top1_ca=a[0], top1_web=a[1], so_video=a[2],
                giay=km[str(i)]['giay'], p_video=vm[str(i)]['chinh']['p'], ma_video=vm[str(i)]['chinh']['ma'],
                hang_khung_mau=hang_khung.get(i))


tb = lambda S, k: float(np.mean([info(i)[k] for i in S]))


def lech(A, B):  # noqa: E302
    return sum(abs(tb(A, k) - tb(B, k)) for k in ('giay', 'top1_web', 'p_video'))


# ---- tim 2 bo: moi bo 2 cap (cap co the chung 1 tu), khong nham cheo, cung so tu hai tay ------
# Ham muc tieu (nho hon = tot hon), ghi truoc:
#   lech can bang (thoi luong + top-1 + p video giua 2 bo)
#   + 0,03 x |so tu hai tay - 3|          (uu tien 3 + 3 nhu thiet ke)
#   + 0,05 x so tu co ngoac (ten de hieu nham)
#   - 2 x tong ti le nham cua 4 cap        (cap cang de nham -> bai nhan biet cang kho, tranh tran diem)
import heapq
ti_le = {(i, j): r for r, i, j in cap}
ti_le.update({(j, i): r for r, i, j in cap})
CAP = [(i, j) for _, i, j in cap[:12]]
kq = []  # heap (-diem, ...) giu 5 phuong an tot nhat
for ca in itertools.combinations(CAP, 2):
    loi_A = set(ca[0]) | set(ca[1])
    if len(loi_A) > 4:
        continue
    for cb in itertools.combinations(CAP, 2):
        loi_B = set(cb[0]) | set(cb[1])
        if len(loi_B) > 4 or loi_A & loi_B or any(nham(i, j) for i in loi_A for j in loi_B):
            continue
        thuong = 2 * sum(ti_le[c] for c in ca + cb)
        don = [i for i in ung if i not in loi_A | loi_B]
        for them_A in itertools.combinations(sorted(don, key=lambda i: -info(i)['top1_web'])[:10], 6 - len(loi_A)):
            A = sorted(loi_A) + list(them_A)
            if any(nham(i, j) for i in them_A for j in A if i != j) or any(nham(i, j) for i in them_A for j in loi_B):
                continue
            hai_A = sum(hai[i] for i in A)
            con = [i for i in don if i not in them_A and not any(nham(i, j) for j in A)]
            for them_B in itertools.combinations(sorted(con, key=lambda i: -info(i)['top1_web'])[:8], 6 - len(loi_B)):
                B = sorted(loi_B) + list(them_B)
                if sum(hai[i] for i in B) != hai_A or any(nham(i, j) for i in them_B for j in B if i != j):
                    continue
                diem = lech(A, B) + 0.05 * sum('(' in nhan[i] for i in A + B) + 0.03 * abs(hai_A - 3) - thuong
                muc = (-diem, tuple(A), tuple(B), ca, cb)
                if len(kq) < 5:
                    heapq.heappush(kq, muc)
                elif muc > kq[0]:
                    heapq.heapreplace(kq, muc)
if not kq:
    # LUAT DU PHONG (ghi 19/12/2026): mo hinh web gan nhu khong nham giua cac tu da du chinh xac
    # (39 ung vien chi co 1 cap). Bo yeu cau cap de nham; giu: 2 bo x 6 tu, moi bo 3 hai tay + 3 mot tay,
    # khong co nham lan nao (ca trong bo lan cheo bo), khong tach tu ghep chung tieng dau sang 2 bo,
    # can bang thoi luong / top-1 / p video.
    # Tim ngau nhien co hat giong 20261219 (chay lai ra dung ket qua), 200.000 lan.
    print('\n!! Khong du cap de nham -> dung LUAT DU PHONG: khong cap, 3 hai tay + 3 mot tay moi bo')
    import random
    rr = random.Random(20261219)
    H = [i for i in ung if hai[i]]
    M = [i for i in ung if not hai[i]]
    tot = None
    for _ in range(200_000):
        chon = rr.sample(H, 6) + rr.sample(M, 6)
        if any(nham(i, j) for i, j in itertools.combinations(chon, 2)):
            continue
        A = chon[:3] + chon[6:9]
        B = chon[3:6] + chon[9:12]
        # tu ghep chung tieng dau (vd Rua tay / Rua mat) co the chung mot phan ky hieu -> khong tach sang 2 bo
        # ('Con' la tu chi loai cho dong vat, ky hieu khac nhau -> khong tinh)
        dau = lambda i: nhan[i].split()[0].lower()
        if any(dau(i) == dau(j) and dau(i) != 'con' for i in A for j in B):
            continue
        diem = lech(A, B) + 0.05 * sum('(' in nhan[i] for i in A + B) - 0.002 * sum(info(i)['top1_web'] for i in A + B)
        if tot is None or diem < tot[0]:
            tot = (diem, sorted(A, key=lambda i: (not hai[i], i)), sorted(B, key=lambda i: (not hai[i], i)))
    kq = [(-tot[0], tuple(tot[1]), tuple(tot[2]), (), ())]

kq = sorted(kq, reverse=True)
print('\n5 phuong an tot nhat (diem nho = tot):')
for am, A_, B_, ca_, cb_ in kq:
    print(f'  {-am:+.3f}  A: {", ".join(nhan[i] for i in A_)}  |  B: {", ".join(nhan[i] for i in B_)}')
_, A, B, ca, cb = kq[0]
A, B = list(A), list(B)
dung = set(A + B)
du_phong = sorted([i for i in ung if i not in dung and not any(nham(i, j) for j in dung)], key=lambda i: -info(i)['top1_web'])[:3]
ra = {'nguon': NGUON, 'A': [info(i) for i in A], 'B': [info(i) for i in B], 'cap_A': [list(c) for c in ca], 'cap_B': [list(c) for c in cb],
      'du_phong': [info(i) for i in du_phong]}
for k, cp in (('A', ca), ('B', cb)):
    S = ra[k]
    print(f'Bo {k}: TB {np.mean([s["giay"] for s in S]):.2f} s · top-1 web {np.mean([s["top1_web"] for s in S]):.3f} · '
          f'p video {np.mean([s["p_video"] for s in S]):.3f} · {sum(s["tay"] == 2 for s in S)} tu hai tay · cap: '
          + ', '.join(f'{nhan[i]} ↔ {nhan[j]}' for i, j in cp))
    for s in S:
        print(f'  {s["i"]:3d} {s["tu"]:<14} {s["tay"]} tay  top-1 {s["top1_ca"]:.2f}/{s["top1_web"]:.2f} (n={s["so_video"]})  '
              f'{s["giay"]:.2f} s  p {s["p_video"]}  khung mau hang {s["hang_khung_mau"]}')
print('Du phong:', ', '.join(s['tu'] for s in ra['du_phong']))
print('Nham cheo 2 bo:', int(sum(C[i, j] + C[j, i] for i in A for j in B)))
json.dump(ra, open(os.path.join(DAY, 'bo_tu_TN2.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
