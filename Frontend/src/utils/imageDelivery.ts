export const IMAGE_WIDTHS = { thumb: 160, card: 480, detail: 960, banner: 1280, logo: 192 };
export function imageUrlForSize(input: string, size: ImageSize = 'card') {
 if (typeof input !== 'string' || !input) return input;
 const width = IMAGE_WIDTHS[size] || IMAGE_WIDTHS.card;
 let url; try { url = new URL(input); } catch { return input; }
 if (url.protocol !== 'https:' || url.searchParams.has('__cld_token__') || url.searchParams.has('s') || url.searchParams.has('signature') || url.searchParams.has('token') || url.searchParams.has('Expires') || url.searchParams.has('X-Amz-Signature')) return input;
 if (url.hostname === 'res.cloudinary.com') {
  const match = url.pathname.match(/^(\/[^/]+\/image\/upload\/)(.+)$/);
  if (!match || /^(s--|[^/]*[,!])/.test(match[2])) return input;
  url.pathname = match[1] + 'c_limit,w_' + width + ',h_' + width + '/f_webp,q_auto:eco/' + match[2];
  return url.toString();
 }
 if (url.hostname === 'images.unsplash.com') {
  url.searchParams.set('w', String(width)); url.searchParams.set('h', String(width)); url.searchParams.set('fit', 'max'); url.searchParams.set('dpr', '1'); url.searchParams.set('q', '65'); url.searchParams.set('fm', 'webp'); url.searchParams.delete('auto');
  return url.toString();
 }
 return input;
}

export type ImageSize = keyof typeof IMAGE_WIDTHS;
export type ImageVariants = Partial<Record<ImageSize, string>>;
export function optimizedImageSource(source: unknown, size: ImageSize, variants?: ImageVariants): unknown {
 if (variants?.[size]) return { uri: variants[size] };
 if (typeof source === 'string') return imageUrlForSize(source, size);
 if (source && typeof source === 'object' && !Array.isArray(source) && 'uri' in source && typeof source.uri === 'string') return { ...source, uri: imageUrlForSize(source.uri, size) };
 return source;
}
