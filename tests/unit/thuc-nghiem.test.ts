import { describe, expect, it } from 'vitest';
import { BO_TU, CAP_NHAM, KE_HOACH, SO_DAP_AN } from '../../src/lib/thuc-nghiem/cau-hinh';
import { boCuaTu, COT, csv, dapAn, docMa, keHoach, ngauNhien, TAT_CA_TU, thuTuTu, tuDeNham } from '../../src/lib/thuc-nghiem/logic';
import chiMuc from '../../static/du-lieu/khung-mau/chi-muc.json';
import { NHAN } from '../../src/lib/loi/tu-vung';
import videoMau from '../../static/du-lieu/video-mau.json';

describe('ma va nhom', () => {
	it('doc ma linh hoat, chuan hoa P007; ma F cu va sai dang -> null', () => {
		expect(docMa(' p7 ')).toMatchObject({ ma: 'P007', loai: 'P', so: 7, nhom: 3 });
		expect(docMa('P07')?.ma).toBe('P007');
		expect(docMa('T01')).toMatchObject({ ma: 'T001', loai: 'T', nhom: 1 });
		expect(docMa('P123')?.ma).toBe('P123');
		for (const sai of ['', 'P', 'P0', 'X01', 'P1a', '01', 'P1000', 'F01', 'F007']) expect(docMa(sai)).toBeNull();
	});

	it('phat ma theo thu tu -> 4 nhom deu nhau (40 nguoi -> 10/nhom)', () => {
		const dem = [0, 0, 0, 0];
		for (let so = 1; so <= 40; so++) dem[docMa(`P${so}`)!.nhom - 1]++;
		expect(dem).toEqual([10, 10, 10, 10]);
	});

	it('can bang: moi bo co phan hoi o dung 2 nhom, moi dieu kien hoc truoc o dung 2 nhom', () => {
		const ds = ([1, 2, 3, 4] as const).map((g) => keHoach(g));
		for (const bo of ['A', 'B'] as const) {
			expect(ds.filter((k) => k.some((l) => l.bo === bo && l.dk === 'co-phan-hoi'))).toHaveLength(2);
		}
		expect(ds.filter((k) => k[0].dk === 'co-phan-hoi')).toHaveLength(2);
		expect(ds.filter((k) => k[0].bo === 'A')).toHaveLength(2);
		// moi nguoi hoc ca hai bo va ca hai dieu kien
		for (const k of ds) {
			expect(new Set(k.map((l) => l.bo)).size).toBe(2);
			expect(new Set(k.map((l) => l.dk)).size).toBe(2);
		}
		expect(Object.keys(KE_HOACH)).toHaveLength(4);
	});
});

describe('hai bo tu', () => {
	it('12 tu khac nhau, 6/bo, video da duyet p >= 0,90, khung mau kiem chung, khong trung PIISE / phan online', () => {
		const tat = [...BO_TU.A, ...BO_TU.B];
		expect(BO_TU.A).toHaveLength(6);
		expect(BO_TU.B).toHaveLength(6);
		expect(new Set(tat).size).toBe(12);
		const tep = videoMau as { tu: Record<string, { trang_thai: string; chinh?: { url: string; p: number } }> };
		const km = (chiMuc as { tu: Record<string, { kiem_chung?: boolean }> }).tu;
		for (const i of tat) {
			expect(tep.tu[String(i)]?.trang_thai, NHAN[i]).toBe('tot');
			expect(tep.tu[String(i)]?.chinh?.url).toMatch(/^https:/);
			expect(tep.tu[String(i)]?.chinh?.p, NHAN[i]).toBeGreaterThanOrEqual(0.9);
			expect(km[String(i)]?.kiem_chung, NHAN[i]).toBe(true);
		}
		const PIISE = ['Con bò', 'Con rùa', 'Giám đốc', 'Mũ', 'Ngân hàng', 'Quả cam', 'Siêu thị', 'Trứng'];
		for (const tu of ['Mẹ', 'Sách', 'Đọc', ...PIISE]) expect(tat.map((i) => NHAN[i])).not.toContain(tu);
		expect(boCuaTu(BO_TU.A[0])).toBe('A');
		expect(boCuaTu(BO_TU.B[5])).toBe('B');
		expect(boCuaTu(0)).toBeNull();
		expect(NHAN[344]).toBe('Tỉnh');
		expect(NHAN[145]).toBe('Khám bệnh');
		expect(tat.map((i) => NHAN[i])).not.toContain('Trà'); // khung mau hang 2 voi mo hinh web
	});

	it('moi bo 3 tu hai tay + 3 tu mot tay; cap de nham (neu co) cung mot bo', () => {
		const HAI = new Set([6, 47, 162, 30, 344, 359]);
		for (const bo of ['A', 'B'] as const) expect(BO_TU[bo].filter((i) => HAI.has(i))).toHaveLength(3);
		for (const [a, b] of CAP_NHAM) expect(boCuaTu(a)).toBe(boCuaTu(b));
		expect(tuDeNham(67)).toEqual([]);
	});
});

describe('tron co hat giong', () => {
	it('cung ma -> cung thu tu; bai truoc va bai sau khac thu tu', () => {
		expect(thuTuTu('F01', 'truoc')).toEqual(thuTuTu('F01', 'truoc'));
		expect(thuTuTu('F01', 'truoc')).not.toEqual(thuTuTu('F01', 'sau'));
		expect([...thuTuTu('P005', 'sau')].sort()).toEqual([...TAT_CA_TU].sort());
		const r = ngauNhien('x');
		const a = Array.from({ length: 1000 }, r);
		expect(Math.min(...a)).toBeGreaterThanOrEqual(0);
		expect(Math.max(...a)).toBeLessThan(1);
	});

	it('6 dap an: co tu dung + 1 tu de nham (neu co), khong trung, deu trong 12 tu; vi tri dap an dung thay doi', () => {
		const viTri = new Set<number>();
		for (const ma of ['P001', 'P002', 'P003', 'P004', 'P005', 'P006']) {
			for (const tu of TAT_CA_TU) {
				const d = dapAn(ma, 'truoc', tu);
				expect(d).toHaveLength(SO_DAP_AN);
				expect(new Set(d).size).toBe(SO_DAP_AN);
				expect(d).toContain(tu);
				expect(d.every((x) => TAT_CA_TU.includes(x))).toBe(true);
				const nham = tuDeNham(tu);
				if (nham.length) expect(d.some((x) => nham.includes(x))).toBe(true);
				viTri.add(d.indexOf(tu));
				expect(dapAn(ma, 'truoc', tu)).toEqual(d); // co hat giong -> on dinh khi F5
			}
		}
		expect(viTri.size).toBe(SO_DAP_AN);
	});
});

describe('CSV', () => {
	it('co BOM, dau dong la ten cot, thoat dau phay / ngoac kep', () => {
		const s = csv([{ id: 'a', ma: 'P001', ghi_chu: 'x, "y"', dung: true }]);
		expect(s.startsWith('﻿id,')).toBe(true);
		const [dau, dong] = s.slice(1).trim().split('\r\n');
		expect(dau.split(',')).toEqual(['id', ...COT]);
		expect(dong).toContain('"x, ""y"""');
		expect(dong.split(',')[COT.indexOf('dung') + 1]).toBe('1');
	});

	it('cot TN2 them o cuoi (Sheet cu khong lech cot)', () => {
		expect(COT.slice(-4)).toEqual(['tre_ms', 'tre_bo_phan_ms', 'thay_tay', 'phien_ban']);
		expect(COT.indexOf('ghi_chu')).toBe(COT.length - 5);
	});
});
