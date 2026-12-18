<!--
	Nghi truoc bai sau (D4 buoc 7): het gio tu chuyen, khong bam qua duoc (de moi nguoi nghi
	nhu nhau, tranh "nho tam" ngay sau khi hoc). Moc het gio luu trong phien -> F5 van dung gio.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { kho } from '../kho.svelte';
	import DongHo from './DongHo.svelte';
	import Coffee from '@lucide/svelte/icons/coffee';

	let { thoiGian, onXong }: { thoiGian: number; onXong: () => void } = $props();
	let daXong = false;

	onMount(() => {
		if (!kho.phien!.hetGio) kho.datHetGio(Date.now() + thoiGian * 1000);
	});

	function het() {
		if (daXong) return;
		daXong = true;
		kho.ghi({ buoc: 'nghi', su_kien: 'het-nghi', ms: thoiGian * 1000 });
		onXong();
	}
</script>

<section class="the nghi" data-testid="man-nghi">
	<Coffee size={48} />
	<h1>Nghỉ một chút nhé</h1>
	<p>Đứng dậy vươn vai, uống nước. Đừng tập ký trong lúc nghỉ. Hết giờ web sẽ tự sang phần cuối.</p>
	<DongHo hetGio={kho.phien?.hetGio ?? Date.now() + thoiGian * 1000} {thoiGian} onHet={het} />
</section>

<style>
	.nghi {
		max-width: 560px;
		margin-inline: auto;
		display: grid;
		justify-items: center;
		gap: 14px;
		text-align: center;
	}
	h1,
	p {
		margin: 0;
	}
	p {
		color: var(--chu-phu);
	}
</style>
