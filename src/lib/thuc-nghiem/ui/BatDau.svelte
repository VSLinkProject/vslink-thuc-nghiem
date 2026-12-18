<!--
	Man hinh dau (nguoi huong dan): nhap ma + so may, doi chieu danh sach phu huynh da ky.
	DONG_Y_TREN_WEB = true -> ban tham gia doc va ky phieu o man hinh sau (DongY.svelte);
	false -> dung phieu giay, chi tick dong y nhanh o day.
-->
<script lang="ts">
	import { kho } from '../kho.svelte';
	import { docMa } from '../logic';
	import { DONG_Y_TREN_WEB, PHIEN_BAN } from '../cau-hinh';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';

	let ma = $state('');
	let may = $state(kho.may);
	let dongY = $state(DONG_Y_TREN_WEB);
	let phuHuynh = $state(false);
	const laThat = $derived(docMa(ma)?.loai === 'P');
	let loi = $state<string | null>(null);

	function batDau(e: SubmitEvent) {
		e.preventDefault();
		if (!dongY) return;
		kho.datMay(may);
		loi = kho.batDau(ma, phuHuynh);
	}
</script>

<form class="the bat-dau" onsubmit={batDau}>
	<p class="nhan-nho">VSLink · Thực nghiệm học ký hiệu · {PHIEN_BAN}</p>
	<h1>Chào bạn!</h1>

	<div class="hai-o">
		<label>
			<span>Mã người tham gia</span>
			<input bind:value={ma} placeholder="P001" autocomplete="off" autocapitalize="characters" required data-testid="o-ma" />
		</label>
		<label>
			<span>Máy</span>
			<input bind:value={may} placeholder="M1" autocomplete="off" required data-testid="o-may" />
		</label>
	</div>
	<p class="nho">Người hướng dẫn nhập mã P001, P002… theo thứ tự. Chạy thử dùng mã T001, T002… (dữ liệu được đánh dấu để loại ra).</p>

	{#if laThat}
		<label class="tick phu-huynh">
			<input type="checkbox" bind:checked={phuHuynh} data-testid="phu-huynh" />
			Người hướng dẫn: đã đối chiếu, phụ huynh của bạn này đã ký danh sách đồng ý (GVCN).
		</label>
	{/if}

	{#if !DONG_Y_TREN_WEB}
	<div class="dong-y">
		<h2>Thông tin cho bạn</h2>
		<ul>
			<li>Nhóm VSLink (Trường Phổ thông Năng khiếu) đang tìm hiểu cách giúp người nghe học ngôn ngữ ký hiệu Việt Nam.</li>
			<li>Bạn sẽ học 12 từ ký hiệu và làm vài câu hỏi ngắn, khoảng 30 phút.</li>
			<li>Web chỉ ghi mã, câu trả lời và kết quả nhận dạng. Không ghi tên, không lưu hình ảnh hay video.</li>
			<li>Bạn có thể dừng bất cứ lúc nào, chỉ cần báo người hướng dẫn.</li>
		</ul>
		<label class="tick">
			<input type="checkbox" bind:checked={dongY} data-testid="dong-y" />
			Mình đã đọc và đồng ý tham gia.
		</label>
	</div>
	{/if}

	{#if loi}<p class="loi" role="alert">{loi}</p>{/if}
	<button class="nut" type="submit" disabled={!dongY || !ma.trim() || (laThat && !phuHuynh)} data-testid="bat-dau">
		Bắt đầu <ArrowRight size={18} />
	</button>
</form>

<style>
	.bat-dau {
		max-width: 640px;
		margin-inline: auto;
		display: grid;
		gap: 14px;
	}
	h1,
	h2,
	p {
		margin: 0;
	}
	h2 {
		font-size: 1.05rem;
		margin-bottom: 6px;
	}
	.hai-o {
		display: grid;
		grid-template-columns: 2fr 1fr;
		gap: 12px;
	}
	label span {
		display: block;
		font-weight: 800;
		margin-bottom: 4px;
	}
	input:not([type='checkbox']) {
		width: 100%;
		padding: 12px 14px;
		border-radius: var(--bo-nho);
		border: 2px solid var(--vien);
		background: var(--the);
		color: var(--chu);
		font: inherit;
		font-size: 1.2rem;
		font-weight: 800;
		box-sizing: border-box;
	}
	.nho {
		color: var(--chu-phu);
		font-size: 0.88rem;
	}
	.dong-y {
		padding: 14px 16px;
		border-radius: var(--bo-vua);
		background: var(--xanh-nhat);
	}
	ul {
		margin: 0 0 10px;
		padding-left: 1.2em;
		display: grid;
		gap: 4px;
	}
	.tick {
		display: flex;
		gap: 10px;
		align-items: center;
		font-weight: 800;
		cursor: pointer;
	}
	.tick input {
		width: 22px;
		height: 22px;
	}
	.phu-huynh {
		padding: 12px 14px;
		border-radius: var(--bo-vua);
		background: var(--vang-nhat, #fff7e0);
	}
	.loi {
		padding: 10px 14px;
		border-radius: var(--bo-nho);
		background: var(--do-nhat);
		color: var(--do-chu);
		font-weight: 750;
	}
</style>
