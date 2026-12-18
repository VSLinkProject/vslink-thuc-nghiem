"""Xuat clip KHUNG XUONG de chuyen gia cham mu (TN2, D5).

Moi lan "ky-lai" (bai sau, ky theo ten tu, khong xem mau) -> 1 clip .mp4 khung xuong, 25 hinh/giay,
dung nhip that. Clip KHONG co ma nguoi, nhom, dieu kien, bo tu: chi co ten tu can ky + ma mu ngau nhien.
Chuyen gia chi thay ten tu va dong tac -> cham 4 tieu chi (hinh tay, vi tri, chuyen dong, huong) x 0–2.

Nguon vao (tai tu Google Sheet TN2: File > Download > CSV, tung trang):
  --du-lieu  du_lieu.csv   (trang du_lieu)
  --keypoint keypoint.csv  (trang keypoint) hoac tep .json tai o /quan-tri/
Ra (thu muc --ra):
  clip/<ma_mu>.mp4                      gui cho chuyen gia
  phieu_cham_<CG>.csv                   moi chuyen gia 1 phieu (ma_mu, tu, 4 cot diem trong, ghi_chu)
  KHOA_MU_khong_gui.csv                 ma_mu -> id, ma, tu, bo, dieu kien... GIU LAI, KHONG gui chuyen gia
Chia viec 2 chuyen gia (mac dinh): 25% so clip ca 2 cung cham (tinh ICC), con lai chia doi.

Dung:
  python xuat_cham_mu.py --du-lieu du_lieu.csv --keypoint keypoint.csv --ra cham_mu
  python xuat_cham_mu.py ... --loai T --toi-da 8 --ra xem_truoc     # vai clip ma T cho chuyen gia xem truoc
  python xuat_cham_mu.py --tu-npz w6_keypoint.npz --ra thu            # chi thu ve (khong can Sheet)
Can: numpy, pandas, opencv-python, pillow; ffmpeg (doi sang H.264 de mo duoc tren dien thoai).
"""
import argparse
import csv
import os
import random
import shutil
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from doc_keypoint import doc  # noqa: E402

FPS = 25
CO = 540  # anh vuong CO x CO
NOI_TAY = [(0, 1), (1, 2), (2, 3), (3, 4), (0, 5), (5, 6), (6, 7), (7, 8), (5, 9), (9, 10), (10, 11), (11, 12),
           (9, 13), (13, 14), (14, 15), (15, 16), (13, 17), (17, 18), (18, 19), (19, 20), (0, 17)]
NOI_CANH_TAY = [(11, 12), (11, 13), (13, 15), (12, 14), (14, 16)]
NOI_THAN = [(11, 23), (12, 24), (23, 24)]
MAU_THAN = (200, 200, 200)
MAU_TRAI = (90, 120, 255)   # BGR: tay trai do hong
MAU_PHAI = (60, 190, 255)   # BGR: tay phai vang cam
NEN = (40, 28, 20)


def phong(co):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "C:/Windows/Fonts/arialbd.ttf", "/Library/Fonts/Arial Bold.ttf"):
        if os.path.exists(p):
            return ImageFont.truetype(p, co)
    return ImageFont.load_default()


def lop_chu(tu, ma_mu):
    """Chu tieng Viet (cv2 khong ve duoc dau) -> ve 1 lan bang PIL, dung lai cho moi khung."""
    anh = Image.new("RGB", (CO, CO), NEN[::-1])
    d = ImageDraw.Draw(anh)
    d.text((18, 14), f"Từ: {tu}", font=phong(30), fill=(255, 255, 255))
    d.text((CO - 18, CO - 14), ma_mu, font=phong(18), fill=(150, 160, 175), anchor="rb")
    return cv2.cvtColor(np.asarray(anh), cv2.COLOR_RGB2BGR)


