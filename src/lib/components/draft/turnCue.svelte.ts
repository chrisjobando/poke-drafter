import { prefersReducedMotion } from 'svelte/motion';

// null is an inactive slot. undefined resets the baseline while reconnecting.
type Slot = () => string | null | undefined;

export function feedbackTiming(node: HTMLElement): KeyframeAnimationOptions {
	const style = getComputedStyle(node);
	const time = style.getPropertyValue('--ob-select').trim();
	const duration = Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000);
	return {
		duration: Number.isFinite(duration) ? duration : 140,
		easing: style.getPropertyValue('--ob-ease').trim() || 'ease-out'
	};
}

function cue(slot: Slot, play: (node: HTMLElement) => Animation | undefined) {
	return (node: HTMLElement) => {
		const current = $derived(slot());
		let previous: ReturnType<Slot>;
		$effect(() => {
			const changed = previous !== undefined && current && current !== previous;
			previous = current;
			if (
				!changed ||
				prefersReducedMotion.current ||
				window.matchMedia('(forced-colors: active)').matches ||
				document.hidden
			)
				return;
			const animation = play(node);
			return () => animation?.cancel();
		});
	};
}

export function turnCue(slot: Slot) {
	return cue(slot, (node) =>
		node
			.querySelector('[data-turn-label]')
			?.animate([{ filter: 'brightness(1.35)' }, { filter: 'brightness(1)' }], feedbackTiming(node))
	);
}

export function badgeCue(slot: Slot) {
	return cue(slot, (node) =>
		node.animate([{ scale: '0.88' }, { scale: '1.06' }, { scale: '1' }], feedbackTiming(node))
	);
}
