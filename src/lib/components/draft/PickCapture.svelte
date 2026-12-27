<script module lang="ts">
	type Sprite = { avatar_url?: string | null };
	export type PlayerCapture = Sprite & { name: string; portrait: DOMRect };
	export type Capture = PlayerCapture | (Sprite & { name: string; trainer: string });
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { capitalizeFirstLetter } from '#lib/utils.ts';

	interface Props {
		capture: Capture;
		onfinish: () => void;
	}

	const { capture, onfinish }: Props = $props();
	let failedUrl = $state<string | null>();
	const sprite = $derived(capture.avatar_url !== failedUrl ? capture.avatar_url : undefined);
	let layer: HTMLDivElement;
	let floating = $state(false);
	let capsule: SVGSVGElement;
	let sparks: HTMLDivElement;

	onMount(() => {
		const animations: Animation[] = [];
		let events: AbortController | undefined;
		let follow: ReturnType<typeof setTimeout> | undefined;
		let restoreIcon = () => {};
		let stopped = false;

		function cleanup() {
			if (stopped) return;
			stopped = true;
			restoreIcon();
			clearTimeout(follow);
			events?.abort();
			for (const animation of animations) {
				animation.onfinish = null;
				animation.oncancel = null;
				animation.cancel();
			}
		}

		function finishCapture() {
			if (stopped) return;
			cleanup();
			onfinish();
		}

		try {
			const motion = matchMedia('(prefers-reduced-motion: reduce)');
			const board = layer.parentElement!;
			const slot = board.querySelector<HTMLElement>(
				`.party [data-pick="${CSS.escape(capture.name)}"]`
			);
			const team = slot?.closest('.party');
			const icon = slot?.querySelector<HTMLElement>('.party-icon');
			if (motion.matches || document.hidden || !team || !slot || !icon || !layer.animate) {
				finishCapture();
				return;
			}

			// Measure the committed slot, including the stagger, before applying any motion.
			const bounds = layer.getBoundingClientRect();
			const frame = layer.closest('[data-preview-frame]')?.getBoundingClientRect();
			// DOMRects are scaled in the local preview; animation offsets are in layout pixels.
			const scale = frame ? bounds.width / layer.offsetWidth : 1;
			const target = icon.getBoundingClientRect();
			const endX = (target.left + target.width / 2 - bounds.left) / scale;
			const endY = (target.top + target.height / 2 - bounds.top) / scale;
			const ease = 'cubic-bezier(.2,.75,.25,1)';

			// Only the icon waits for the sparks; committed text and announcements stay immediate.
			const placeholder = icon.cloneNode(false) as HTMLElement;
			placeholder.textContent = `0${Array.from(slot.parentElement!.children).indexOf(slot) + 1}`;
			placeholder.setAttribute('aria-hidden', 'true');
			const originalStyle = icon.getAttribute('style');
			let restored = false;
			restoreIcon = () => {
				if (restored) return;
				restored = true;
				if (originalStyle === null) icon.removeAttribute('style');
				else icon.setAttribute('style', originalStyle);
				placeholder.remove();
			};
			icon.before(placeholder);
			icon.style.display = 'none';

			function play(element: Element, frames: Keyframe[], duration: number, delay = 0) {
				const animation = element.animate(frames, { duration, delay, fill: 'both' });
				animations.push(animation);
				animation.oncancel = finishCapture;
				return animation;
			}

			let landing: number;
			let reveal: HTMLElement | undefined;
			if ('portrait' in capture) {
				const display = layer.querySelector<HTMLElement>('.display')!;
				const mark = display.querySelector('.mark')!;
				const start = capture.portrait;
				const screen = board.querySelector('.dex-screen');
				const panel = screen?.getBoundingClientRect() ?? start;
				const x = (panel.left + panel.width / 2 - bounds.left) / scale;
				const y = (panel.top + panel.height / 2 - bounds.top) / scale;
				const dx = endX - x;
				const dy = endY - y;
				const zoom = screen ? 540 : 300;
				const flight = screen ? 560 : 390;
				landing = zoom + flight;
				Object.assign(display.style, {
					left: `${x}px`,
					top: `${y}px`,
					width: `${panel.width / scale}px`,
					height: `${panel.height / scale}px`
				});
				const fromX = (start.left + start.width / 2 - bounds.left) / scale - x;
				const fromY = (start.top + start.height / 2 - bounds.top) / scale - y;
				play(display, [{ opacity: 1, offset: 0.78 }, { opacity: 0 }], screen ? landing : zoom);
				play(
					mark,
					[
						{ transform: `translate(${fromX}px, ${fromY}px) scale(1)`, easing: ease },
						{ transform: `scale(${screen ? 2.6 : 1.45})`, offset: 0.53 },
						{
							transform: `scale(${screen ? 2.4 : 1.35})`,
							opacity: 1,
							filter: 'brightness(1)',
							offset: 0.67,
							easing: 'ease-in'
						},
						{ transform: 'scale(.06)', opacity: 0, filter: 'brightness(2.5)' }
					],
					zoom
				);

				capsule.style.left = `${x}px`;
				capsule.style.top = `${y}px`;
				const pose = (t: number, lift: number, scale: number, angle: number) =>
					`translate(${dx * t}px, ${dy * t - lift}px) rotate(${angle}deg) scale(${scale})`;
				const tilt = dx < 0 ? -24 : 24;
				play(
					capsule,
					[
						{ transform: pose(0, 0, 0, 0), easing: ease },
						{ transform: pose(0, 0, 1.18, 0), offset: 0.14 },
						{ transform: pose(0, 0, 1, 0), offset: 0.22, easing: 'ease-out' },
						{
							transform: pose(0.27, screen ? dy * 0.27 + 38 : 32, 1.06, tilt),
							offset: 0.42,
							easing: 'ease-in'
						},
						{ transform: pose(0.9, dy * 0.08, 0.92, -tilt / 2), offset: 0.76 },
						{ transform: pose(1, 0, 0.82, 0), offset: 0.8, easing: 'ease-out' },
						{ transform: pose(1, 28, 0.93, 0), offset: 0.9, easing: 'ease-in' },
						{ transform: pose(1, 0, 0.85, 0) }
					],
					flight + 150,
					zoom - 150
				);
				follow = setTimeout(() => {
					slot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
				}, zoom);
			} else {
				landing = 360;
				const opening = board.querySelector<HTMLElement>('.dex:not(.closed) .dex-shell');
				const expansion = opening ? opening.offsetHeight - opening.parentElement!.offsetHeight : 0;
				floating =
					target.top < (frame?.top ?? 0) ||
					target.bottom + expansion * scale > (frame?.bottom ?? window.innerHeight);
				if (floating) {
					// Autoplay must not drag the viewer away from the controls.
					reveal = layer.querySelector<HTMLElement>('.summary')!;
				} else {
					capsule.style.left = `${endX}px`;
					capsule.style.top = `${endY}px`;
				}
				play(
					capsule,
					[
						{
							transform: 'translateY(-78px) rotate(-20deg) scale(.6)',
							opacity: 0,
							easing: 'ease-in'
						},
						{ opacity: 1, offset: 0.23 },
						{ transform: 'translateY(0) scale(.8)', offset: 0.64, easing: 'ease-out' },
						{
							transform: 'translateY(-12px) rotate(6deg) scale(.9)',
							offset: 0.82,
							easing: 'ease-in'
						},
						{ transform: 'translateY(0) scale(.85)' }
					],
					landing
				);
			}

			for (const half of capsule.children) {
				const direction = half.classList.contains('top') ? -1 : 1;
				play(
					half,
					[
						{ transform: 'none', opacity: 1, easing: ease },
						{
							transform: `translateY(${direction * 30}px) rotate(${direction * 16}deg)`,
							opacity: 0
						}
					],
					200,
					landing
				);
			}
			if (!floating) {
				sparks.style.left = `${endX}px`;
				sparks.style.top = `${endY}px`;
			}
			const settle = play(
				sparks,
				[
					{ transform: 'scale(.1)', opacity: 0 },
					{ transform: 'scale(.72)', opacity: 1, offset: 0.35 },
					{ transform: 'scale(1.15)', opacity: 0 }
				],
				320,
				landing
			);
			settle.onfinish = restoreIcon;
			// The committed slot stays stationary; only its decorative duplicate reveals.
			if (reveal) {
				for (const child of reveal.children) {
					play(child, [{ opacity: 0 }, { opacity: 1 }], 120, landing + 40);
				}
				play(
					reveal,
					[{ scale: '1', easing: ease }, { scale: '1.04', offset: 0.42 }, { scale: '1' }],
					320,
					landing + 20
				);
			}
			const finish = floating ? play(layer, [{ opacity: 1 }, { opacity: 0 }], 160, 1120) : settle;
			finish.onfinish = finishCapture;

			events = new AbortController();
			const options = { signal: events.signal };
			motion.addEventListener('change', finishCapture, options);
			window.addEventListener('resize', finishCapture, options);
			window.addEventListener('pointerdown', finishCapture, options);
			window.addEventListener('wheel', finishCapture, options);
			window.addEventListener('keydown', finishCapture, options);
			document.addEventListener('visibilitychange', finishCapture, options);
		} catch {
			finishCapture();
		}
		return cleanup;
	});
