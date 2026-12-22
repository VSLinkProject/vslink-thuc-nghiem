// Chay tron mot luot thuc nghiem TN2 bang "nguoi que" gia lap (?gia-lap=1) va buoc hoc rut gon
// (?nhanh=1): nhap ma -> ky phieu dong y -> huong dan -> bai truoc -> hoc co / khong phan hoi ->
// cau hoi -> nghi -> bai sau -> ky lai -> UMUX-Lite -> xong; kiem tra du lieu ghi lai, phieu dong
// y di hang doi rieng (ten khong vao du lieu) va CSV o trang quan tri.
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { anh, chuanBi } from './chung';

type Dong = Record<string, unknown>;
const duLieu = (page: Page) =>
	page.evaluate(() => (JSON.parse(localStorage.getItem('vslink-tn-du-lieu') ?? '[]') as { d: Dong }[]).map((m) => m.d));

type BanGhiKp = { id: string; du_lieu: string; gui: number };
/** Doc toan bo keypoint W5 trong IndexedDB cua trang. */
const docKp = (page: Page) =>
	page.evaluate(
		() =>
			new Promise<BanGhiKp[]>((xong, loi) => {
				const r = indexedDB.open('vslink-tn', 1);
				r.onsuccess = () => {
					const g = r.result.transaction('kp').objectStore('kp').getAll();
					g.onsuccess = () => xong(g.result as BanGhiKp[]);
					g.onerror = () => loi(g.error);
				};
				r.onerror = () => loi(r.error);
			})
	);

async function lamBaiNhanDien(page: Page, tu: number) {
	for (let k = tu; k <= 12; k++) {
		await expect(page.getByTestId('dem-cau')).toHaveText(`Câu ${k}/12`);
		await expect(page.getByTestId('video-nhan-dien')).toHaveAttribute('src', /\.(mp4|webm)/);
		await expect(page.locator('.dap-an')).toHaveCount(7); // 6 dap an + "Minh khong biet"
		await page.locator('.dap-an').first().click();
		await page.getByRole('button', { name: k === 12 ? 'Xong phần này' : 'Câu tiếp' }).click();
	}
}

/** Ky phieu dong y tren may: tick 3 y, dien ten / lop / nam sinh, ve chu ky bang chuot. */
async function kyDongY(page: Page, ten = 'Nguyễn Văn Thử') {
	await expect(page.getByTestId('man-dong-y')).toBeVisible();
	await expect(page.getByTestId('ky-dong-y')).toBeDisabled();
	for (const t of await page.getByTestId('tick-dong-y').all()) await t.check();
	await page.getByTestId('o-ho-ten').fill(ten);
	await page.getByTestId('o-lop').fill('11 Toán');
	await page.getByTestId('o-nam-sinh').fill('2010');
	await expect(page.getByTestId('ky-dong-y')).toBeDisabled(); // chua ky
	await page.getByTestId('o-chu-ky').scrollIntoViewIfNeeded();
	const o = (await page.getByTestId('o-chu-ky').boundingBox())!;
	await page.mouse.move(o.x + 30, o.y + 100);
	await page.mouse.down();
	for (let k = 1; k <= 12; k++) await page.mouse.move(o.x + 30 + k * 18, o.y + 100 + (k % 2 ? -30 : 20));
	await page.mouse.up();
	await page.getByTestId('ky-dong-y').click();
}

async function traLoiCauHoi(page: Page) {
	// ban nhanh: het THOI_GIAN_NHANH.hoc = 45 s -> KHONG tu chuyen, chi mo nut; bam 2 lan de sang
	await expect(page.getByTestId('het-gio')).toBeVisible({ timeout: 70_000 });
	await page.waitForTimeout(1500);
	await expect(page.getByRole('heading', { name: 'Bạn thấy phần học vừa rồi thế nào?' })).toHaveCount(0);
	await page.getByTestId('xong-som').click();
	await page.getByTestId('xong-som').click();
	await expect(page.getByRole('heading', { name: 'Bạn thấy phần học vừa rồi thế nào?' })).toBeVisible();
	for (const fs of await page.locator('fieldset').all()) await fs.locator('label').nth(4).click();
	await page.getByRole('button', { name: 'Tiếp tục' }).click();
}

