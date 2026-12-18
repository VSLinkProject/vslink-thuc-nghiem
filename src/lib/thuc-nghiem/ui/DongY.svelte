<!--
	Phieu dong y (theo mau IVd, Cong van 7292) ky tren may: doc thong tin, tick tung y, ghi
	ho ten + lop + nam sinh, ky tay vao o ky. Ten va chu ky KHONG vao du lieu thuc nghiem:
	di hang doi rieng (kho.luuDongY) sang Sheet dong y rieng. Phu huynh ky theo danh sach GVCN
	(nguoi huong dan da danh dau o man hinh dau).
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { PHIEU_DONG_Y as P } from '../cau-hinh';
	import { kho } from '../kho.svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Eraser from '@lucide/svelte/icons/eraser';

	let { onXong, onTuChoi }: { onXong: () => void; onTuChoi: (lyDo: string) => void } = $props();

	let tick = $state<boolean[]>(P.tick.map(() => false));
	let hoTen = $state('');
	let lop = $state('');
	let namSinh = $state('');
	let coChuKy = $state(false);
	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = null;
	let dangVe = false;
	let truoc: { x: number; y: number } | null = null;

	const namHopLe = $derived(/^(19|20)\d\d$/.test(namSinh.trim()));
	const du = $derived(tick.every(Boolean) && hoTen.trim().length >= 3 && lop.trim().length >= 1 && namHopLe && coChuKy);

	onMount(() => {
		const tl = window.devicePixelRatio || 1;
		const r = canvas.getBoundingClientRect();
		canvas.width = Math.round(r.width * tl);
		canvas.height = Math.round(r.height * tl);
		ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.scale(tl, tl);
		ctx.lineWidth = 2.4;
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		ctx.strokeStyle = '#111827';
	});

	function diem(e: PointerEvent) {
		const r = canvas.getBoundingClientRect();
		return { x: e.clientX - r.left, y: e.clientY - r.top };
	}
	function xuong(e: PointerEvent) {
		e.preventDefault();
		canvas.setPointerCapture(e.pointerId);
		dangVe = true;
		truoc = diem(e);
	}
	function di(e: PointerEvent) {
		if (!dangVe || !ctx || !truoc) return;
		e.preventDefault();
		const p = diem(e);
		ctx.beginPath();
		ctx.moveTo(truoc.x, truoc.y);
		ctx.lineTo(p.x, p.y);
		ctx.stroke();
		if (Math.hypot(p.x - truoc.x, p.y - truoc.y) > 0.5) coChuKy = true;
		truoc = p;
	}
	function len() {
		dangVe = false;
		truoc = null;
	}
	function xoaChuKy() {
		ctx?.clearRect(0, 0, canvas.width, canvas.height);
		coChuKy = false;
	}

	function ky(e: SubmitEvent) {
		e.preventDefault();
		if (!du) return;
		kho.luuDongY({
			ho_ten: hoTen.trim(),
			lop: lop.trim(),
			nam_sinh: namSinh.trim(),
			phien_ban_phieu: P.phien_ban,
			cac_y: tick.map((x) => (x ? 1 : 0)).join(''),
			noi_dung: noiDungPhieu(),
			chu_ky: canvas.toDataURL('image/png')
		});
		onXong();
	}

	/** Ban chu cua phieu dung nhu man hinh (gui kem de in PDF) */
	function noiDungPhieu(): string {
		return [
			`Tên dự án: ${P.ten_du_an}`,
			`Học sinh thực hiện dự án: ${P.hoc_sinh}`,
			`Mục tiêu của dự án: ${P.muc_tieu}`,
			`Nếu đồng ý, người tham gia sẽ: ${P.viec_can_lam.join(' ')}`,
			`Thời gian tham gia dự án: ${P.thoi_gian}`,
			`Nguy cơ hoặc lợi ích: ${P.nguy_co_loi_ich}`,
			`Bảo mật thông tin: ${P.bao_mat.join(' ')}`,
			`Nếu có thắc mắc, liên hệ ${P.lien_he}`,
			P.tu_nguyen,
			...P.tick.map((y, j) => `[${tick[j] ? 'x' : ' '}] ${y}`),
			'Bằng việc ký tên vào phiếu này, tôi hiểu rõ các thông tin được cung cấp và sự tham gia của tôi là hoàn toàn tự nguyện.'
		].join('\n');
	}

	function tuChoi() {
		if (confirm('Bạn không muốn tham gia? Lượt này sẽ dừng và không ghi gì thêm.')) onTuChoi('khong-dong-y');
	}
</script>

