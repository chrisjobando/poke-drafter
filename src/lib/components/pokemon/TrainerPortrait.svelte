<script module lang="ts">
	import { defaultPortrait, type Portrait } from '#lib/db/schema/PortraitSchema.ts';

	type Shades = [string, string, string, string];
	export const colors: { [K in 'skin' | 'hair' | 'outfit']: Record<Portrait[K], Shades> } = {
		skin: {
			Porcelain: ['#9b6055', '#dd9f82', '#ffddbb', '#fff0d9'],
			Honey: ['#815344', '#c78b67', '#ffd4a5', '#ffe7c1'],
			Bronze: ['#884941', '#c97b64', '#ffba94', '#ffdec3'],
			Umber: ['#552d2d', '#98503b', '#c87a52', '#e79a69'],
			Espresso: ['#381f28', '#69362e', '#935037', '#b86c50']
		},
		hair: {
			Ink: ['#191628', '#302c47', '#46435b', '#67677d'],
			Chestnut: ['#32202b', '#674338', '#995a42', '#bd7d54'],
			Auburn: ['#512131', '#843634', '#ba4e34', '#e68454'],
			Blond: ['#5c3432', '#a85c30', '#e6a234', '#ffdc76'],
			Silver: ['#37344b', '#716984', '#abb3cb', '#e3ebfc'],
			Indigo: ['#201c48', '#423787', '#7164ce', '#b9a9ff'],
			Rose: ['#60233e', '#a83860', '#e57699', '#ffc2d0']
		},
		outfit: {
			Scarlet: ['#6f2833', '#ba373b', '#f6514d', '#ff7966'],
			Amber: ['#713123', '#b75421', '#ef8c25', '#ffcb48'],
			Pine: ['#1b413c', '#24734f', '#46a761', '#86d782'],
			Cobalt: ['#24335a', '#325495', '#508ad0', '#85bfe9'],
			Violet: ['#462867', '#643792', '#9457d2', '#c797f9'],
			Teal: ['#103e46', '#12656d', '#209b9c', '#60e3dc'],
			Graphite: ['#161c29', '#323947', '#535d72', '#a1aec4']
		}
	};

	// Each character is one pixel. The cap and jacket share the same XxCc shades.
	const cap = [
		'................................',
		'................................',
		'.............xxxxxx.............',
		'...........xxccCCCCxx...........',
		'..........xccCCCCCCxxX..........',
		'.........xccCCCCCCxxxxX.........',
		'.........xCWWWCCCxxxxxX.........',
		'........xcWWwwWxxxxxxxX.........'
	];
	const heads = {
		Swept: [
			'........xWWCCwwxxxxXXXK.........',
			'........xwCCCxwxxxXgGNNH........',
			'........gWWWWwwGnHHHHHH.........',
			'......gWWWwwwGGnNhAhHhHH........',
			'......nGGGnnnnNHFhAhHhH.........',
			'.........hWKFFFKWshhSsHH........',
			'.........sWGfffGWFHFfShhH.......',
			'.........sfffffffFsSsShH........',
			'..........sfsfffFFsSShH.........',
			'..........sFFsFFssSHH...........',
			'...........sFFFssSS.............',
			'............ssSSSssNnG..........',
			'..........nGGNssssNggGn.........',
			'.........nGgnNFFsngwGnN.........',
			'........nGgnNWsgwGnNNnNN........',
			'.......nGNnCNWgnNXCNggGnN.......'
		],
		Long: [
			'........xWWCCwwxxxxXXXK.........',
			'........xwCCCxwxxxXgGNNH........',
			'.......HgWWWWwwGnHHHHHHhH.......',
			'......gWWWwwwGGnNAAahhHHhH......',
			'......nGnnnnnnnnNAAahhHAAhH.....',
			'.......HAHWKFFFKWhAahsHHaAAH....',
			'.......HAHWGfffGWhAahShhHaAhH...',
			'.......HhHfffffffhAhHShHAAAhH...',
			'.......HhHsfsfffFhAhShHAAaAAhH..',
			'......HAhHsFFsFFshhHHhAAAAAAhhH.',
			'......HhhH.sFFFsshH..HhhAAAAAhH.',
			'......HHH...ssSSSHsNnGhhAAAAhH..',
			'..........nGGNssssNggGnhhAAhH...',
			'.........nGgnNFFsngwGnNhhhhH....',
			'........nGgnNWsgwGnNNnNNhhH.....',
			'.......nGNnCNWgnNXCNggGnNH......'
		],
		Braids: [
			'........xWWCCwwxxxxXXXK.........',
			'........xwCCCxwxxxXgGNNH........',
			'........gWWWWwwGnHHHHHHh........',
			'......gWWWwwwGGnNhAhHhHhH.......',
			'......nGGGnnnnNHFsHAhAhHH.......',
			'.......HhHWKFFFKWshhSsHH........',
			'.......HAHWGfffGWFHFfShhH.......',
			'.......HhHfffffffFsSsShH........',
			'......HhAHsfsfffFFsSShAHH.......',
			'......HAhHsFFsFFssSHHAhHH.......',
			'.......HhH.sFFFssSS.HhAHH.......',
			'......HhAH..ssSSSssNnHAhH.......',
			'......HAhHnGGNssssNggHhAH.......',
			'.......HhHGgnNFFsngwGnHhH.......',
			'.......xCxgnNWsgwGnNNnxCx.......',
			'.......HhHnCNWgnNXCNggHhH.......'
		],
		Curls: [
			'........xWWCCwwxxxxXXXKH........',
			'........xwCCCxwxxxXgGNNH........',
			'........gWWWWwwGnHHHHHh.........',
			'......gWWWwwwGGnNhAhHaaAH.......',
			'......nGGGnnnnNHFsHAhAhH........',
			'.........hWKFFFKWsHhSshH........',
			'.........sWGfffGWFHFfSAhH.......',
			'.........sfffffffFsSsShHH.......',
			'..........sfsfffFFsSShhH........',
			'..........sFFsFFssSHhHH.........',
			'...........sFFFssSSHH...........',
			'............ssSSSssNnG..........',
			'..........nGGNssssNggGn.........',
			'.........nGgnNFFsngwGnN.........',
			'........nGgnNWsgwGnNNnNN........',
			'.......nGNnCNWgnNXCNggGnN.......'
		]
	};
	const jacket = [
		'......nNNgnCNnNXCCNggnNxxN......',
		'.....NcCNgncWNxCccNggnXcccX.....',
		'.....NCxNGncWnCccCNggnXcCCCX....',
		'....NcCxNGnWnCCCCNggnNXcCCCX....',
		'....NCCxNGnWnCCCCNggnNxCCCCCX...',
		'...NcCCxNnnnCCxxXNggnNxxCCCCX...',
		'...NCCxxNnnNCCxXXNggnNxxCCCxxX..',
		'..KCCxxxNNNNCxxXXNGGnNXxxCCxxX..'
	];

	// Combine horizontal runs into one SVG stroke per shade instead of a node per pixel.
	function sprite(cut: Portrait['cut'], style: Portrait['style']) {
		const rows = [...cap, ...heads[cut], ...jacket];
		if (style === 'Feminine') {
			rows[17] = rows[17].slice(0, 12) + 'rr' + rows[17].slice(14);
		} else if (style === 'Masculine') {
			rows[12] = rows[12].slice(0, 10) + 'HHnnHHH' + rows[12].slice(17);
			rows[18] = rows[18].slice(0, 15) + 'F' + rows[18].slice(16);
		}
		const paths: Record<string, string> = {};
		rows.forEach((row, y) => {
			for (const run of row.matchAll(/([A-Za-z])\1*/g)) {
				const shade = run[1];
				paths[shade] = (paths[shade] ?? '') + `M${run.index} ${y}h${run[0].length}`;
			}
		});
		return paths;
	}