test('mot luot day du (G1: bo A co phan hoi truoc, bo B khong phan hoi sau)', async ({ page }, info) => {
	test.skip(info.project.name === 'dien-thoai', 'thuc nghiem chay tren laptop');
	test.setTimeout(540_000);
	const loi = await chuanBi(page);
	await page.goto('?gia-lap=1&nhanh=1');

	// ma sai -> bao loi; ma F cu -> bao loi rieng; ma dung -> ky phieu dong y
	await page.getByTestId('o-ma').fill('X9');
	await page.getByTestId('bat-dau').click();
	await expect(page.getByRole('alert')).toContainText('Mã chưa đúng dạng');
	await page.getByTestId('o-ma').fill('F01');
	await page.getByTestId('bat-dau').click();
	await expect(page.getByRole('alert')).toContainText('Mã F là của đợt tháng 10');
	await page.getByTestId('o-ma').fill('t1');
	await page.getByTestId('o-may').fill('m3');
	await expect(page.getByTestId('phu-huynh')).toHaveCount(0); // ma T khong can
	await anh(page, info, 'tn-bat-dau');
	await page.getByTestId('bat-dau').click();
	await anh(page, info, 'tn-dong-y');
	await kyDongY(page);

	await expect(page.getByTestId('tap-ok')).toBeVisible({ timeout: 30_000 });
	await anh(page, info, 'tn-huong-dan');
	await page.getByTestId('xong-huong-dan').click();

	await lamBaiNhanDien(page, 1);
	await expect(page.getByText('Phần học 1/2 · Có Mèo chấm')).toBeVisible();
	const o = page.getByTestId('o-phan-hoi');
	await expect(o).toHaveAttribute('data-dieu-kien', 'co-phan-hoi');
	await expect(page.getByTestId('tab-tu')).toHaveText(['Buổi tối', 'Chậm chạp', 'Làm bài tập', 'Cái kéo', 'Khám bệnh', 'Điện thoại']);
	await expect(page.getByTestId('ket-luan')).toBeVisible({ timeout: 30_000 });
	await expect(page.getByTestId('xem-lai')).toBeVisible({ timeout: 15_000 }); // sau khi xet xong bo phan
	await page.getByTestId('xem-lai').click();
	await anh(page, info, 'tn-hoc-co-phan-hoi');
	await traLoiCauHoi(page);

	await expect(page.getByText('Phần học 2/2 · Tự tập theo video')).toBeVisible();
	await expect(o).toHaveAttribute('data-dieu-kien', 'khong-phan-hoi');
	await expect(page.getByTestId('tab-tu')).toHaveText(['Bắt buộc', 'Tỉnh', 'Xe máy', 'Chú', 'Con vịt', 'Trung Quốc']);
	await expect(page.getByTestId('tu-tap')).toContainText('Đã tập', { timeout: 30_000 });
	await expect(page.getByTestId('ket-luan')).toHaveCount(0);
	await expect(page.getByText('Mèo')).toHaveCount(0);
	await expect(page.getByTestId('xem-lai')).toHaveCount(0);
	await anh(page, info, 'tn-hoc-khong-phan-hoi');
	await traLoiCauHoi(page);

	// nghi (ban nhanh 3 s) -> tu sang bai sau
	await expect(page.getByTestId('man-nghi')).toBeVisible();
	await anh(page, info, 'tn-nghi');

	// bai sau: lam 2 cau, tai lai -> van o cau 3
	for (let k = 1; k <= 2; k++) {
		await expect(page.getByTestId('dem-cau')).toHaveText(`Câu ${k}/12`);
		await page.locator('.dap-an').last().click(); // "Minh khong biet"
		await page.getByRole('button', { name: 'Câu tiếp' }).click();
	}
	await page.reload();
	await lamBaiNhanDien(page, 3);

	// ky lai 12 tu, khong xem mau, khong cham ra man hinh
	await expect(page.getByTestId('tu-ky-lai')).toBeVisible();
	await anh(page, info, 'tn-ky-lai');

	// UMUX-Lite (2 cau) + cau mo
	await expect(page.getByRole('heading', { name: 'Bạn thấy web học có Mèo chấm thế nào?' })).toBeVisible({ timeout: 300_000 });
	await expect(page.locator('fieldset')).toHaveCount(2);
	for (const fs of await page.locator('fieldset').all()) await fs.locator('label').nth(5).click();
	await page.getByTestId('cau-mo').fill('Thêm video chậm hơn');
	await anh(page, info, 'tn-danh-gia');
	await page.getByRole('button', { name: 'Tiếp tục' }).click();
	await expect(page.getByTestId('man-xong')).toBeVisible();
	await anh(page, info, 'tn-xong');

	const ds = await duLieu(page);
	const dem = (sk: string) => ds.filter((d) => d.su_kien === sk).length;
	expect(ds.every((d) => d.ma === 'T001' && d.nhom === 'G1' && d.may === 'M3' && d.loai_ma === 'T' && d.phien_ban === 'TN2 · bản 9')).toBe(true);
	// ten / lop / chu ky KHONG nam trong du lieu thuc nghiem
	expect(JSON.stringify(ds)).not.toMatch(/Nguyễn Văn Thử|11 Toán|data:image/);
	expect(dem('dong-y')).toBe(1);
	expect(dem('cau-hinh')).toBe(1);
	expect(JSON.parse(ds.find((d) => d.su_kien === 'cau-hinh')!.ghi_chu as string)).toMatchObject({ ke_hoach: ['A:co-phan-hoi', 'B:khong-phan-hoi'], thiet_bi: 'laptop' });
	expect(dem('nhan-dien')).toBe(24);
	expect(ds.filter((d) => d.su_kien === 'nhan-dien' && d.buoc === 'sau' && d.chon === 'Không biết')).toHaveLength(2);
	expect(dem('cau-hoi')).toBe(6);
	expect(dem('het-nghi')).toBe(1);
	expect(dem('tai-lai')).toBeGreaterThanOrEqual(1);
	expect(dem('ky-lai') + dem('bo-qua')).toBe(12);
	expect(dem('tong-ket-tu')).toBe(12);
	expect(dem('umux-lite')).toBe(2);
	expect(ds.find((d) => d.su_kien === 'gop-y')?.ghi_chu).toBe('Thêm video chậm hơn');
	expect(dem('ket-thuc')).toBe(1);
	const ky = ds.filter((d) => d.su_kien === 'ky');
	expect(ky.some((d) => d.dieu_kien === 'co-phan-hoi' && d.bo === 'A')).toBe(true);
	expect(ky.some((d) => d.dieu_kien === 'khong-phan-hoi' && d.bo === 'B')).toBe(true);
	expect(ky.every((d) => typeof d.hang === 'number' && typeof d.p === 'number')).toBe(true);
	// do tre + ty le thay tay cho moi lan ky; tre_bo_phan_ms chi co o dieu kien co phan hoi
	expect(ky.every((d) => typeof d.tre_ms === 'number' && (d.tre_ms as number) >= 0 && typeof d.thay_tay === 'number')).toBe(true);
	expect(ky.filter((d) => d.dieu_kien === 'co-phan-hoi').every((d) => typeof d.tre_bo_phan_ms === 'number' && (d.tre_bo_phan_ms as number) >= (d.tre_ms as number))).toBe(true);
	expect(ky.filter((d) => d.dieu_kien === 'khong-phan-hoi').every((d) => d.tre_bo_phan_ms === undefined)).toBe(true);

	// phieu dong y: nam o hang doi RIENG (chua cau hinh dong_y_api -> con trong may)
	const phieu = await page.evaluate(() => JSON.parse(localStorage.getItem('vslink-tn-dong-y') ?? '[]') as Record<string, string>[]);
	expect(phieu).toHaveLength(1);
	expect(phieu[0]).toMatchObject({ ma: 'T001', ho_ten: 'Nguyễn Văn Thử', lop: '11 Toán', nam_sinh: '2010', cac_y: '111' });
	expect(phieu[0].chu_ky).toMatch(/^data:image\/png;base64,/);
	expect(phieu[0].noi_dung).toContain('Tên dự án');
	const kyLai = ds.filter((d) => d.su_kien === 'ky-lai');
	expect(new Set(kyLai.map((d) => d.tu_i)).size).toBe(kyLai.length); // moi tu 1 lan

	// W5: moi lan ky ("ky", "ky-lai") co keypoint tho trong IndexedDB, cung id voi dong du lieu
	const kp = await docKp(page);
	expect(kp.map((b) => b.id).sort()).toEqual([...ky, ...kyLai].map((d) => d.id as string).sort());
	expect(kp.every((b) => b.gui === 0 && /^[A-Za-z0-9+/=]+$/.test(b.du_lieu) && b.du_lieu.startsWith('VksB'))).toBe(true);

	// nguoi tiep theo -> ve man hinh nhap ma; ma T dung lai duoc
	await page.getByTestId('nguoi-tiep').click();
	await expect(page.getByTestId('o-ma')).toBeVisible();

	// quan tri: tai CSV co du so dong
	await page.goto('quan-tri/');
	await expect(page.getByTestId('chua-gui')).toHaveText(String(ds.length)); // chua cau hinh Sheet
	await expect(page.getByTestId('kp-chua-gui')).toHaveText(String(kp.length));
	const [taiKp] = await Promise.all([page.waitForEvent('download'), page.getByTestId('tai-kp').click()]);
	expect(JSON.parse(await readFile((await taiKp.path())!, 'utf8'))).toHaveLength(kp.length);
	const [tai] = await Promise.all([page.waitForEvent('download'), page.getByTestId('tai-csv').click()]);
	const noiDung = await readFile((await tai.path())!, 'utf8');
	expect(noiDung.trim().split('\r\n')).toHaveLength(ds.length + 1);
	await expect(page.getByTestId('dong-y-chua-gui')).toHaveText('1');
	await anh(page, info, 'tn-quan-tri');
	expect(loi).toEqual([]);
});

