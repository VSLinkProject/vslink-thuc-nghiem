// CAU HINH THUC NGHIEM TN2 (12/2026) — nhom chi can sua tep nay.
//
// Hai bo tu A / B, moi bo 6 tu, chon bang script (scripts/chon-tu/chon_tu.py, chot 19/12/2026) dung so
// cua DUNG tep vsl400.onnx tren web (cell Kaggle W10, toan bo test VSL400: top-1 89,8% ca video, 87,4% cat kieu web).
// Luat: video QIPEDC "tot" (p >= 0,90); top-1 >= 85% (ca video va cat kieu web, >= 15 video test); khung mau
// kiem chung VA mo hinh web xep hang 1 (loai Tra, Lanh, Thang mot); bo 8 tu PIISE, Me / Sach / Doc.
// LUAT DU PHONG (19/12): mo hinh web chi nham 1 cap trong 39 ung vien -> bo yeu cau "cap de nham"; moi bo
// 3 hai tay + 3 mot tay, khong nham lan nao (trong bo va cheo bo), khong tach tu ghep chung tieng dau sang 2 bo,
// can bang thoi luong / top-1 / p video (tim ngau nhien hat giong 20261219).
//
// | Bo | Tu (chi so) | Tay | top-1 web | Giay | p video |
// | A  | Buổi tối (6) | 2   | 0.90      | 2.56 | 0.915   |
// | A  | Chậm chạp (47) | 2   | 0.86      | 2.80 | 0.921   |
// | A  | Làm bài tập (162) | 2   | 1.00      | 2.40 | 0.971   |
// | A  | Cái kéo (74) | 1   | 1.00      | 2.32 | 0.919   |
// | A  | Khám bệnh (145) | 1   | 1.00      | 2.60 | 0.965   |
// | A  | Điện thoại (382) | 1   | 0.94      | 2.36 | 0.964   |
// | B  | Bắt buộc (30) | 2   | 0.96      | 2.56 | 0.923   |
// | B  | Tỉnh (344) | 2   | 0.93      | 2.28 | 0.971   |
// | B  | Xe máy (359) | 2   | 1.00      | 2.76 | 0.944   |
// | B  | Chú (42) | 1   | 0.95      | 2.52 | 0.952   |
// | B  | Con vịt (67) | 1   | 1.00      | 2.52 | 0.936   |
// | B  | Trung Quốc (328) | 1   | 0.88      | 2.40 | 0.923   |
// Du phong: Buổi sáng, Chủ tịch, Con chó. Luat thay (ghi truoc): chay thu >= 3 nguoi ma T, tu co
// top-1 < 50% (dieu kien co phan hoi) -> thay bang tu du phong cung loai tay.

/** Tang moi lan sua web: hien o goc tren de biet web da cap nhat chua. */
export const PHIEN_BAN = 'TN2 · bản 9'; // chi hien o trang Quan tri va ghi vao du lieu
/** Ghi vao dong "cau-hinh" dau moi luot de biet du lieu chay voi bo tu / mo hinh nao. */
export const MO_HINH = 'vsl400.onnx (A2M, web chính 92a107f)';

export type MaBo = 'A' | 'B';
export type DieuKien = 'co-phan-hoi' | 'khong-phan-hoi';
export type Nhom = 1 | 2 | 3 | 4;

export const BO_TU: Record<MaBo, number[]> = {
	A: [6, 47, 162, 74, 145, 382],
	B: [30, 344, 359, 42, 67, 328]
};

/** Tu du phong (tai video ve cung luc build; trang Quan tri cham lai duoc bang mo hinh dang chay). */
export const DU_PHONG: number[] = [4, 55, 57]; // Buổi sáng, Chủ tịch, Con chó

/** Cap de nham (dung lam dap an gay nhieu o bai nhan biet). Tu khong co cap -> chon ngau nhien trong 12 tu. */
export const CAP_NHAM: [number, number][] = []; // 19/12: mo hinh web khong co cap de nham du dieu kien (xem tren)

/** G1..G4: [bo hoc truoc, dieu kien truoc], [bo hoc sau, dieu kien sau]. */
export const KE_HOACH: Record<Nhom, [{ bo: MaBo; dk: DieuKien }, { bo: MaBo; dk: DieuKien }]> = {
	1: [{ bo: 'A', dk: 'co-phan-hoi' }, { bo: 'B', dk: 'khong-phan-hoi' }],
	2: [{ bo: 'A', dk: 'khong-phan-hoi' }, { bo: 'B', dk: 'co-phan-hoi' }],
	3: [{ bo: 'B', dk: 'co-phan-hoi' }, { bo: 'A', dk: 'khong-phan-hoi' }],
	4: [{ bo: 'B', dk: 'khong-phan-hoi' }, { bo: 'A', dk: 'co-phan-hoi' }]
};

/**
 * Thoi gian (giay). hoc = toi da moi bo; som = sau bao lau duoc bam "Minh hoc xong roi" (va phai
 * da ky thu ca 6 tu); nghi = buoc nghi truoc bai sau.
 * CHOT 18/12 (nhom): toi da 2 phut moi bo, CHO xong som. 22/12 (Hazel): 3 phut, het gio KHONG tu
 * chuyen ma mo nut de tu bam sang (PIISE: co phan hoi
 * ~27 s/tu -> 6 tu ~160 s, 2 phut se cat ngang phan lon nguoi co phan hoi). Cau hoi H1 la "phan hoi tot hon, TINH CA
 * viec phan hoi khien nguoi hoc luyen lau hon" (o PIISE: co phan hoi 108 s, khong 70 s). Vi vay thoi
 * gian hoc that (su_kien ket-thuc-hoc) duoc bao cao nhu MOT KET QUA (co che), KHONG dua vao lam bien
 * hieu chinh. Muon co dinh thoi gian: CHO_XONG_SOM = false.
 * ?nhanh=1 tren URL -> rut con vai giay de nhom chay thu.
 */
export const CHO_XONG_SOM = true;
export const THOI_GIAN = { hoc: 180, som: 60, nghi: 120 } as const;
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
	thoi_gian: 'từ ngày 21/12/2026 đến ngày 08/01/2027',
	nguy_co_loi_ich:
		'Không có nguy cơ đáng kể ngoài việc ngồi trước camera khoảng 30 phút. Bạn được làm quen với 12 từ ngôn ngữ ký hiệu Việt Nam.',
	bao_mat: [
		'Không quay video, không lưu hình ảnh. Chỉ lưu toạ độ khung xương, không nhận ra được mặt.',
		'Dữ liệu thực nghiệm chỉ gắn với mã (ví dụ P001), không có tên. Họ tên chỉ nằm trên phiếu đồng ý, chỉ 2 thành viên nhóm và người hướng dẫn được xem.',
		'Dữ liệu chỉ dùng cho dự án, lưu đến khi kết thúc cuộc thi và các yêu cầu kiểm tra hồ sơ của Ban tổ chức, sau đó xoá.'
	],
	lien_he: 'nhóm thực hiện (Nguyễn Hữu Thịnh, student250137@ptnk.edu.vn) hoặc thầy Phạm Đức Đạt (pddat@ptnk.edu.vn)',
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
