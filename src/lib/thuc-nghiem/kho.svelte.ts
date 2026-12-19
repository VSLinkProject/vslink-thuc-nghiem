// Trang thai mot luot tham gia + hang doi du lieu. Moi thu luu ngay vao localStorage:
// tai lai trang / mat dien giua chung -> lam tiep dung buoc cu, khong mat dong nao.
// Du lieu gui len Google Sheet (Apps Script) khi co mang; khong co thi nam cho trong may,
// trang /quan-tri/ tai CSV ra duoc bat cu luc nao.
import { base } from '$app/paths';
import { NHAN } from '$lib/loi/tu-vung';
import { csv, dinhDangGio, docMa, keHoach, type Dong, type Ma } from './logic';
import { BO_TU, DONG_Y_TREN_WEB, MO_HINH, PHIEN_BAN, THOI_GIAN } from './cau-hinh';
import { chiaManh, danhDauDaGui, demKp, donKpDaGui, layChuaGui, luuKp, maHoaKhung, type KhungTho } from './keypoint';

export const BUOC = ['bat-dau', 'dong-y', 'huong-dan', 'truoc', 'hoc-1', 'hoi-1', 'hoc-2', 'hoi-2', 'nghi', 'sau', 'ky-lai', 'danh-gia', 'xong'] as const;
export type Buoc = (typeof BUOC)[number];

export type Phien = Ma & {
	id: string;
	may: string;
	buoc: Buoc;
	/** vi tri trong buoc (cau thu may) — de lam tiep sau khi tai lai */
	viTri: number;
	/** het gio cua buoc hoc dang chay (ms, Date.now) */
	hetGio: number | null;
	batDau: number;
};

const KHOA_PHIEN = 'vslink-tn-phien';
const KHOA_DU_LIEU = 'vslink-tn-du-lieu';
const KHOA_MAY = 'vslink-tn-may';
/** Phieu dong y (CO TEN) — hang doi rieng, gui sang Sheet dong y rieng, gui xong thi xoa ten khoi may. */
const KHOA_DONG_Y = 'vslink-tn-dong-y';

/** Mot phieu dong y ky tren may. chu_ky = anh PNG (data URL) cua chu ky tay. */
export type PhieuDongY = {
	ma: string;
	ho_ten: string;
	lop: string;
	nam_sinh: string;
	luc_ky: string;
	phien_ban_phieu: string;
	cac_y: string;
	/** noi dung phieu luc ky (de Apps Script in PDF dung ban nguoi tham gia da doc) */
	noi_dung: string;
	chu_ky: string;
};

type MucDuLieu = { d: Dong; gui: boolean };

function doc<T>(khoa: string, macDinh: T): T {
	try {
		const s = localStorage.getItem(khoa);
		return s ? (JSON.parse(s) as T) : macDinh;
	} catch {
		return macDinh;
	}
}
function viet(khoa: string, gt: unknown) {
	try {
		if (gt === null) localStorage.removeItem(khoa);
		else localStorage.setItem(khoa, JSON.stringify(gt));
	} catch (e) {
		console.error('[thuc-nghiem] khong luu duoc vao may:', e);
	}
}

/** Loai may: 'ipad' | 'dien-thoai' | 'laptop' (theo trinh duyet; ghi vao dong cau-hinh). */
export function loaiThietBi(): string {
	if (typeof navigator === 'undefined') return '';
	const ua = navigator.userAgent;
	if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ipad';
	if (/iPhone|Android.+Mobile/.test(ua)) return 'dien-thoai';
	return 'laptop';
}

const idNgauNhien = () =>
	typeof crypto !== 'undefined' && 'randomUUID' in crypto
		? crypto.randomUUID().slice(0, 8)
		: Math.random().toString(36).slice(2, 10);

class Kho {
	phien = $state<Phien | null>(null);
	duLieu = $state<MucDuLieu[]>([]);
	may = $state('M1');
	api = $state('');
	dangGui = $state(false);
	loiGui = $state<string | null>(null);
	daNap = $state(false);
	/** W5: so lan ky co keypoint tho trong may / chua gui len Sheet */
	kpTong = $state(0);
	kpChuaGui = $state(0);
	loiGuiKp = $state<string | null>(null);
	/** phieu dong y chua gui (co ten) */
	dongY = $state<PhieuDongY[]>([]);
	apiDongY = $state('');
	loiGuiDongY = $state<string | null>(null);
	private dangGuiDongY = false;
	private soLoiJs = 0;
	private dangGuiKp = false;
	private hen = 0;

