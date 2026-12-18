// CAU HINH THUC NGHIEM TN2 (12/2026) — nhom chi can sua tep nay.
//
// Hai bo tu A / B, moi bo 6 tu, chon bang script (scripts/chon-tu/chon_tu.py, chot 18/12/2026) theo luat D3:
//   1. video QIPEDC "tot", mo hinh nhan dung video mau voi p >= 0,90; khung xuong mau da kiem chung
//   2. top-1 tren test VSL400 >= 85% (ca video va cat kieu web)
//   3. moi bo 2 cap de nham (ma tran nham lan cua mo hinh B1, 3 seed); khong cap nao nham cheo 2 bo
//   4. hai bo cung thanh phan: 4 tu hai tay + 2 tu mot tay (41 ung vien chi co cap de nham la tu hai tay)
//   5. can bang thoi luong ky va do chinh xac; khong dung 8 tu PIISE, khong trung Me / Sach / Doc
//
// | Bo | Tu (chi so)        | Tay | top-1 web | Giay | p video |
// | A  | Tàu hỏa (338)      | 2   | 0,88      | 3,08 | 0,946   |  cap: Tàu hỏa ↔ Tỉnh
// | A  | Tỉnh (344)         | 2   | 0,93      | 2,28 | 0,971   |
// | A  | Xe máy (359)       | 2   | 0,95      | 2,76 | 0,944   |  cap: Xe máy ↔ Xe đạp
// | A  | Xe đạp (361)       | 2   | 1,00      | 2,80 | 0,921   |
// | A  | Con vịt (67)       | 1   | 1,00      | 2,52 | 0,936   |
// | A  | Cái kéo (74)       | 1   | 0,94      | 2,32 | 0,919   |
// | B  | Sữa (285)          | 2   | 0,96      | 2,92 | 0,948   |  cap: Sữa ↔ Trà
// | B  | Trà (330)          | 2   | 0,96      | 2,80 | 0,950   |  cap: Trà ↔ Nồi cơm điện, Trà ↔ Quả dừa
// | B  | Nồi cơm điện (249) | 2   | 0,92      | 2,84 | 0,928   |
// | B  | Quả dừa (262)      | 2   | 0,96      | 2,04 | 0,944   |
// | B  | Ông nội (377)      | 1   | 0,92      | 2,80 | 0,914   |
// | B  | Điện thoại (382)   | 1   | 1,00      | 2,36 | 0,964   |
// Du phong (1 tay): Khám bệnh (145), Chú, Cao (đồ vật). Luat thay: ghi trong ke hoach truoc khi thu.

/** Tang moi lan sua web: hien o goc tren de biet web da cap nhat chua. */
export const PHIEN_BAN = 'TN2 · bản 7';
/** Ghi vao dong "cau-hinh" dau moi luot de biet du lieu chay voi bo tu / mo hinh nao. */
export const MO_HINH = 'vsl400.onnx (A2M, web chính 92a107f)';

export type MaBo = 'A' | 'B';
export type DieuKien = 'co-phan-hoi' | 'khong-phan-hoi';
export type Nhom = 1 | 2 | 3 | 4;

export const BO_TU: Record<MaBo, number[]> = {
	A: [338, 344, 359, 361, 67, 74],
	B: [285, 330, 249, 262, 377, 382]
};

/** Cap de nham (dung lam dap an gay nhieu o bai nhan biet). Tu khong co cap -> chon ngau nhien trong 12 tu. */
export const CAP_NHAM: [number, number][] = [
	[338, 344],
	[359, 361],
	[285, 330],
	[330, 249],
	[330, 262]
];

/** G1..G4: [bo hoc truoc, dieu kien truoc], [bo hoc sau, dieu kien sau]. */
export const KE_HOACH: Record<Nhom, [{ bo: MaBo; dk: DieuKien }, { bo: MaBo; dk: DieuKien }]> = {
	1: [{ bo: 'A', dk: 'co-phan-hoi' }, { bo: 'B', dk: 'khong-phan-hoi' }],
	2: [{ bo: 'A', dk: 'khong-phan-hoi' }, { bo: 'B', dk: 'co-phan-hoi' }],
	3: [{ bo: 'B', dk: 'co-phan-hoi' }, { bo: 'A', dk: 'khong-phan-hoi' }],
	4: [{ bo: 'B', dk: 'khong-phan-hoi' }, { bo: 'A', dk: 'co-phan-hoi' }]
};

/**
 * Thoi gian (giay). hoc = toi da moi bo (het gio tu chuyen); som = sau bao lau thi duoc bam
 * "Minh hoc xong roi" (va phai da ky thu ca 6 tu it nhat 1 lan). Thoi gian hoc that cua tung
 * nguoi duoc ghi (su_kien ket-thuc-hoc) va dua vao phan tich. nghi = buoc nghi truoc bai sau.
 * ?nhanh=1 tren URL -> rut con vai giay de nhom chay thu.
 */
export const THOI_GIAN = { hoc: 300, som: 120, nghi: 120 } as const;
export const THOI_GIAN_NHANH = { hoc: 45, som: 3, nghi: 3 } as const;

/** So dap an (khong ke "Minh khong biet") o bai nhan biet: tu dung + tu de nham + cac tu khac. */
export const SO_DAP_AN = 6;