def ve_khung(nen, kp):
    """kp (75, 2) toa do khung vuong [0, 1], 0 = khong thay diem. Khong lat guong: nhin nhu nguoi doi dien."""
    img = nen.copy()
    p = (kp * (CO - 1)).round().astype(np.int32)
    co = (kp != 0).any(axis=1)

    def duong(a, b, mau, day):
        if co[a] and co[b]:
            cv2.line(img, tuple(p[a]), tuple(p[b]), mau, day, cv2.LINE_AA)

    for a, b in NOI_THAN + NOI_CANH_TAY:
        duong(a, b, MAU_THAN, 3)
    for goc, mau in ((33, MAU_TRAI), (54, MAU_PHAI)):
        for a, b in NOI_TAY:
            duong(goc + a, goc + b, mau, 2)
        for j in range(21):
            if co[goc + j]:
                cv2.circle(img, tuple(p[goc + j]), 3, mau, -1, cv2.LINE_AA)
    # dau: vong tron quanh mui (pose 0), ban kinh theo do rong vai
    if co[0] and co[11] and co[12]:
        r = int(max(12, 0.35 * np.linalg.norm(p[11] - p[12])))
        cv2.circle(img, tuple(p[0]), r, MAU_THAN, 2, cv2.LINE_AA)
    return img


def theo_nhip(t, kp):
    """Lay mau lai theo thoi gian that -> 25 hinh/giay (giu khung gan nhat, khong noi suy)."""
    if len(t) == 0:
        return kp[:0]
    moc = np.arange(0, t[-1] + 1e-6, 1 / FPS)
    j = np.clip(np.searchsorted(t, moc, side="right") - 1, 0, len(t) - 1)
    return kp[j]


def ghi_clip(duong_dan, t, kp, tu, ma_mu):
    nen = lop_chu(tu, ma_mu)
    tam = duong_dan + ".tam.mp4"
    vw = cv2.VideoWriter(tam, cv2.VideoWriter_fourcc(*"mp4v"), FPS, (CO, CO))
    khung = theo_nhip(t, kp)
    trong = nen.copy()
    for _ in range(FPS // 2):  # 0,5 s dung truoc de chuyen gia kip doc ten tu
        vw.write(trong)
    for k in khung:
        vw.write(ve_khung(nen, k))
    for _ in range(FPS // 2):
        vw.write(ve_khung(nen, khung[-1]) if len(khung) else trong)
    vw.release()
    if shutil.which("ffmpeg"):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tam, "-c:v", "libx264", "-preset", "veryfast",
                        "-pix_fmt", "yuv420p", "-movflags", "+faststart", duong_dan], check=True)
        os.remove(tam)
    else:
        os.replace(tam, duong_dan)