	get chuaGui() {
		return this.duLieu.filter((m) => !m.gui).length;
	}

	nap() {
		if (this.daNap) return;
		this.phien = doc<Phien | null>(KHOA_PHIEN, null);
		this.duLieu = doc<MucDuLieu[]>(KHOA_DU_LIEU, []);
		this.may = doc<string>(KHOA_MAY, 'M1');
		this.dongY = doc<PhieuDongY[]>(KHOA_DONG_Y, []);
		this.daNap = true;
		// F5 / tai lai giua luot -> ghi lai de do do ben (so lan phai tai lai trang)
		if (this.phien && this.phien.buoc !== 'xong') this.ghi({ buoc: this.phien.buoc, su_kien: 'tai-lai', ghi_chu: `vi_tri=${this.phien.viTri}` });
		const baoLoi = (loai: string, tin: unknown) => {
			if (!this.phien || this.soLoiJs >= 20) return;
			this.soLoiJs++;
			this.ghi({ buoc: this.phien.buoc, su_kien: 'loi-js', ghi_chu: `${loai}: ${String(tin).slice(0, 300)}` });
		};
		window.addEventListener('error', (e) => baoLoi('error', e.message));
		window.addEventListener('unhandledrejection', (e) => baoLoi('promise', (e.reason as Error)?.message ?? e.reason));
		fetch(`${base}/cau-hinh.json`, { cache: 'no-cache' })
			.then((r) => (r.ok ? r.json() : {}))
			.then((c: { ghi_api?: string; dong_y_api?: string }) => {
				this.api = (import.meta.env.VITE_GHI_API as string | undefined) || c.ghi_api || '';
				this.apiDongY = (import.meta.env.VITE_DONG_Y_API as string | undefined) || c.dong_y_api || '';
				this.gui();
				this.guiKp();
				this.guiDongY();
			})
			.catch(() => {});
		window.addEventListener('online', () => {
			this.gui();
			this.guiKp();
			this.guiDongY();
		});
		this.hen = window.setInterval(() => {
			if (this.chuaGui) this.gui();
			if (this.kpChuaGui) this.guiKp();
			if (this.dongY.length) this.guiDongY();
		}, 20_000);
		void this.demLaiKp();
	}

	datMay(may: string) {
		this.may = may.trim().toUpperCase() || 'M1';
		viet(KHOA_MAY, this.may);
	}

	/** Bat dau mot nguoi moi. Ma sai -> tra ve loi. phuHuynhDaKy: nguoi huong dan da doi chieu danh sach GVCN. */
	batDau(maVao: string, phuHuynhDaKy = false): string | null {
		const m = docMa(maVao);
		if (!m) return /^\s*[Ff]/.test(maVao) ? 'Mã F là của đợt tháng 10, không dùng lại. Dùng mã P001, P002… (chạy thử: T001).' : 'Mã chưa đúng dạng. Ví dụ: P001, P012 (chạy thử dùng T001).';
		if (m.loai === 'P' && !phuHuynhDaKy) return 'Mã P (thật): đánh dấu "phụ huynh đã ký" sau khi đối chiếu danh sách GVCN.';
		const daCo = this.duLieu.some((x) => x.d.ma === m.ma && x.d.su_kien === 'bat-dau');
		if (daCo && m.loai === 'P') return `Mã ${m.ma} đã làm trên máy này rồi. Kiểm tra lại mã, hoặc vào trang Quản trị nếu cần làm lại.`;
		this.phien = { ...m, id: idNgauNhien(), may: this.may, buoc: DONG_Y_TREN_WEB ? 'dong-y' : 'huong-dan', viTri: 0, hetGio: null, batDau: Date.now() };
		viet(KHOA_PHIEN, this.phien);
		this.ghi({ buoc: 'bat-dau', su_kien: 'bat-dau', ghi_chu: navigator.userAgent.slice(0, 160) });
		const [l1, l2] = keHoach(m.nhom);
		this.ghi({
			buoc: 'bat-dau',
			su_kien: 'cau-hinh',
			ghi_chu: JSON.stringify({
				mo_hinh: MO_HINH,
				A: BO_TU.A,
				B: BO_TU.B,
				ke_hoach: [`${l1.bo}:${l1.dk}`, `${l2.bo}:${l2.dk}`],
				thoi_gian: THOI_GIAN,
				phu_huynh_da_ky: phuHuynhDaKy,
				// iPad (Safari bao "Macintosh" nhung co man hinh cam ung) / laptop / dien thoai — de kiem tra tuong tac may x dieu kien
				thiet_bi: loaiThietBi(),
				dong_y_tren_web: DONG_Y_TREN_WEB
			})
		});
		return null;
	}

