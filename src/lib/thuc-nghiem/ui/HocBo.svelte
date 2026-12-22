<!--
	Hoc mot bo 6 tu, goi y THOI_GIAN.hoc giay. 22/12 (Hazel): het gio KHONG tu chuyen buoc, chi mo
	nut de nguoi hoc tu bam sang phan sau (muon tap them van duoc). Chi khi CHO_XONG_SOM = true:
	sau THOI_GIAN.som giay va khi da ky thu ca 6 tu, nguoi hoc duoc bam "Minh hoc xong roi" de sang som
	(bam 2 lan de tranh bam nham). Thoi gian hoc that duoc ghi (su_kien ket-thuc-hoc).
	Dong ho CHI bat dau khi camera da chay (trangThai = 'chay'): thoi gian mo camera + nap
	MediaPipe (may cham co the mat 10-20 s) khong bi tru vao 2 phut hoc. Thoi gian cho camera
	duoc ghi (su_kien bat-dau-tinh-gio, ms).
	Hai dieu kien dung CHUNG trang nay, chi khac phan hoi:
	  co-phan-hoi    : cham Dung / Gan dung / Chua dung + am bao + bo phan khac mau + loi Meo
	                   soan san + "Xem lai: ban va mau" (giong trang Hoc cua web chinh, W9)
	  khong-phan-hoi : van bat camera tu tap, mo hinh van chay ngam de GHI so lieu, nhung
	                   khong hien gi ve dung / sai.
	Loi Meo chi dung loi soan san (khong goi Gemini): moi nguoi nhan cung mot kieu phan hoi,
	khong phu thuoc mang. Cham 2 buoc nhu web chinh: ban goc (~28 ms) -> bao dung/sai ngay;
	6 ban che bot -> bo phan. Ghi do tre (tre_ms: tu khung cuoi cua lan ky den luc ket luan
	hien len man hinh; tre_bo_phan_ms: den luc hien bo phan), ty le khung thay tay, lan bi bo.
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import KhungCamera from '$lib/thanh-phan/KhungCamera.svelte';
	import VideoMau from '$lib/thanh-phan/VideoMau.svelte';
	import BoPhan from '$lib/thanh-phan/BoPhan.svelte';
	import BongMeo from '$lib/meo/BongMeo.svelte';
	import { PhienCamera } from '$lib/loi/camera.svelte';
	import type { KhungVao } from '$lib/loi/cat-doan';
	import { danhGia, doChatLuong, taoBatchCheBot, type DuKien } from '$lib/loi/danh-gia';
	import { amThanh } from '$lib/loi/am-thanh.svelte';
	import { napKhungMau, type KhungMau } from '$lib/loi/khung-mau';
	import SoSanhSongSong from '$lib/thanh-phan/SoSanhSongSong.svelte';
	import Columns2 from '@lucide/svelte/icons/columns-2';
	import { LOI_BO, phanTram } from '$lib/loi/dinh-dang';
	import { chayMoHinh } from '$lib/loi/mo-hinh';
	import { noiSuy } from '$lib/loi/lay-mau';
	import { NHAN } from '$lib/loi/tu-vung';
	import type { VideoMau as TVideoMau } from '$lib/loi/video-mau';
	import { cauMeoMau, tamTrangTuMucDo } from '$lib/meo/loi-meo';
	import { kho } from '../kho.svelte';
	import type { LuotHoc } from '../logic';
	import { napVideoThucNghiem } from '../video';
	import DongHo from './DongHo.svelte';
	import { CHO_XONG_SOM, THOI_GIAN, THOI_GIAN_NHANH } from '../cau-hinh';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Star from '@lucide/svelte/icons/star';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Target from '@lucide/svelte/icons/target';

	let {
		luot,
		thoiGian,
		giaLap = false,
		onXong
	}: { luot: LuotHoc; thoiGian: number; giaLap?: boolean; onXong: () => void } = $props();

	const coPhanHoi = $derived(luot.dk === 'co-phan-hoi');
	const buoc = $derived(luot.lan === 1 ? 'hoc-1' : 'hoc-2');

	let video = $state<Record<number, TVideoMau | null>>({});
	let k = $state(0);
	const tu = $derived(luot.tu[k]);

	type KetQua = { id: number; duKien: DuKien; cau: string; dangPhanTich: boolean; goc60: Float32Array; giay: number };
	let ketQua = $state<KetQua | null>(null);
	let thongBao = $state<string | null>(null);
	let loiCham = $state<string | null>(null);
	/** so lan ky / so lan dung theo tu (de ghi tong ket) */
	const dem = $state<Record<number, { ky: number; dung: number; mo: number; bo: number }>>({});
	let soLanKyTuNay = $state(0);
	let id = 0;
	let daXong = false;
	// duoc hoc xong som: sau `som` giay va da ky thu ca 4 tu
	const som = $derived(thoiGian <= THOI_GIAN_NHANH.hoc ? THOI_GIAN_NHANH.som : THOI_GIAN.som);
	let bayGio = $state(Date.now());
	let xacNhan = $state(false);
	/** da qua THOI_GIAN.hoc: nut "sang phan sau" mo, khong can ky thu du 6 tu */
	let daHetGio = $state(false);
	// chua co hetGio (camera chua chay) -> coi nhu vua bat dau, nut "xong som" chua mo
	const batDauHoc = $derived(kho.phien?.hetGio ? kho.phien.hetGio - thoiGian * 1000 : bayGio);
	const conCho = $derived(Math.max(0, Math.ceil((batDauHoc + som * 1000 - bayGio) / 1000)));
	const chuaTap = $derived(luot.tu.filter((i) => !dem[i]?.ky));
	const duocXong = $derived(daHetGio || (conCho === 0 && chuaTap.length === 0));
	$effect(() => {
		const h = setInterval(() => (bayGio = Date.now()), 500);
		return () => clearInterval(h);
	});

	onMount(() => {
		napVideoThucNghiem().then((v) => (video = v));
		for (const i of luot.tu) dem[i] ??= { ky: 0, dung: 0, mo: 0, bo: 0 };
		if (coPhanHoi) amThanh.khoiTao();
	});

	// bat dau tinh gio khi camera chay lan dau (F5 giua buoc: hetGio da luu -> giu nguyen)
	const tMo = Date.now();
	$effect(() => {
		if (phien.trangThai !== 'chay' || kho.phien?.hetGio) return;
		untrack(() => {
			kho.datHetGio(Date.now() + thoiGian * 1000);
			kho.ghi({ buoc, su_kien: 'bat-dau-tinh-gio', lan: luot.lan, bo: luot.bo, dieu_kien: luot.dk, ms: Date.now() - tMo });
		});
	});

	// khung xuong mau cua tu dang hoc (cho "Xem lai: ban va mau")
	let khungMauTu = $state<KhungMau | null>(null);
	let moSoSanh = $state(false);
	$effect(() => {
		const i = tu;
		khungMauTu = null;
		if (!coPhanHoi) return;
		napKhungMau(i).then((km) => {
			if (tu === i) khungMauTu = km;
		});
	});
	$effect(() => {
		void ketQua?.id; // lan ky moi -> dong bang so sanh
		moSoSanh = false;
	});

	const phien = new PhienCamera({
		onBatDau: () => (thongBao = null),
		onDoan: (khung, t) => cham(khung, t),
		onBo: (lyDo, t) => {
			thongBao = LOI_BO[lyDo];
			(dem[tu] ??= { ky: 0, dung: 0, mo: 0, bo: 0 }).bo++;
			kho.ghi({ buoc, su_kien: 'bi-bo', lan: luot.lan, bo: luot.bo, dieu_kien: luot.dk, tu_i: tu, thoi_luong: Math.round(t * 100) / 100, ghi_chu: lyDo });
		}
	});

	function chonTu(j: number) {
		k = j;
	}

	$effect(() => {
		const i = tu;
		untrack(() => {
			id++;
			ketQua = null;
			thongBao = null;
			loiCham = null;
			soLanKyTuNay = 0;
			phien.datLai();
			dem[i] ??= { ky: 0, dung: 0, mo: 0, bo: 0 };
			dem[i].mo++;
			kho.ghi({ buoc, su_kien: 'mo-tu', lan: luot.lan, bo: luot.bo, dieu_kien: luot.dk, tu_i: i });
		});
	});

	/** cho trinh duyet ve xong ket qua roi moi tinh gio (do tre nguoi dung thay that) */
	const sauKhiVe = () => new Promise<number>((r) => requestAnimationFrame(() => setTimeout(() => r(performance.now()), 0)));

	async function cham(khung: KhungVao[], thoiLuong: number) {
		const myId = ++id;
		const muc = tu;
		const tVao = performance.now();
		const tKhungCuoi = khung.length ? khung[khung.length - 1].t * 1000 : tVao;
		const kp = khung.map((x) => x.kp);
		const chatLuong = doChatLuong(kp, thoiLuong);
		const lo7 = taoBatchCheBot(noiSuy(khung));
		const moi = lo7.length / 7;
		// 1) ban goc -> dung / sai ngay
		let p0: Float32Array;
		try {
			p0 = await chayMoHinh(lo7.slice(0, moi));
		} catch (e) {
			console.error(e);
			loiCham = 'Chưa chạy được bộ nhận dạng. Báo người hướng dẫn nhé.';
			kho.ghi({ buoc, su_kien: 'loi-mo-hinh', lan: luot.lan, bo: luot.bo, dieu_kien: luot.dk, tu_i: muc, ghi_chu: String((e as Error)?.message ?? e).slice(0, 200) });
			return;
		}
		if (myId !== id || muc !== tu || daXong) return;
		const tam = new Float32Array(7 * p0.length);
		for (let b = 0; b < 7; b++) tam.set(p0, b * p0.length);
		const d0 = danhGia(tam, muc, NHAN, chatLuong);
		dem[muc].ky++;
		if (d0.mucDo === 'dung') dem[muc].dung++;
		soLanKyTuNay++;
		const goc60 = lo7.slice(0, moi);
		if (coPhanHoi) {
			ketQua = { id: myId, duKien: d0, cau: cauMeoMau(d0), dangPhanTich: true, goc60, giay: thoiLuong };
			amThanh.phatAmBao(d0.mucDo);
		}
		thongBao = null;
		loiCham = null;
		const tVe = await sauKhiVe();
		const thayTay = Math.round(Math.max(chatLuong.tiLeTayTrai, chatLuong.tiLeTayPhai) * 1000) / 1000;
		const tay = `trai=${chatLuong.tiLeTayTrai.toFixed(2)};phai=${chatLuong.tiLeTayPhai.toFixed(2)}`;
		const dong = {
			buoc,
			su_kien: 'ky',
			lan: luot.lan,
			bo: luot.bo,
			dieu_kien: luot.dk,
			tu_i: muc,
			hang: d0.xepHang,
			p: Math.round(d0.xacSuat * 1000) / 1000,
			top1: d0.xepHang === 1,
			top5: d0.xepHang <= 5,
			tu_doan: d0.tuDoan,
			thoi_luong: Math.round(thoiLuong * 100) / 100,
			fps: Math.round(phien.fps),
			thay_tay: thayTay,
			tre_ms: Math.round(tVe - tKhungCuoi)
		};
		// khong phan hoi: khong hien gi nen khong can 6 ban che bot, ghi luon
		if (!coPhanHoi) {
			const idDong = kho.ghi({ ...dong, ghi_chu: `xu_ly_ms=${Math.round(tVe - tVao)};${tay}` });
			void kho.ghiKp(idDong, khung, muc);
			return;
		}
		// 2) 6 ban che bot -> tung bo phan
		let duKien = d0;
		let tBoPhan: number | null = null;
		try {
			const p6 = await chayMoHinh(lo7.slice(moi));
			const probs = new Float32Array(7 * p0.length);
			probs.set(p0);
			probs.set(p6, p0.length);
			duKien = danhGia(probs, muc, NHAN, chatLuong);
		} catch (e) {
			console.error(e);
		}
		if (myId === id && muc === tu && !daXong) {
			ketQua = { id: myId, duKien, cau: cauMeoMau(duKien), dangPhanTich: false, goc60, giay: thoiLuong };
			tBoPhan = await sauKhiVe();
		}
		const idDong = kho.ghi({
			...dong,
			tre_bo_phan_ms: tBoPhan === null ? null : Math.round(tBoPhan - tKhungCuoi),
			ghi_chu: `bo_phan=${JSON.stringify(duKien.boPhan)};giai_doan=${duKien.giaiDoanLechNhat ?? ''};xu_ly_ms=${Math.round(tVe - tVao)};${tay}`
		});
		void kho.ghiKp(idDong, khung, muc); // keypoint tho, gan voi dong vua ghi
	}

	function xongSom() {
		if (!duocXong) return;
		if (!xacNhan) {
			xacNhan = true;
			setTimeout(() => (xacNhan = false), 4000);
			return;
		}
		ketThuc(daHetGio ? 'sau-het-gio' : 'som');
	}

	// het gio: chi mo nut, nguoi hoc tu bam qua (ghi lai moc het gio de tinh thoi gian tap them)
	function hetGio() {
		if (daXong || daHetGio) return;
		daHetGio = true;
		xacNhan = false;
		kho.ghi({ buoc, su_kien: 'het-gio', lan: luot.lan, bo: luot.bo, dieu_kien: luot.dk, ms: thoiGian * 1000 });
	}

	function ketThuc(cach: 'som' | 'sau-het-gio') {
		if (daXong) return;
		daXong = true;
		phien.dung();
		kho.ghi({
			buoc,
			su_kien: 'ket-thuc-hoc',
			lan: luot.lan,
			bo: luot.bo,
			dieu_kien: luot.dk,
			ms: Date.now() - batDauHoc, // khong cat o thoiGian: tap them sau het gio cung tinh
			ghi_chu: `cach=${cach}`
		});
		for (const i of luot.tu) {
			const x = dem[i] ?? { ky: 0, dung: 0, mo: 0, bo: 0 };
			kho.ghi({
				buoc,
				su_kien: 'tong-ket-tu',
				lan: luot.lan,
				bo: luot.bo,
				dieu_kien: luot.dk,
				tu_i: i,
				ghi_chu: `so_lan_ky=${x.ky};so_lan_dung=${x.dung};so_lan_mo=${x.mo};so_lan_bi_bo=${x.bo}`
			});
		}
		onXong();
	}

	const d = $derived(ketQua?.duKien ?? null);