</script>

<div
	class={['capture', { opponent: 'trainer' in capture, floating }]}
	bind:this={layer}
	aria-hidden="true"
>
	{#snippet face()}
		{#if sprite}
			<img
				src={sprite}
				alt=""
				onerror={(event) => (failedUrl = (event.currentTarget as HTMLImageElement).src)}
			/>
		{:else}
			{capture.name[0].toUpperCase()}
		{/if}
	{/snippet}
	{#if 'portrait' in capture}
		<div class="display">
			<div class="mark">{@render face()}</div>
		</div>
	{:else}
		<div class="summary">
			<span>{@render face()}</span>
			<div class="min-w-0 wrap-anywhere">
				{capture.trainer} picked <strong>{capitalizeFirstLetter(capture.name)}</strong>
			</div>
		</div>
	{/if}
	<svg class="capsule" bind:this={capsule} viewBox="0 0 64 64" width="64" height="64">
		<g>
			<path d="M3 31a29 29 0 0 0 58 0L32 41Z" fill="#fffdf6" />
			<path d="M8 43q32 22 45-9l6-1a27 27 0 0 1-51 10" fill="#c8d7df" stroke="none" />
		</g>
		<g class="top">
			<path d="M3 31a29 29 0 0 1 58 0L32 41Z" fill="#f43b4c" />
			<path d="M4.8 30Q48 43 48 10q9 6 11 20L32 39Z" fill="#b21b39" stroke="none" />
			<path d="M13 22q3-7 11-10" stroke="#fff1da" fill="none" stroke-linecap="round" />
			<circle cx="32" cy="36" r="10" fill="var(--draft-gold)" />
		</g>
	</svg>
	<div class="sparks" bind:this={sparks}>
		{#each [0, 60, 120, 180, 240, 300] as angle (angle)}
			<i style:transform="rotate({angle}deg) translateY(-44px)"></i>
		{/each}
	</div>
</div>

<style>
	.capture {
		position: absolute;
		inset: 0;
		z-index: 4;
		pointer-events: none;
		overflow: clip;
	}
	/* Anchor the drop to the teams while the Pokédex above them unfolds. */
	.opponent {
		top: auto;
		overflow: visible;
	}
	.summary {
		display: none;
	}
	.floating {
		position: fixed;
		inset: auto auto max(20px, env(safe-area-inset-bottom)) 50%;
		translate: -50% 0;
		width: min(18rem, 92vw);
	}
	.floating .summary {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 12px;
		background: var(--ob-surface);
		border: 2px solid var(--draft-gold);
		border-radius: 16px;
		box-shadow: 0 5px 18px #21182938;
	}
	.summary span {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--ob-bg);
		color: var(--ob-focus);
		font: 700 1.5rem var(--ob-heading);
	}
	.floating .capsule,
	.floating .sparks {
		left: 36px;
		top: 50%;
	}
	.display,
	.capsule,
	.sparks {
		position: absolute;
		translate: -50% -50%;
	}
	.display {
		display: grid;
		place-items: center;
		overflow: hidden;
		border-radius: 9px;
		border: 2px solid #211829;
		background:
			repeating-linear-gradient(#355e4a08 0 1px, transparent 1px 4px),
			radial-gradient(circle, light-dark(#fff, #31504e), light-dark(#def1e6, #19272a));
	}
	.mark {
		display: grid;
		place-items: center;
		width: 80px;
		aspect-ratio: 1;
		color: light-dark(#225f58, #97e4d4);
		background: color-mix(in srgb, #45b5a2 14%, var(--ob-surface));
		border: 2px solid currentColor;
		border-radius: 50%;
		box-shadow:
			0 0 0 5px #45b5a23b,
			0 0 25px #8fffe9;
		font: 700 40px/1 var(--ob-heading);
	}
	.mark img,
	.summary img {
		width: 100%;
		height: 100%;
		object-fit: contain;
		image-rendering: pixelated;
	}
	@container app (width < 760px) {
		.display {
			border-radius: 50%;
			overflow: visible;
			border: none;
			background: none;
		}
	}
	.capsule {
		overflow: visible;
		stroke: #201928;
		stroke-width: 4;
		stroke-linejoin: round;
		filter: drop-shadow(0 4px 3px #32152c45);
	}
	.capsule g {
		transform-origin: center;
	}
	.sparks {
		width: 56px;
		aspect-ratio: 1;
		border-radius: 50%;
		box-shadow:
			0 0 24px 6px #ffbf47,
			inset 0 0 24px #fff5ce;
	}
	.sparks i {
		position: absolute;
		inset: 50% auto auto 50%;
		translate: -50% -50%;
		width: 14px;
		height: 22px;
		background: #ffbd36;
		clip-path: polygon(50% 0, 64% 40%, 100% 50%, 64% 60%, 50% 100%, 36% 60%, 0 50%, 36% 40%);
	}
</style>