test('ma P: phai danh dau phu huynh da ky; da lam tren may nay thi khong cho lam lai; nhom theo ma', async ({ page }, info) => {
	test.skip(info.project.name === 'dien-thoai', 'thuc nghiem chay tren laptop');
	const loi = await chuanBi(page);
	await page.goto('?gia-lap=1');
	await page.evaluate(() =>
		localStorage.setItem(
			'vslink-tn-du-lieu',
			JSON.stringify([{ d: { id: 'x', ma: 'P002', su_kien: 'bat-dau' }, gui: false }])
		)
	);
	await page.reload();
	await page.getByTestId('o-ma').fill('P2');
	await expect(page.getByTestId('bat-dau')).toBeDisabled(); // chua danh dau phu huynh
	await page.getByTestId('phu-huynh').check();
	await page.getByTestId('bat-dau').click();
	await expect(page.getByRole('alert')).toContainText('đã làm trên máy này');
	await page.getByTestId('o-ma').fill('P06');
	await page.getByTestId('bat-dau').click();
	await kyDongY(page, 'Trần Thị Thử');
	await expect(page.getByTestId('xong-huong-dan')).toBeVisible();
	await expect(page.getByTestId('tap-ok')).toBeVisible({ timeout: 30_000 }); // cho tai xong roi moi roi trang
	const ds = await duLieu(page);
	expect(JSON.parse(ds.find((d) => d.su_kien === 'cau-hinh' && d.ma === 'P006')!.ghi_chu as string).phu_huynh_da_ky).toBe(true);
	await page.goto('quan-tri/');
	await expect(page.getByText('Mã P006 · Nhóm G2')).toBeVisible();
	await expect(page.getByText('Học trước: bộ A (khong-phan-hoi) · Học sau: bộ B (co-phan-hoi)')).toBeVisible();
	expect(loi).toEqual([]);
});