</script>

<script lang="ts">
	interface Props {
		portrait?: Portrait | null;
		size?: number;
	}
	const { portrait, size = 32 }: Props = $props();
	const look = $derived(portrait ?? defaultPortrait);
	const paths = $derived(sprite(look.cut, look.style));
	const palette = $derived.by(() => {
		const [S, s, F, f] = colors.skin[look.skin];
		const [H, h, A, a] = colors.hair[look.hair];
		const [X, x, C, c] = colors.outfit[look.outfit];
		return {
			S,
			s,
			F,
			f,
			H,
			h,
			A,
			a,
			X,
			x,
			C,
			c,
			K: '#100e1b',
			N: '#202944',
			n: '#3e5271',
			G: '#6889a6',
			g: '#94c4df',
			W: '#fffbfb',
			w: '#d1d4dc',
			r: '#b65154'
		};
	});
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 32 32"
	shape-rendering="crispEdges"
	aria-hidden="true"
	class="shrink-0"
	fill="none"
>
	<g transform={look.cut === 'Curls' ? 'translate(32 .5) scale(-1 1)' : 'translate(0 .5)'}>
		{#each Object.entries(palette) as [shade, stroke] (shade)}
			{#if paths[shade]}<path {stroke} d={paths[shade]} />{/if}
		{/each}
	</g>
</svg>