	/** Luu phieu dong y (co ten) vao hang doi rieng; du lieu thuc nghiem chi ghi "da ky" + ma. */
	luuDongY(p: Omit<PhieuDongY, 'ma' | 'luc_ky'>) {
		if (!this.phien) return;
		const phieu: PhieuDongY = { ...p, ma: this.phien.ma, luc_ky: dinhDangGio(Date.now()) };
		this.dongY = [...this.dongY, phieu];
		viet(KHOA_DONG_Y, $state.snapshot(this.dongY));
		this.ghi({ buoc: 'dong-y', su_kien: 'dong-y', ghi_chu: `phieu=${p.phien_ban_phieu};y=${p.cac_y}` });
		void this.guiDongY();
	}

	/** Gui phieu dong y sang Apps Script RIENG (Sheet dong y). Gui xong -> xoa khoi may (ten khong o lai may). */
	async guiDongY() {
		if (!this.apiDongY || this.dangGuiDongY || !this.dongY.length || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
		this.dangGuiDongY = true;
		try {
			while (this.dongY.length) {
				const p = this.dongY[0];
				const r = await fetch(this.apiDongY, { method: 'POST', body: JSON.stringify({ dong_y: p }) });
				const j = (await r.json().catch(() => ({}))) as { ok?: boolean; loi?: string };
				if (!r.ok || !j.ok) throw new Error(j.loi || `HTTP ${r.status}`);
				this.dongY = this.dongY.slice(1);
				viet(KHOA_DONG_Y, $state.snapshot(this.dongY));
			}
			this.loiGuiDongY = null;
		} catch (e) {
			this.loiGuiDongY = String((e as Error)?.message ?? e);
		} finally {
			this.dangGuiDongY = false;
		}
	}

	/** Tai phieu dong y chua gui (JSON, CO TEN) — chi dung khi khong gui duoc len Sheet. */
	jsonDongY(): string {
		return JSON.stringify(this.dongY, null, 1);
	}

	sangBuoc(buoc: Buoc, { hetGio = null }: { hetGio?: number | null } = {}) {
		if (!this.phien) return;
		this.phien.buoc = buoc;
		this.phien.viTri = 0;
		this.phien.hetGio = hetGio;
		viet(KHOA_PHIEN, this.phien);
		this.ghi({ buoc, su_kien: 'vao-buoc' });
	}

	datViTri(k: number) {
		if (!this.phien) return;
		this.phien.viTri = k;
		viet(KHOA_PHIEN, this.phien);
	}

	datHetGio(ms: number) {
		if (!this.phien) return;
		this.phien.hetGio = ms;
		viet(KHOA_PHIEN, this.phien);
	}

	/** Ket thuc luot (nguoi tiep theo). lyDo != null -> ghi them dong "dung giua chung". */
	ketThuc(lyDo: string | null = null) {
		if (this.phien && lyDo) this.ghi({ buoc: this.phien.buoc, su_kien: 'dung-giua-chung', ghi_chu: lyDo });
		this.phien = null;
		viet(KHOA_PHIEN, null);
		this.gui();
	}

	/** Them mot dong; tu dien ma / nhom / may / phien / luc. Tra ve id cua dong. */
	ghi(d: Omit<Dong, 'id'>): string {
		const p = this.phien;
		const dong: Dong = {
			id: `${p?.id ?? 'x'}-${this.duLieu.length}-${idNgauNhien().slice(0, 4)}`,
			luc: dinhDangGio(Date.now()),
			ma: p?.ma ?? '',
			loai_ma: p?.loai ?? '',
			nhom: p ? `G${p.nhom}` : '',
			may: p?.may ?? this.may,
			phien: p?.id ?? '',
			phien_ban: PHIEN_BAN,
			...d
		};
		if (typeof dong.tu_i === 'number' && dong.tu === undefined) dong.tu = NHAN[dong.tu_i];
		if (typeof dong.chon_i === 'number' && dong.chon === undefined) dong.chon = dong.chon_i >= 0 ? NHAN[dong.chon_i] : 'Không biết';
		this.duLieu.push({ d: dong, gui: false });
		viet(KHOA_DU_LIEU, $state.snapshot(this.duLieu));
		clearTimeout(this.henGui);
		this.henGui = window.setTimeout(() => this.gui(), 1500);
		return dong.id;
	}
	private henGui = 0;

	/** W5: luu keypoint tho cua mot lan ky (gan voi dong idDong) roi gui khi co mang. Loi thi bo qua, khong chan thuc nghiem. */
	async ghiKp(idDong: string, khung: KhungTho[], tuI: number | null) {
		const p = this.phien;
		try {
			await luuKp({ id: idDong, ma: p?.ma ?? '', phien: p?.id ?? '', may: p?.may ?? this.may, luc: dinhDangGio(Date.now()), tu_i: tuI, du_lieu: maHoaKhung(khung), gui: 0 });
		} catch (e) {
			console.error('[thuc-nghiem] khong luu duoc keypoint:', e);
			return;
		}
		await this.demLaiKp();
		void this.guiKp();
	}

	async demLaiKp() {
		try {
			const d = await demKp();
			this.kpTong = d.tong;
			this.kpChuaGui = d.chuaGui;
		} catch (e) {
			console.error('[thuc-nghiem] khong dem duoc keypoint:', e);
		}
	}

	/** Gui keypoint chua gui, moi lan ky mot yeu cau (chia manh <= 40.000 ky tu). Loi thi giu lai, lan sau gui tiep. */
	async guiKp() {
		if (!this.api || this.dangGuiKp || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
		this.dangGuiKp = true;
		try {
			for (let vong = 0; vong < 100; vong++) {
				const [b] = await layChuaGui(1);
				if (!b) break;
				const manh = chiaManh(b.du_lieu);
				const kp = manh.map((du_lieu, phan) => ({ id: b.id, phan, tong: manh.length, ma: b.ma, phien: b.phien, may: b.may, luc: b.luc, tu_i: b.tu_i, du_lieu }));
				const r = await fetch(this.api, { method: 'POST', body: JSON.stringify({ kp }) });
				const j = (await r.json().catch(() => ({}))) as { ok?: boolean; loi?: string; them_kp?: number };
				if (!r.ok || !j.ok) throw new Error(j.loi || `HTTP ${r.status}`);
				// Apps Script cu (chua cap nhat) van tra ok nhung KHONG luu keypoint -> khong danh dau da gui
				if (typeof j.them_kp !== 'number') throw new Error('Apps Script chưa cập nhật bản nhận keypoint (W5)');
				await danhDauDaGui(b.id);
			}
			this.loiGuiKp = null;
		} catch (e) {
			this.loiGuiKp = String((e as Error)?.message ?? e);
		} finally {
			this.dangGuiKp = false;
			await this.demLaiKp();
		}
	}

	async donKpDaGui() {
		await donKpDaGui();
		await this.demLaiKp();
	}

	/** Gui cac dong chua gui (toi da 200 dong / lan). Loi thi giu lai, lan sau gui tiep. */
	async gui() {
		if (!this.api || this.dangGui || !this.chuaGui || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
		this.dangGui = true;
		const lo = this.duLieu.filter((m) => !m.gui).slice(0, 200);
		try {
			// text/plain: "simple request", Apps Script khong can preflight CORS
			const r = await fetch(this.api, { method: 'POST', body: JSON.stringify({ dong: lo.map((m) => m.d) }) });
			const j = (await r.json().catch(() => ({}))) as { ok?: boolean; loi?: string };
			if (!r.ok || !j.ok) throw new Error(j.loi || `HTTP ${r.status}`);
			const da = new Set(lo.map((m) => m.d.id));
			for (const m of this.duLieu) if (da.has(m.d.id)) m.gui = true;
			viet(KHOA_DU_LIEU, $state.snapshot(this.duLieu));
			this.loiGui = null;
		} catch (e) {
			this.loiGui = String((e as Error)?.message ?? e);
		} finally {
			this.dangGui = false;
		}
		if (this.chuaGui && !this.loiGui) this.gui();
	}

	csv(): string {
		return csv(this.duLieu.map((m) => m.d));
	}

	/** Xoa du lieu da GUI XONG khoi may (giu dong chua gui). */
	donDaGui() {
		this.duLieu = this.duLieu.filter((m) => !m.gui);
		viet(KHOA_DU_LIEU, $state.snapshot(this.duLieu));
	}

	huy() {
		clearInterval(this.hen);
	}
}

export const kho = new Kho();