test('gui Google Sheet: loi thi giu lai, lan sau gui tiep, khong mat dong', async ({ page }, info) => {
	test.skip(info.project.name === 'dien-thoai', 'thuc nghiem chay tren laptop');
	const loi = await chuanBi(page);
	const API = 'https://script.google.com/macros/s/gia-lap/exec';
	await page.route('**/cau-hinh.json', (r) => r.fulfill({ json: { meo_api: '', ghi_api: API } }));
	let hong = true;
	const nhan: { id: string; ma: string }[] = [];
	await page.route(API, async (r) => {
		if (hong) return r.fulfill({ status: 500, json: { ok: false, loi: 'Sheet tam loi' } });
		const body = JSON.parse(r.request().postData() ?? '{}') as { dong: { id: string; ma: string }[] };
		nhan.push(...body.dong);
		return r.fulfill({ json: { ok: true, them: body.dong.length } });
	});
	await page.goto('?gia-lap=1');
	await page.getByTestId('o-ma').fill('T05');
	await page.getByTestId('bat-dau').click();
	await expect(page.getByTestId('man-dong-y')).toBeVisible();
	await page.goto('quan-tri/');
	await expect(page.getByText('Lỗi gửi gần nhất: Sheet tam loi')).toBeVisible();
	const conLai = Number(await page.getByTestId('chua-gui').textContent());
	expect(conLai).toBeGreaterThanOrEqual(2); // bat-dau, cau-hinh (+ tai-lai)
	hong = false;
	await page.getByRole('button', { name: 'Gửi ngay' }).click();
	await expect(page.getByTestId('chua-gui')).toHaveText('0');
	expect(nhan).toHaveLength(conLai);
	expect(new Set(nhan.map((d) => d.id)).size).toBe(conLai);
	expect(nhan.every((d) => d.ma === 'T005')).toBe(true);
	expect(loi.filter((x) => !/500/.test(x))).toEqual([]);
});

