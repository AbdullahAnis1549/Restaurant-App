export function secureApiUrl(value: string, development: boolean): string {
 let url: URL; try { url = new URL(value); } catch { throw new Error('Configure a valid backend API URL.'); }
 if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('Use a backend HTTP(S) URL without credentials or query parameters.');
 if (!development && url.protocol !== 'https:') throw new Error('Release builds require an HTTPS backend API URL.');
 return value.replace(/\/+$/, '');
}
