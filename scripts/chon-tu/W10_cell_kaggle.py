# =============================================================================
# CELL W10 — Kiem tra bo tu TN2 bang DUNG tep ONNX dang chay tren web (vsl400.onnx, A2M)
# Dan vao CUOI notebook "Phep thu 6L" (cung notebook da chay W3b, W4b). ~5 phut, khong train.
# =============================================================================
# Vi sao: bo tu TN2 dang dua tren top-1 / ma tran nham lan cua mo hinh trong notebook (B1),
# khong phai tep onnx tren web. Cell nay chay lai bang tep onnx web:
#   - top-1 tung tu: ca video (lay 60 khung deu, giong dongGoi tren web) va cat kieu web 25 hinh/giay
#   - ma tran nham lan (cat kieu web) -> cap de nham that su cua mo hinh web
# CAN: them tep vsl400.onnx (lay o repo vslink-thuc-nghiem/static/models/) vao Input cua notebook
#      (Add Input -> Upload -> Dataset). Can Internet bat neu Kaggle chua co onnxruntime.
# Can tu cac cell truoc: THO_DAY_DU, TE, Y_TE, cat_doan_web2, CAT_DOAN (W3b).
# RA: /kaggle/working/w10.zip  (w10_theo_tu.csv, w10_nham.csv) -> gui lai cho Claude.
# =============================================================================
import glob, os, subprocess, sys, zipfile
try:
    import onnxruntime as ort
except ImportError:
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "onnxruntime"], check=True)
    import onnxruntime as ort

_onnx = sorted(glob.glob("/kaggle/input/**/vsl400.onnx", recursive=True))
assert _onnx, "Chua them vsl400.onnx vao Input cua notebook"
print("ONNX:", _onnx[0])
_ss = ort.InferenceSession(_onnx[0], providers=["CPUExecutionProvider"])
_ten_vao = _ss.get_inputs()[0].name

def _60(seg):
    """60 khung theo chi so deu (np.linspace(0, T-1, 60).astype(int)) — giong dongGoi() tren web.
    KHONG chuan hoa: chuan hoa SPOTER nam san trong do thi ONNX."""
    return seg[np.linspace(0, len(seg) - 1, 60).astype(int)].astype(np.float32)

def _du_doan_onnx(ds, lo=256):
    ra = []
    for a in range(0, len(ds), lo):
        ra.append(_ss.run(None, {_ten_vao: np.stack(ds[a:a + lo])})[0])
    return np.concatenate(ra)

FPS10 = 25.0
c10 = dict(CAT_DOAN, giayDuoi=0.25)
y_ca, x_ca, y_web, x_web = [], [], [], []
for i in range(len(TE)):
    tho = THO_DAY_DU[i]
    if len(tho) == 0:
        continue
    y_ca.append(int(Y_TE[i])); x_ca.append(_60(tho))
    dau, cuoi, _ly, _ph = cat_doan_web2(tho, fps=FPS10, c=c10)
    if dau is not None:
        y_web.append(int(Y_TE[i])); x_web.append(_60(tho[dau:cuoi + 1]))
y_ca, y_web = np.array(y_ca), np.array(y_web)
P_ca, P_web = _du_doan_onnx(x_ca), _du_doan_onnx(x_web)
del x_ca, x_web
d_ca, d_web = P_ca.argmax(1), P_web.argmax(1)
print(f"Ca video: {len(y_ca):,} video · top-1 {np.mean(d_ca == y_ca):.1%}")
print(f"Cat kieu web: {len(y_web):,} video · top-1 {np.mean(d_web == y_web):.1%}")

_tt = pd.DataFrame({
    "y": np.arange(400),
    "so_video": np.bincount(y_ca, minlength=400),
    "top1_ca_video": [np.mean(d_ca[y_ca == k] == k) if (y_ca == k).any() else np.nan for k in range(400)],
    "so_video_web": np.bincount(y_web, minlength=400),
    "top1_cat_web": [np.mean(d_web[y_web == k] == k) if (y_web == k).any() else np.nan for k in range(400)],
})
_tt.to_csv("/kaggle/working/w10_theo_tu.csv", index=False)

_nham = pd.DataFrame({"y_that": np.r_[y_web, y_ca], "y_doan": np.r_[d_web, d_ca],
                      "kieu": ["cat_web"] * len(y_web) + ["ca_video"] * len(y_ca)})
_nham = _nham[_nham.y_that != _nham.y_doan].groupby(["kieu", "y_that", "y_doan"]).size().rename("so_lan").reset_index()
_nham.to_csv("/kaggle/working/w10_nham.csv", index=False)

# 12 tu dang chon + 3 du phong: xem nhanh
_XEM = [338, 344, 359, 361, 67, 74, 285, 330, 249, 262, 377, 382, 145]
print(_tt.set_index("y").loc[_XEM].round(3).to_string())

with zipfile.ZipFile("/kaggle/working/w10.zip", "w") as z:
    for f in ("w10_theo_tu.csv", "w10_nham.csv"):
        z.write(f"/kaggle/working/{f}", f)
print("Xong -> tai /kaggle/working/w10.zip (Output) gui lai.")
