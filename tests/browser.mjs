// The server issues only synthetic trainer identities, never a Supabase session.
export const isBrowser = () => true;
export function createBrowserClient(url, key, { global: { fetch } }) {
	return {
		auth: {
			async getClaims() {
				const claims = await (await fetch('/_test/claims')).json();
				return { data: claims ? { claims } : null };
			},
			onAuthStateChange() {
				return { data: { subscription: { unsubscribe() {} } } };
			}
		},
		channel() {
			const handlers = new Map();
			return {
				on(event, { table, filter }, notify) {
					const [key, value] = filter?.split('=eq.') ?? [];
					handlers.set(table, (row) => {
						if (!filter || row[key] === value) notify({ new: row });
					});
					return this;
				},
				subscribe(status) {
					this.stream = new EventSource('/_test/events');
					this.stream.onopen = () => status('SUBSCRIBED');
					this.stream.onmessage = (event) => {
						const { table, row } = JSON.parse(event.data);
						handlers.get(table)?.(row);
					};
					this.stream.onerror = () => status('CLOSED');
				}
			};
		},
		removeChannel(channel) {
			channel.stream.close();
		}
	};
}

export function createServerClient() {
	throw new Error('Server client requested in browser');
}
