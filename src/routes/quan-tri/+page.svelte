<!--
	Trang cho nguoi huong dan (Nguoi 2). Khong co link tu trang chinh: go /quan-tri/.
	Kiem tra may truoc ca, xem du lieu da gui chua, tai CSV du phong, huy luot loi.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import { kho } from '$lib/thuc-nghiem/kho.svelte';
	import { tatCaKp } from '$lib/thuc-nghiem/keypoint';
	import { keHoach } from '$lib/thuc-nghiem/logic';
	import { BO_TU, DONG_Y_TREN_WEB, DU_PHONG, PHIEN_BAN, phieuConTrong } from '$lib/thuc-nghiem/cau-hinh';
	import { chamVideo } from '$lib/thuc-nghiem/cham-video';
	import { duongDanTaiCho } from '$lib/thuc-nghiem/video';
	import { napKhungMau } from '$lib/loi/khung-mau';
	import { TAT_CA_TU } from '$lib/thuc-nghiem/logic';
	import { taiTruocVideo } from '$lib/thuc-nghiem/video';
	import { napMoHinh, chayMoHinh } from '$lib/loi/mo-hinh';
	import { napHolistic } from '$lib/loi/nhan-dang';
	import { NHAN } from '$lib/loi/tu-vung';
	import { SO_DIEM, SO_KHUNG } from '$lib/loi/hang-so';
	import Download from '@lucide/svelte/icons/download';
	import Send from '@lucide/svelte/icons/send';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleX from '@lucide/svelte/icons/circle-x';

	onMount(() => kho.nap());

	type Muc = { ten: string; ok: boolean | null; chi: string };
	let kiem = $state<Muc[]>([]);
	let dangKiem = $state(false);

	async function kiemTra() {
		dangKiem = true;
		kiem = [
			{ ten: 'Mô hình ký hiệu (14 MB)', ok: null, chi: '' },
			{ ten: 'Bộ nhận dáng người MediaPipe', ok: null, chi: '' },
			{ ten: `${TAT_CA_TU.length} video mẫu`, ok: null, chi: '' },
			{ ten: 'Gửi dữ liệu lên Google Sheet', ok: null, chi: '' },
			{ ten: 'Phiếu đồng ý', ok: null, chi: '' }
		];
		const t0 = performance.now();
		try {
			await napMoHinh();
			await chayMoHinh(new Float32Array(SO_KHUNG * SO_DIEM * 2));
			kiem[0] = { ...kiem[0], ok: true, chi: `${Math.round(performance.now() - t0)} ms` };
		} catch (e) {
			kiem[0] = { ...kiem[0], ok: false, chi: String(e) };
		}
		try {
			await napHolistic();
			kiem[1] = { ...kiem[1], ok: true, chi: 'đã tải' };
		} catch (e) {
			kiem[1] = { ...kiem[1], ok: false, chi: String(e) };
		}
		const v = await taiTruocVideo();
		kiem[2] = { ...kiem[2], ok: v.ok === TAT_CA_TU.length, chi: `${v.ok}/${TAT_CA_TU.length} ${v.loi.join('; ')}` };
		if (!kho.api) kiem[3] = { ...kiem[3], ok: false, chi: 'Chưa có ghi_api trong cau-hinh.json — dữ liệu chỉ nằm trong máy, nhớ tải CSV.' };
		else {
			await kho.gui();
			kiem[3] = { ...kiem[3], ok: !kho.loiGui, chi: kho.loiGui ?? `còn ${kho.chuaGui} dòng chưa gửi` };
		}
		const thieu = phieuConTrong();
		if (!DONG_Y_TREN_WEB) kiem[4] = { ...kiem[4], ok: true, chi: 'dùng phiếu giấy (DONG_Y_TREN_WEB = false)' };
		else if (thieu.length) kiem[4] = { ...kiem[4], ok: false, chi: `Phiếu còn chỗ "…" chưa điền: ${thieu.join(', ')} (sửa cau-hinh.ts).` };
		else if (!kho.apiDongY) kiem[4] = { ...kiem[4], ok: false, chi: 'Chưa có dong_y_api trong cau-hinh.json: phiếu (có tên) chỉ nằm trong máy.' };
		else {
			await kho.guiDongY();
			kiem[4] = { ...kiem[4], ok: !kho.loiGuiDongY, chi: kho.loiGuiDongY ?? `còn ${kho.dongY.length} phiếu chưa gửi` };
		}
		dangKiem = false;
	}

	function taiCsv() {
		const blob = new Blob([kho.csv()], { type: 'text/csv;charset=utf-8' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		const d = new Date();
		a.download = `vslink-thuc-nghiem-${kho.may}-${d.getMonth() + 1}-${d.getDate()}-${d.getHours()}h${d.getMinutes()}.csv`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 1000);
	}

	// Luat chon tu 1 + 3, cham lai bang DUNG mo hinh dang chay tren web: video mau (tep tai cho)
	// va khung xuong mau ("Xem lai: ban va mau") phai duoc mo hinh xep hang 1.
	type DongCham = { i: number; vai: string; video: string; khung: string; ok: boolean | null };
	let chamLai = $state<DongCham[]>([]);
	let dangChamLai = $state(false);
	async function chamLaiMau() {
		dangChamLai = true;
		const ds = [...BO_TU.A.map((i) => [i, 'A']), ...BO_TU.B.map((i) => [i, 'B']), ...DU_PHONG.map((i) => [i, 'dự phòng'])] as [number, string][];
		chamLai = ds.map(([i, vai]) => ({ i, vai, video: '…', khung: '…', ok: null }));
		await napMoHinh();
		for (const [k, [i]] of ds.entries()) {
			let okVideo: boolean | null = null;
			let okKhung: boolean | null = null;
			try {
				const r = await fetch(duongDanTaiCho(i));
				if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('video/')) throw new Error('chưa có tệp tại chỗ (chạy npm run tai-video / build)');
				const kq = await chamVideo(await r.blob(), i);
				if ('loi' in kq) throw new Error(kq.loi);
				okVideo = kq.hang === 1 && kq.p >= 0.9;
				chamLai[k].video = `hạng ${kq.hang} · p ${kq.p.toFixed(3)}${kq.hang > 1 ? ` · đoán “${kq.doan}”` : ''}`;
			} catch (e) {
				chamLai[k].video = (e as Error).message;
			}
			try {
				const km = await napKhungMau(i);
				if (!km) throw new Error('không có khung mẫu kiểm chứng');
				const goi = new Float32Array(SO_KHUNG * SO_DIEM * 2);
				for (let f = 0; f < SO_KHUNG; f++) {
					const src = Math.floor((f * (km.soKhung - 1)) / (SO_KHUNG - 1));
					goi.set(km.xy.subarray(src * SO_DIEM * 2, (src + 1) * SO_DIEM * 2), f * SO_DIEM * 2);
				}
				const p = await chayMoHinh(goi);
				let hang = 1;
				for (let j = 0; j < p.length; j++) if (p[j] > p[i]) hang++;
				okKhung = hang === 1;
				chamLai[k].khung = `hạng ${hang} · p ${p[i].toFixed(3)}`;
			} catch (e) {
				chamLai[k].khung = (e as Error).message;
			}
			chamLai[k].ok = okVideo === null || okKhung === null ? null : okVideo && okKhung;
		}
		dangChamLai = false;
	}

	/** Phieu dong y chua gui (CO TEN + chu ky) — chi tai khi khong gui duoc; giu file can than. */
	function taiDongY() {
		if (!confirm('File có HỌ TÊN và CHỮ KÝ. Chỉ lưu vào máy của người giữ phiếu, không gửi lên nhóm chat. Tải?')) return;
		const blob = new Blob([kho.jsonDongY()], { type: 'application/json' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = `vslink-dong-y-${kho.may}.json`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 1000);
	}

	/** W5: tep .json du phong cua keypoint tho (doc bang scripts/doc_keypoint.py) */
	async function taiKp() {
		const blob = new Blob([JSON.stringify(await tatCaKp())], { type: 'application/json' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		const d = new Date();
		a.download = `vslink-keypoint-${kho.may}-${d.getMonth() + 1}-${d.getDate()}-${d.getHours()}h${d.getMinutes()}.json`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 1000);
	}

	const daXong = $derived(
		[...new Set(kho.duLieu.filter((m) => m.d.su_kien === 'ket-thuc' && m.d.loai_ma === 'P').map((m) => `${m.d.ma}|${m.d.nhom}`))].map(
			(x) => x.split('|')
		)
	);
	const theoNhom = $derived(
		['G1', 'G2', 'G3', 'G4'].map((g) => ({ g, n: daXong.filter(([, nhom]) => nhom === g).length }))
	);
	let may = $state('');
	$effect(() => {
		if (kho.daNap && !may) may = kho.may;
	});
</script>

<svelte:head><title>Quản trị · VSLink Thực nghiệm</title></svelte:head>

<div class="khung-trang quan-tri">
	<h1>Quản trị máy {kho.may}</h1>
	<p class="nho">{PHIEN_BAN}</p>
	<p><a href="{base}/">← Về màn hình người tham gia</a> · <a href="{base}/kiem-tra/">Kiểm tra hệ thống chi tiết</a></p>

	<section class="the">
		<h2>1. Trước mỗi buổi</h2>
		<label class="hang">
			Tên máy này
			<input bind:value={may} />
			<button class="nut vien nho" onclick={() => kho.datMay(may)}>Lưu</button>
		</label>
		<button class="nut" onclick={kiemTra} disabled={dangKiem} data-testid="kiem-tra-san-sang">
			{dangKiem ? 'Đang kiểm tra…' : 'Kiểm tra sẵn sàng'}
		</button>
		{#if kiem.length}
			<ul class="kiem">
				{#each kiem as m (m.ten)}
					<li data-ok={m.ok}>
						{#if m.ok === true}<CircleCheck size={18} />{:else if m.ok === false}<CircleX size={18} />{:else}…{/if}
						<b>{m.ten}</b> <span>{m.chi}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="the">
		<h2>2. Dữ liệu trên máy này</h2>
		<p>
			{kho.duLieu.length} dòng · <b data-testid="chua-gui">{kho.chuaGui}</b> dòng chưa gửi ·
			{kho.api ? 'đã cấu hình Google Sheet' : 'CHƯA cấu hình Google Sheet'}
			{#if kho.loiGui}<br /><span class="loi">Lỗi gửi gần nhất: {kho.loiGui}</span>{/if}
		</p>
		<div class="nut-ds">
			<button class="nut" onclick={taiCsv} data-testid="tai-csv"><Download size={18} /> Tải CSV</button>
			<button class="nut vien" onclick={() => kho.gui()} disabled={!kho.api || !kho.chuaGui}><Send size={18} /> Gửi ngay</button>
			<button
				class="nut vien"
				disabled={!kho.duLieu.some((m) => m.gui)}
				onclick={() => confirm('Xoá khỏi máy các dòng ĐÃ gửi lên Sheet? (dòng chưa gửi vẫn giữ)') && kho.donDaGui()}
			>
				Dọn dòng đã gửi
			</button>
		</div>
		<p>
			Keypoint thô (W5): {kho.kpTong} lần ký · <b data-testid="kp-chua-gui">{kho.kpChuaGui}</b> chưa gửi
			{#if kho.loiGuiKp}<br /><span class="loi">Lỗi gửi keypoint: {kho.loiGuiKp}</span>{/if}
		</p>
		<div class="nut-ds">
			<button class="nut" onclick={taiKp} disabled={!kho.kpTong} data-testid="tai-kp"><Download size={18} /> Tải keypoint (.json)</button>
			<button class="nut vien" onclick={() => kho.guiKp()} disabled={!kho.api || !kho.kpChuaGui}><Send size={18} /> Gửi keypoint</button>
			<button
				class="nut vien"
				disabled={kho.kpTong === kho.kpChuaGui}
				onclick={() => confirm('Xoá khỏi máy keypoint ĐÃ gửi lên Sheet? (cái chưa gửi vẫn giữ)') && kho.donKpDaGui()}
			>
				Dọn keypoint đã gửi
			</button>
		</div>
		{#if DONG_Y_TREN_WEB}
			<p>
				Phiếu đồng ý (có tên): <b data-testid="dong-y-chua-gui">{kho.dongY.length}</b> chưa gửi ·
				{kho.apiDongY ? 'đã cấu hình Sheet đồng ý' : 'CHƯA cấu hình Sheet đồng ý'}
				{#if kho.loiGuiDongY}<br /><span class="loi">Lỗi gửi phiếu: {kho.loiGuiDongY}</span>{/if}
			</p>
			<div class="nut-ds">
				<button class="nut vien" onclick={() => kho.guiDongY()} disabled={!kho.apiDongY || !kho.dongY.length}><Send size={18} /> Gửi phiếu</button>
				<button class="nut vien" onclick={taiDongY} disabled={!kho.dongY.length}><Download size={18} /> Tải phiếu chưa gửi</button>
			</div>
		{/if}
		<p>Người làm xong (mã P) trên máy này: <b>{daXong.length}</b> — {theoNhom.map((x) => `${x.g}: ${x.n}`).join(' · ')}</p>
	</section>

	<section class="the">
		<h2>3. Lượt đang chạy</h2>
		{#if kho.phien}
			{@const kh = keHoach(kho.phien.nhom)}
			<p>
				Mã <b>{kho.phien.ma}</b> · Nhóm <b>G{kho.phien.nhom}</b> · Bước <b>{kho.phien.buoc}</b> (câu {kho.phien.viTri + 1})<br />
				Học trước: bộ {kh[0].bo} ({kh[0].dk}) · Học sau: bộ {kh[1].bo} ({kh[1].dk})
			</p>
			<button
				class="nut vien"
				onclick={() => {
					const l = prompt('Huỷ lượt này? Ghi lý do:');
					if (l !== null) kho.ketThuc(l || 'huỷ từ trang quản trị');
				}}>Huỷ lượt này</button
			>
		{:else}
			<p>Không có lượt nào đang chạy.</p>
		{/if}
	</section>

	<section class="the">
		<h2>Hai bộ từ</h2>
		<p>Bộ A: {BO_TU.A.map((i) => NHAN[i]).join(', ')}<br />Bộ B: {BO_TU.B.map((i) => NHAN[i]).join(', ')}<br />Dự phòng: {DU_PHONG.map((i) => NHAN[i]).join(', ')}</p>
		<button class="nut vien" onclick={chamLaiMau} disabled={dangChamLai} data-testid="cham-lai-mau">
			{dangChamLai ? 'Đang chấm…' : 'Chấm lại video mẫu + khung mẫu bằng mô hình đang chạy'}
		</button>
		{#if chamLai.length}
			<table class="bang-cham">
				<thead><tr><th>Từ</th><th>Vai</th><th>Video mẫu (cần hạng 1, p ≥ 0,90)</th><th>Khung mẫu (cần hạng 1)</th><th></th></tr></thead>
				<tbody>
					{#each chamLai as d (d.i)}
						<tr data-ok={d.ok}><td>{NHAN[d.i]}</td><td>{d.vai}</td><td>{d.video}</td><td>{d.khung}</td><td>{d.ok === true ? '✓' : d.ok === false ? '✗' : '…'}</td></tr>
					{/each}
				</tbody>
			</table>
			<p class="nho">Chụp bảng này lưu vào nhật ký (bằng chứng kiểm tra bộ từ bằng đúng mô hình trên web). Từ có ✗ thì không dùng.</p>
		{/if}
	</section>
</div>

<style>
	.quan-tri {
		display: grid;
		gap: 16px;
		max-width: 820px;
	}
	h1,
	h2,
	p {
		margin: 0;
	}
	.nho {
		color: var(--chu-phu);
	}
	.bang-cham {
		border-collapse: collapse;
		font-size: 0.9rem;
	}
	.bang-cham th,
	.bang-cham td {
		border-bottom: 1px solid var(--vien);
		padding: 4px 8px;
		text-align: left;
	}
	.bang-cham tr[data-ok='false'] {
		background: var(--do-nhat);
	}
	section {
		display: grid;
		gap: 10px;
	}
	.hang {
		display: flex;
		gap: 8px;
		align-items: center;
		font-weight: 800;
	}
	.hang input {
		width: 90px;
		padding: 8px 10px;
		border-radius: var(--bo-nho);
		border: 2px solid var(--vien);
		font: inherit;
	}
	.kiem {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 6px;
	}
	.kiem li {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: wrap;
	}
	.kiem li[data-ok='true'] {
		color: var(--xanh-la-chu);
	}
	.kiem li[data-ok='false'] {
		color: var(--do-chu);
	}
	.kiem span {
		color: var(--chu-phu);
		font-size: 0.9rem;
	}
	.nut-ds {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
	}
	.loi {
		color: var(--do-chu);
	}
</style>
