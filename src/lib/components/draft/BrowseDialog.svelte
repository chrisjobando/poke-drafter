<script lang="ts">
	import { Button } from '@chrisjobando/obando-ui/svelte';
	import { onMount, type Snippet } from 'svelte';

	interface Props {
		children: Snippet;
		onclose: () => void;
	}

	const { children, onclose }: Props = $props();
	const title = $props.id();
	let dialog: HTMLDialogElement;
	let cabinet: HTMLDivElement;
	let monitor: HTMLDivElement;
	let glass: HTMLDivElement;
	let screen: HTMLDivElement;
	let keyboard: HTMLDivElement;
	let animations: Animation[] = [];
	let intro = $state(false);
	let closing = $state(false);

	function finish() {
		dialog.close();
		onclose();
	}

	function powerUp() {
		const { clientWidth: width, clientHeight: height } = dialog;
		if (!width || !height || !cabinet.animate) return;
		intro = true;
		// Show the whole freestanding PC before zooming into its monitor. The base sits below it.
		const size = Math.min(width * 0.72, height * 0.42);
		const compact = `translateY(-${size * 0.39}px) scale(${size / width}, ${size / height})`;
		const parked = `translateX(100%) ${compact}`;
		const timing = { duration: 870, fill: 'both' } as const;
		animations = [
			cabinet.animate(
				[
					{ transform: parked },
					{ transform: parked, offset: 0.21, easing: 'cubic-bezier(.2,.78,.25,1)' },
					{ transform: compact, offset: 0.55 },
					{ transform: compact, offset: 0.64, easing: 'cubic-bezier(.35,0,.16,1)' },
					{ transform: 'none' }
				],
				timing
			),
			monitor.animate(
				[
					{ borderRadius: '18% 18% 0 0', offset: 0 },
					{ borderRadius: '18% 18% 0 0', offset: 0.64 },
					{ borderRadius: '0', offset: 1 }
				],
				timing
			),
			screen.animate(
				[
					{ transform: 'scaleY(.012)', opacity: 0.2 },
					{ transform: 'scaleY(.012)', opacity: 0.7, offset: 0.45 },
					{ transform: 'scaleY(1)', opacity: 1, offset: 0.58 },
					{ transform: 'scale(1)', offset: 0.65 },
					{ transform: 'scale(1.75)', offset: 0.87 },
					{ transform: 'scale(1.75)' }
				],
				timing
			),
			glass.animate(
				[
					{ opacity: 1, visibility: 'visible', offset: 0 },
					{ opacity: 1, visibility: 'visible', offset: 0.8 },
					{ opacity: 0, visibility: 'hidden', offset: 0.96 },
					{ opacity: 0, visibility: 'hidden' }
				],
				timing
			),
			keyboard.animate(
				[
					{ transform: 'scaleY(3)' },
					{ transform: 'scaleY(3)', offset: 0.64, easing: 'ease-out' },
					{ transform: 'none' }
				],
				timing
			)
		];
	}

	function skipIntro() {
		if (!intro) return;
		intro = false;
		for (const animation of animations) animation.finish();
	}

	function close() {
		if (closing || !animations.length) return finish();
		intro = false;
		closing = true;
		for (const animation of animations) {
			animation.playbackRate = -1.6;
			animation.play();
		}
		animations[0].onfinish = finish;
	}

	onMount(() => {
		dialog.showModal();
		const motion = matchMedia('(prefers-reduced-motion: reduce)');
		if (!motion.matches) powerUp();

		function stop() {
			for (const animation of animations) animation.cancel();
			animations = [];
		}
		function interrupt() {
			intro = false;
			stop();
			if (closing) finish();
		}
		motion.addEventListener('change', interrupt);
		window.addEventListener('resize', interrupt);
		return () => {
			window.removeEventListener('resize', interrupt);
			motion.removeEventListener('change', interrupt);
			stop();
			dialog.close();
		};
	});
</script>

<!-- The top layer clips the cabinet as it enters, without moving the board below it. -->
<dialog
	bind:this={dialog}
	class="ob-dialog browse-dialog"
	class:intro
	class:closing
	aria-labelledby={title}
	onpointerdown={skipIntro}
	onkeydown={(event) => {
		if (event.key !== 'Escape') skipIntro();
	}}
	oncancel={(event) => {
		event.preventDefault();
		close();
	}}
>
	<div class="pc-cabinet" bind:this={cabinet}>
		<div class="pc-monitor" bind:this={monitor}>
			<div class="ob-dialog-heading">
				<div class="pc-indicator" aria-hidden="true">
					<span></span><i></i><i></i><i></i>
				</div>
				<h2 id={title}>Browse Pokédex</h2>
				<Button variant="secondary" onclick={close}>Close</Button>
			</div>
			<div class="browse-content" inert={closing}>
				{@render children()}
			</div>
			<div class="pc-glass" aria-hidden="true" bind:this={glass}>
				<div class="pc-screen" bind:this={screen}></div>
			</div>
			<div class="pc-keyboard" aria-hidden="true" bind:this={keyboard}>
				<span></span><i></i>
			</div>
		</div>
		<div class="pc-base" aria-hidden="true">
			<svg viewBox="0 0 100 100" fill="currentColor">
				<path
					d="M50 4 90 18v30Q90 72 50 96 10 72 10 48V18ZM48 21 27 56h19l-4 24 31-40H54l9-19Z"
					fill-rule="evenodd"
				/>
			</svg>
		</div>
	</div>
</dialog>