test('W5 keypoint: Apps Script cu thi KHONG danh dau da gui; ban moi nhan manh b64 va danh dau', async ({ page }, info) => {
	test.skip(info.project.name === 'dien-thoai', 'thuc nghiem chay tren laptop');
	const loi = await chuanBi(page);
	const API = 'https://script.google.com/macros/s/gia-lap/exec';
	await page.route('**/cau-hinh.json', (r) => r.fulfill({ json: { meo_api: '', ghi_api: API } }));
	let banMoi = false;
	const manh: { id: string; phan: number; tong: number; du_lieu: string }[] = [];
	await page.route(API, async (r) => {
		const body = JSON.parse(r.request().postData() ?? '{}') as { dong?: unknown[]; kp?: typeof manh };
		if (!banMoi) return r.fulfill({ json: { ok: true, them: body.dong?.length ?? 0 } }); // Code.gs cu
		manh.push(...(body.kp ?? []));
		return r.fulfill({ json: { ok: true, them: body.dong?.length ?? 0, them_kp: body.kp?.length ?? 0 } });
	});
	await page.goto('quan-tri/'); // tao IndexedDB
	await expect(page.getByTestId('kp-chua-gui')).toHaveText('0');
	// mot lan ky gia: 200 khung -> 60.808 byte -> 81.080 ky tu base64 -> 3 manh
	await page.evaluate(async () => {
		const n = 200;
		const b = new Uint8Array(8 + n * 304);
		b.set([86, 75, 1, 75]);
		new DataView(b.buffer).setUint32(4, n, true);
		let s = '';
		for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
		await new Promise<void>((xong) => {
			const r = indexedDB.open('vslink-tn', 1);
			r.onsuccess = () => {
				const tx = r.result.transaction('kp', 'readwrite');
				tx.objectStore('kp').put({ id: 'p1-5-abcd', ma: 'T01', phien: 'p1', may: 'M1', luc: '', tu_i: 3, du_lieu: btoa(s), gui: 0 });
				tx.oncomplete = () => xong();
			};
		});
	});
	await page.reload();
	// mo trang la tu gui: Code.gs cu -> bao loi, KHONG danh dau da gui
	await expect(page.getByText('Apps Script chưa cập nhật bản nhận keypoint')).toBeVisible();
	await expect(page.getByTestId('kp-chua-gui')).toHaveText('1');
	banMoi = true;
	await page.getByRole('button', { name: 'Gửi keypoint' }).click();
	await expect(page.getByTestId('kp-chua-gui')).toHaveText('0');
	expect(manh.map((m) => [m.id, m.phan, m.tong])).toEqual([
		['p1-5-abcd', 0, 3],
		['p1-5-abcd', 1, 3],
		['p1-5-abcd', 2, 3]
	]);
	expect(manh.every((m) => m.du_lieu.startsWith('b64:') && m.du_lieu.length <= 40_004)).toBe(true);
	expect(loi).toEqual([]);
});