def chia_viec(ds, so_cg, ti_le_chung, r):
    """25% clip ca hai chuyen gia cung cham; con lai chia luot."""
    ds = ds[:]
    r.shuffle(ds)
    n_chung = round(len(ds) * ti_le_chung) if so_cg > 1 else 0
    giao = {m: list(range(1, so_cg + 1)) for m in ds[:n_chung]}
    for k, m in enumerate(ds[n_chung:]):
        giao[m] = [k % so_cg + 1]
    return giao


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--du-lieu")
    ap.add_argument("--keypoint")
    ap.add_argument("--tu-npz", help="thu ve tu tep npz (khoa holistic_*), khong can Sheet")
    ap.add_argument("--ra", required=True)
    ap.add_argument("--loai", default="P", help="P = that (mac dinh), T = chay thu")
    ap.add_argument("--toi-da", type=int, default=0, help="chi xuat toi da N clip (xem truoc)")
    ap.add_argument("--so-chuyen-gia", type=int, default=2)
    ap.add_argument("--ti-le-chung", type=float, default=0.25)
    ap.add_argument("--hat", type=int, default=20261218, help="hat giong ngau nhien (ghi lai de lam lai duoc)")
    a = ap.parse_args()
    r = random.Random(a.hat)
    os.makedirs(os.path.join(a.ra, "clip"), exist_ok=True)

    if a.tu_npz:
        z = np.load(a.tu_npz)
        muc = [{"id": k, "tu": f"(thử) {k}", "t": np.arange(len(z[k])) / FPS, "kp": z[k]} for k in z.files if k.startswith("holistic_")]
    else:
        if not (a.du_lieu and a.keypoint):
            sys.exit("Can --du-lieu va --keypoint (hoac --tu-npz de thu).")
        import pandas as pd

        dl = pd.read_csv(a.du_lieu, dtype=str)
        dl = dl[(dl["su_kien"] == "ky-lai") & (dl["loai_ma"] == a.loai)]
        kp = doc(a.keypoint)
        muc, thieu = [], 0
        for _, d in dl.iterrows():
            if d["id"] not in kp:
                thieu += 1
                continue
            t, k = kp[d["id"]]
            muc.append({"id": d["id"], "tu": d["tu"], "t": t, "kp": k, "ma": d["ma"], "nhom": d.get("nhom", ""),
                        "bo": d.get("bo", ""), "tu_i": d.get("tu_i", ""), "hang_mo_hinh": d.get("hang", "")})
        if thieu:
            print(f"[canh bao] {thieu} lan ky-lai khong co keypoint (chua gui du manh?)")
    if not muc:
        sys.exit("Khong co lan ky nao de xuat.")
    r.shuffle(muc)
    if a.toi_da:
        muc = muc[: a.toi_da]

    so = list(range(1, 10_000))
    r.shuffle(so)
    for k, m in enumerate(muc):
        m["ma_mu"] = f"C{so[k]:04d}"
    giao = chia_viec([m["ma_mu"] for m in muc], a.so_chuyen_gia, a.ti_le_chung, r)

    for k, m in enumerate(sorted(muc, key=lambda x: x["ma_mu"])):
        ghi_clip(os.path.join(a.ra, "clip", f"{m['ma_mu']}.mp4"), m["t"], m["kp"], m["tu"], m["ma_mu"])
        print(f"\r{k + 1}/{len(muc)} clip", end="", flush=True)
    print()

    COT_DIEM = ["hinh_tay", "vi_tri", "chuyen_dong", "huong"]
    for cg in range(1, a.so_chuyen_gia + 1):
        with open(os.path.join(a.ra, f"phieu_cham_CG{cg}.csv"), "w", newline="", encoding="utf-8-sig") as f:
            w = csv.writer(f)
            w.writerow(["ma_mu", "tu", *[f"{c} (0-2)" for c in COT_DIEM], "ghi_chu"])
            for m in sorted(muc, key=lambda x: x["ma_mu"]):
                if cg in giao[m["ma_mu"]]:
                    w.writerow([m["ma_mu"], m["tu"], "", "", "", "", ""])
    with open(os.path.join(a.ra, "KHOA_MU_khong_gui.csv"), "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(["ma_mu", "id", "ma", "nhom", "bo", "tu_i", "tu", "hang_mo_hinh", "chuyen_gia", "hat"])
        for m in sorted(muc, key=lambda x: x["ma_mu"]):
            w.writerow([m["ma_mu"], m["id"], m.get("ma", ""), m.get("nhom", ""), m.get("bo", ""), m.get("tu_i", ""), m["tu"],
                        m.get("hang_mo_hinh", ""), "+".join(f"CG{c}" for c in giao[m["ma_mu"]]), a.hat])
    chung = sum(len(v) > 1 for v in giao.values())
    print(f"Xong: {len(muc)} clip -> {a.ra}/clip · {chung} clip ca {a.so_chuyen_gia} chuyen gia cung cham."
          f" Gui clip + phieu_cham_CG*.csv; GIU KHOA_MU_khong_gui.csv.")


if __name__ == "__main__":
    main()