</script>

<div class="dau">
	<div>
		<p class="nhan-nho">Phần học {luot.lan}/2 · {coPhanHoi ? 'Có Mèo chấm' : 'Tự tập theo video'}</p>
		<h1>Học {luot.tu.length} từ</h1>
	</div>
	<div class="gio-xong">
		<DongHo hetGio={kho.phien?.hetGio ?? null} {thoiGian} onHet={hetGio} />
		{#if !kho.phien?.hetGio}<small class="vi-sao">Đồng hồ chạy khi camera mở xong</small>{/if}
		{#if CHO_XONG_SOM || daHetGio}
		<button class="nut" class:xac-nhan={xacNhan} disabled={!duocXong} onclick={xongSom} data-testid="xong-som">
			<CircleCheck size={18} />
			{xacNhan ? 'Bấm lần nữa để sang phần sau' : daHetGio ? 'Sang phần sau' : 'Mình học xong rồi'}
		</button>
		{:else}
			<small class="vi-sao">Hãy tập đủ cả {luot.tu.length} từ. Hết giờ sẽ có nút sang phần sau.</small>
		{/if}
		{#if daHetGio}
			<small class="vi-sao" data-testid="het-gio">Hết giờ gợi ý. Bạn có thể tập thêm hoặc bấm để sang phần sau.</small>
		{/if}
		{#if CHO_XONG_SOM && !duocXong}
			<small class="vi-sao">
				{#if chuaTap.length}Ký thử cả {luot.tu.length} từ trước đã (còn: {chuaTap.map((i) => NHAN[i]).join(', ')})
				{:else}Mở nút sau {conCho} giây nữa{/if}
			</small>
		{/if}
	</div>
</div>

<div class="tab-tu" role="tablist" aria-label="{luot.tu.length} từ cần học">
	{#each luot.tu as i, j (i)}
		<button role="tab" aria-selected={k === j} onclick={() => chonTu(j)} data-testid="tab-tu">
			{NHAN[i]}
			{#if coPhanHoi && dem[i]?.dung}<Star size={14} />{:else if dem[i]?.ky}<i class="da-tap" title="Đã tập"></i>{/if}
		</button>
	{/each}
</div>

<div class="luoi">
	<section class="the o-cam" aria-label="Camera">
		<h2 class="tieu-de-nho">Ký “{NHAN[tu]}” trước camera</h2>
		<KhungCamera {phien} {giaLap} tuBat trungTinh={!coPhanHoi} goiY="Giơ tay lên và ký “{NHAN[tu]}”, xong thì hạ tay">
			{#if coPhanHoi && ketQua && phien.pha !== 'dang-ky'}
				<div class="phu-de-cam" data-muc={ketQua.duKien.mucDo}>
					{#if ketQua.duKien.mucDo === 'dung'}Đúng rồi!
					{:else if ketQua.duKien.mucDo === 'gan-dung'}Gần đúng
					{:else}Chưa đúng{/if}
				</div>
			{/if}
		</KhungCamera>
	</section>

	<section class="the o-mau" aria-label="Video mẫu">
		<h2 class="tieu-de-nho">Video mẫu “{NHAN[tu]}”</h2>
		<VideoMau ds={video[tu] ? [video[tu]!] : []} tu={NHAN[tu]} />
	</section>

	<section class="the o-kq" aria-live="polite" data-testid="o-phan-hoi" data-dieu-kien={luot.dk}>
		{#if loiCham}
			<p class="canh-bao">{loiCham}</p>
		{:else if coPhanHoi}
			{#if ketQua && d}
				<div class="ket-luan" data-muc={d.mucDo} data-testid="ket-luan">
					{#if d.mucDo === 'dung'}<Star size={22} /> Đúng rồi! <small>Mèo chắc {phanTram(d.xacSuat)}</small>
					{:else if d.mucDo === 'gan-dung'}<Sparkles size={22} /> Gần đúng <small>“{d.tuMucTieu}” nằm trong 5 từ Mèo nghĩ tới</small>
					{:else}<Target size={22} /> Chưa đúng <small>Mèo thấy giống “{d.tuDoan}” hơn</small>{/if}
				</div>
				<BongMeo tamTrang={tamTrangTuMucDo(d.mucDo)} cau={ketQua.cau} nguon="mau" />
				{#if thongBao}<p class="canh-bao">{thongBao}</p>{/if}
				<div>
					<h3>Phần nào khác mẫu?</h3>
					{#if ketQua.dangPhanTich}<p class="dang-phan-tich">Đang xem từng bộ phận…</p>{:else}<BoPhan duKien={d} />{/if}
				</div>
				{#if khungMauTu && !ketQua.dangPhanTich}
					<button class="nut vien" aria-expanded={moSoSanh} onclick={() => (moSoSanh = !moSoSanh)} data-testid="xem-lai">
						<Columns2 size={18} /> {moSoSanh ? 'Ẩn so sánh' : 'Xem lại: bạn và mẫu'}
					</button>
					{#if moSoSanh}
						<SoSanhSongSong cuaMinh={ketQua.goc60} giayMinh={ketQua.giay} mau={khungMauTu} duKien={d} />
					{/if}
				{/if}
			{:else}
				<BongMeo tamTrang={thongBao ? 'boi-roi' : phien.pha === 'dang-ky' ? 'nghe' : 'cho'}>
					<p>{thongBao ?? 'Xem video mẫu, rồi ký trước camera cho Mèo chấm nhé! Ký xong nhớ hạ tay xuống.'}</p>
				</BongMeo>
			{/if}
		{:else}
			<p class="tu-tap" data-testid="tu-tap">
				{#if thongBao}{thongBao}
				{:else if soLanKyTuNay > 0}Đã tập {soLanKyTuNay} lần. Tự so với video mẫu rồi tập tiếp nhé.
				{:else}Xem video mẫu, rồi tự ký theo trước camera. Ở phần này web không chấm.{/if}
			</p>
		{/if}
		<p class="meo-nho">
			Bấm tên từ ở trên để chuyển từ. Tập đủ {luot.tu.length} từ{#if CHO_XONG_SOM}, thấy ổn thì bấm “Mình học xong rồi”, hoặc học tới khi hết giờ{:else}, học đến khi hết giờ{/if}.
		</p>
	</section>
</div>

<style>
	.dau {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16px;
		flex-wrap: wrap;
		margin-bottom: 12px;
	}
	h1 {
		margin: 0;
	}
	.gio-xong {
		display: grid;
		justify-items: end;
		gap: 6px;
	}
	.gio-xong .nut.xac-nhan {
		background: var(--xanh-la);
	}
	.vi-sao {
		color: var(--chu-phu);
		font-size: 0.82rem;
		max-width: 280px;
		text-align: right;
	}
	.tab-tu {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-bottom: 16px;
	}
	.tab-tu button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 10px 18px;
		border-radius: 999px;
		border: 2px solid var(--vien);
		background: var(--the);
		color: var(--chu);
		font: inherit;
		font-weight: 850;
		font-size: 1.05rem;
		cursor: pointer;
	}
	.da-tap {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--xanh-la);
	}
	.tab-tu button[aria-selected='true'] {
		background: var(--nut);
		border-color: var(--nut);
		color: #fff;
	}
	.luoi {
		display: grid;
		gap: 18px;
		grid-template-areas: 'mau' 'cam' 'kq';
	}
	@media (min-width: 980px) {
		.luoi {
			grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
			grid-template-areas: 'cam mau' 'cam kq';
			align-items: start;
		}
	}
	.dang-phan-tich {
		margin: 0;
		color: var(--chu-phu);
	}
	.o-cam {
		grid-area: cam;
	}
	.o-mau {
		grid-area: mau;
	}
	.o-kq {
		grid-area: kq;
		display: grid;
		gap: 12px;
		align-content: start;
	}
	.tieu-de-nho {
		font-size: 0.95rem;
		margin: 0 0 10px;
		color: var(--chu-phu);
		font-weight: 850;
	}
	h3 {
		font-size: 0.95rem;
		color: var(--chu-phu);
		margin: 0 0 8px;
	}
	.phu-de-cam {
		padding: 8px 18px;
		border-radius: 999px;
		color: #fff;
		font-size: clamp(1.05rem, 2.6vw, 1.4rem);
		font-weight: 900;
		background: color-mix(in srgb, #b3261e 85%, transparent);
	}
	.phu-de-cam[data-muc='dung'] {
		background: color-mix(in srgb, #1b8a5a 90%, transparent);
	}
	.phu-de-cam[data-muc='gan-dung'] {
		background: color-mix(in srgb, #b7791f 90%, transparent);
	}
	.ket-luan {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 12px 16px;
		border-radius: var(--bo-vua);
		font-size: 1.3rem;
		font-weight: 900;
	}
	.ket-luan small {
		font-size: 0.9rem;
		font-weight: 750;
		color: var(--chu-phu);
	}
	.ket-luan[data-muc='dung'] {
		background: var(--xanh-la-nhat);
		color: var(--xanh-la-chu);
	}
	.ket-luan[data-muc='gan-dung'] {
		background: var(--vang-nhat);
		color: var(--vang-chu);
	}
	.ket-luan[data-muc='chua-dung'] {
		background: var(--do-nhat);
		color: var(--do-chu);
	}
	.canh-bao {
		margin: 0;
		padding: 10px 14px;
		border-radius: var(--bo-nho);
		background: var(--vang-nhat);
		font-weight: 650;
	}
	.tu-tap {
		margin: 0;
		padding: 14px 16px;
		border-radius: var(--bo-vua);
		background: var(--xanh-nhat);
		font-weight: 750;
	}
	.meo-nho {
		margin: 0;
		color: var(--chu-phu);
		font-size: 0.9rem;
	}
</style>