<form class="the phieu" onsubmit={ky} data-testid="man-dong-y">
	<p class="nhan-nho">Phiếu đồng ý tham gia nghiên cứu</p>
	<h1>Trước khi bắt đầu</h1>

	<dl>
		<dt>Tên dự án</dt>
		<dd>{P.ten_du_an}</dd>
		<dt>Học sinh thực hiện</dt>
		<dd>{P.hoc_sinh}</dd>
		<dt>Mục tiêu</dt>
		<dd>{P.muc_tieu}</dd>
		<dt>Nếu đồng ý, bạn sẽ</dt>
		<dd><ul>{#each P.viec_can_lam as v (v)}<li>{v}</li>{/each}</ul></dd>
		<dt>Thời gian</dt>
		<dd>{P.thoi_gian}</dd>
		<dt>Nguy cơ, lợi ích</dt>
		<dd>{P.nguy_co_loi_ich}</dd>
		<dt>Bảo mật</dt>
		<dd><ul>{#each P.bao_mat as v (v)}<li>{v}</li>{/each}</ul></dd>
		<dt>Thắc mắc</dt>
		<dd>Liên hệ {P.lien_he}</dd>
	</dl>
	<p class="tu-nguyen">{P.tu_nguyen}</p>

	<div class="cac-tick">
		{#each P.tick as y, j (y)}
			<label class="tick"><input type="checkbox" bind:checked={tick[j]} data-testid="tick-dong-y" /> {y}</label>
		{/each}
	</div>

	<div class="ba-o">
		<label><span>Họ và tên</span><input bind:value={hoTen} autocomplete="off" data-testid="o-ho-ten" /></label>
		<label><span>Lớp</span><input bind:value={lop} autocomplete="off" data-testid="o-lop" /></label>
		<label><span>Năm sinh</span><input bind:value={namSinh} inputmode="numeric" maxlength="4" placeholder="2010" autocomplete="off" data-testid="o-nam-sinh" /></label>
	</div>

	<div class="o-ky">
		<div class="dau-ky">
			<span>Chữ ký của bạn</span>
			<button type="button" class="nut-chu" onclick={xoaChuKy}><Eraser size={16} /> Ký lại</button>
		</div>
		<canvas
			bind:this={canvas}
			onpointerdown={xuong}
			onpointermove={di}
			onpointerup={len}
			onpointercancel={len}
			aria-label="Ô ký tên: dùng ngón tay hoặc bút ký vào đây"
			data-testid="o-chu-ky"
		></canvas>
	</div>

	<p class="nho">Bằng việc ký tên, bạn hiểu rõ các thông tin trên và tham gia hoàn toàn tự nguyện. Phụ huynh đã ký theo danh sách của GVCN.</p>

	<div class="cuoi">
		<button type="button" class="nut vien" onclick={tuChoi}>Mình không tham gia</button>
		<button class="nut" type="submit" disabled={!du} data-testid="ky-dong-y">Ký và bắt đầu <ArrowRight size={18} /></button>
	</div>
</form>

<style>
	.phieu {
		max-width: 760px;
		margin-inline: auto;
		display: grid;
		gap: 14px;
	}
	h1,
	p {
		margin: 0;
	}
	dl {
		margin: 0;
		display: grid;
		grid-template-columns: 9.5em 1fr;
		gap: 6px 12px;
		font-size: 0.95rem;
	}
	dt {
		font-weight: 800;
		color: var(--chu-phu);
	}
	dd {
		margin: 0;
	}
	dd ul {
		margin: 0;
		padding-left: 1.1em;
	}
	.tu-nguyen {
		padding: 10px 14px;
		border-radius: var(--bo-nho);
		background: var(--xanh-nhat);
		font-weight: 700;
	}
	.cac-tick {
		display: grid;
		gap: 8px;
	}
	.tick {
		display: flex;
		gap: 10px;
		align-items: flex-start;
		font-weight: 750;
		cursor: pointer;
	}
	.tick input {
		width: 22px;
		height: 22px;
		flex: none;
	}
	.ba-o {
		display: grid;
		grid-template-columns: 2fr 1fr 1fr;
		gap: 10px;
	}
	label span,
	.dau-ky span {
		display: block;
		font-weight: 800;
		margin-bottom: 4px;
	}
	input:not([type='checkbox']) {
		width: 100%;
		padding: 10px 12px;
		border-radius: var(--bo-nho);
		border: 2px solid var(--vien);
		background: var(--the);
		color: var(--chu);
		font: inherit;
		font-size: 1.05rem;
		box-sizing: border-box;
	}
	.dau-ky {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	canvas {
		width: 100%;
		height: 160px;
		border-radius: var(--bo-nho);
		border: 2px dashed var(--vien);
		background: #fff;
		touch-action: none;
		display: block;
	}
	.nut-chu {
		border: none;
		background: none;
		color: var(--chu-phu);
		font: inherit;
		display: inline-flex;
		gap: 4px;
		align-items: center;
		cursor: pointer;
	}
	.nho {
		color: var(--chu-phu);
		font-size: 0.88rem;
	}
	.cuoi {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
	}
	@media (max-width: 620px) {
		dl {
			grid-template-columns: 1fr;
		}
		.ba-o {
			grid-template-columns: 1fr 1fr;
		}
		.ba-o label:first-child {
			grid-column: 1 / -1;
		}
	}
</style>