/** Bai sau: so lan ky duoc tinh cho moi tu (lan bi bo vi qua ngan / khong thay tay khong tinh). */
export const SO_LAN_KY_LAI = 1;
/** Bai sau: qua so giay nay chua ky duoc -> hien nut "Bỏ qua từ này". */
export const CHO_BO_QUA_GIAY = 30;

export type Cau = { cau: string; giai_thich: string };

/** 3 cau sau moi bo (thang 1–7). cau = noi dung ghi vao du lieu; giai_thich = dong nho giup hieu cau. */
export const CAU_HOI: Cau[] = [
	{ cau: 'Mình thấy thích khi học bộ từ này.', giai_thich: 'Phần học vừa rồi có vui, có làm bạn muốn học tiếp không?' },
	{
		cau: 'Cách học vừa rồi giúp mình biết cần sửa chỗ nào.',
		giai_thich: 'Trong lúc học, bạn có biết mình đang ký sai ở đâu (tay, vị trí, động tác) để sửa không?'
	},
	{
		cau: 'Mình tự tin sẽ ký đúng các từ vừa học.',
		giai_thich: 'Nếu bây giờ phải ký lại 6 từ này mà không xem video mẫu, bạn tự tin đến đâu?'
	}
];

/** UMUX-Lite (Lewis, Utesch & Maher, 2013): 2 cau thang 1–7, hoi o cuoi buoi ve phan co Meo cham. */
export const UMUX_LITE: Cau[] = [
	{
		cau: 'Các chức năng của web đáp ứng được việc mình cần khi học ký hiệu.',
		giai_thich: 'Nghĩ về phần học có Mèo chấm: web có giúp được đúng việc bạn cần không?'
	},
	{ cau: 'Web này dễ sử dụng.', giai_thich: 'Nghĩ về phần học có Mèo chấm: bạn có thấy dễ dùng không?' }
];
export const CAU_MO = 'Bạn muốn góp ý gì để web giúp học ký hiệu tốt hơn? (không bắt buộc)';

export const NHAN_THANG = { 1: 'Hoàn toàn không đồng ý', 4: 'Phân vân', 7: 'Hoàn toàn đồng ý' } as const;

// ---- Phieu dong y (theo mau IVd, Cong van 7292). Nhom DIEN cac cho "…" truoc khi thu. ----
// DONG_Y_TREN_WEB = false -> bo qua man hinh ky tren may (dung phieu giay / danh sach GVCN).
export const DONG_Y_TREN_WEB = true;
export const PHIEU_DONG_Y = {
	phien_ban: 'IVd-TN2-1',
	ten_du_an: 'VSLink: hệ thống học ngôn ngữ ký hiệu Việt Nam có phản hồi tự động',
	hoc_sinh: 'Phạm Phương Thảo, Nguyễn Hữu Thịnh',
	muc_tieu:
		'Tìm hiểu xem học ký hiệu với phản hồi tự động (máy chấm và chỉ ra phần ký lệch) có giúp người mới học ký đúng hơn so với chỉ xem video mẫu hay không.',
	viec_can_lam: [
		'Làm một buổi khoảng 30 phút trên máy của nhóm: xem video, học 12 từ ký hiệu, ký trước camera và trả lời vài câu hỏi ngắn.',
		'Web ghi lại toạ độ các điểm khớp tay và người (khung xương) khi bạn ký, cùng câu trả lời của bạn.'
	],
	thoi_gian: 'từ ngày …/…/2026 đến ngày …/01/2027',
	nguy_co_loi_ich:
		'Không có nguy cơ đáng kể ngoài việc ngồi trước camera khoảng 30 phút. Bạn được làm quen với 12 từ ngôn ngữ ký hiệu Việt Nam.',
	bao_mat: [
		'Không quay video, không lưu hình ảnh. Chỉ lưu toạ độ khung xương, không nhận ra được mặt.',
		'Dữ liệu thực nghiệm chỉ gắn với mã (ví dụ P001), không có tên. Họ tên chỉ nằm trên phiếu đồng ý, chỉ 2 thành viên nhóm và người hướng dẫn được xem.',
		'Dữ liệu chỉ dùng cho dự án, lưu đến …, sau đó xoá.'
	],
	lien_he: 'người hướng dẫn nghiên cứu: …, số điện thoại: …',
	tu_nguyen:
		'Việc tham gia là hoàn toàn tự nguyện. Bạn có thể ngừng bất cứ lúc nào, và dữ liệu đã cung cấp sẽ được bảo mật hoặc huỷ bỏ theo yêu cầu.',
	tick: [
		'Mình đã đọc và hiểu các thông tin trên.',
		'Mình đồng ý tham gia và đồng ý để web ghi khung xương khi mình ký.',
		'Mình biết mình có thể dừng bất cứ lúc nào mà không cần giải thích.'
	]
} as const;

/** Phieu con cho "…" chua dien -> trang Quan tri canh bao. */
export function phieuConTrong(): string[] {
	const thieu: string[] = [];
	if (PHIEU_DONG_Y.thoi_gian.includes('…')) thieu.push('thời gian tham gia');
	if (PHIEU_DONG_Y.lien_he.includes('…')) thieu.push('người hướng dẫn + số điện thoại');
	if (PHIEU_DONG_Y.bao_mat.some((x) => x.includes('…'))) thieu.push('thời hạn lưu dữ liệu');
	return thieu;
}