test('phieu dong y gui sang Sheet dong y RIENG; gui xong thi ten khong con trong may; Sheet du lieu khong thay ten', async ({ page }, info) => {
	test.skip(info.project.name === 'dien-thoai', 'thuc nghiem chay tren laptop');
	const loi = await chuanBi(page);
	const API = 'https://script.google.com/macros/s/du-lieu/exec';
	const API_DY = 'https://script.google.com/macros/s/dong-y/exec';
	await page.route('**/cau-hinh.json', (r) => r.fulfill({ json: { meo_api: '', ghi_api: API, dong_y_api: API_DY } }));
	const nhanDuLieu: string[] = [];
	const nhanPhieu: Record<string, string>[] = [];
	await page.route(API, async (r) => {
		const body = r.request().postData() ?? '{}';
		nhanDuLieu.push(body);
		const j = JSON.parse(body) as { dong?: unknown[]; kp?: unknown[] };
		return r.fulfill({ json: { ok: true, them: j.dong?.length ?? 0, them_kp: j.kp?.length ?? 0 } });
	});
	await page.route(API_DY, async (r) => {
		nhanPhieu.push((JSON.parse(r.request().postData() ?? '{}') as { dong_y: Record<string, string> }).dong_y);
		return r.fulfill({ json: { ok: true, file_pdf: 'https://drive.google.com/x' } });
	});
	await page.goto('?gia-lap=1');
	await page.getByTestId('o-ma').fill('T7');
	await page.getByTestId('bat-dau').click();
	await kyDongY(page, 'Lê Văn Riêng');
	await expect(page.getByTestId('xong-huong-dan')).toBeVisible();
	await expect.poll(() => nhanPhieu.length).toBe(1);
	expect(nhanPhieu[0]).toMatchObject({ ma: 'T007', ho_ten: 'Lê Văn Riêng', phien_ban_phieu: 'IVd-TN2-1' });
	await expect.poll(() => page.evaluate(() => localStorage.getItem('vslink-tn-dong-y'))).toBe('[]');
	await expect.poll(() => nhanDuLieu.some((b) => b.includes('"su_kien":"dong-y"'))).toBe(true);
	expect(nhanDuLieu.join('')).not.toMatch(/Lê Văn Riêng|data:image/);
	expect(loi).toEqual([]);
});

test('quan tri: cham lai khung mau bang mo hinh dang chay -> 15 tu deu hang 1', async ({ page }, info) => {
	test.skip(info.project.name === 'dien-thoai', 'thuc nghiem chay tren laptop');
	test.setTimeout(180_000);
	const loi = await chuanBi(page);
	await page.goto('quan-tri/');
	await page.getByTestId('cham-lai-mau').click();
	await expect(page.locator('.bang-cham tr', { hasText: 'Tỉnh' })).toContainText('hạng 1', { timeout: 150_000 });
	await expect(page.locator('.bang-cham td', { hasText: /hạng [2-9]/ })).toHaveCount(0, { timeout: 150_000 });
	await expect(page.getByTestId('cham-lai-mau')).toBeEnabled({ timeout: 150_000 });
	await anh(page, info, 'tn-cham-lai-mau', { cuonToi: page.getByTestId('cham-lai-mau') });
	expect(loi).toEqual([]);
});
