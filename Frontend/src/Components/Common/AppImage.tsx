import React, { useMemo, useState } from 'react';
import { Image, type ImageProps } from 'expo-image';
import { optimizedImageSource, type ImageSize, type ImageVariants } from '../../utils/imageDelivery';
type Props = ImageProps & { size?: ImageSize; variants?: ImageVariants };
export default function AppImage({ source, size = 'card', variants, style, onError, resizeMode, contentFit, ...props }: Props) {
 const optimized = useMemo(() => optimizedImageSource(source, size, variants) as ImageProps['source'], [source, size, variants]);
 const key = typeof optimized === 'string' ? optimized : optimized && typeof optimized === 'object' && 'uri' in optimized ? String(optimized.uri) : String(optimized);
 const [failedKey, setFailedKey] = useState<string | null>(null);
 return <Image cachePolicy="disk" allowDownscaling enforceEarlyResizing transition={0} contentFit={contentFit || (resizeMode === 'stretch' ? 'fill' : resizeMode === 'center' ? 'none' : resizeMode === 'repeat' ? 'cover' : resizeMode) || 'cover'} recyclingKey={key} placeholder={{ blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj' }} {...props} source={failedKey === key ? null : optimized} style={[{ backgroundColor: '#211B10' }, style]} onError={event => { setFailedKey(key); onError?.(event); }} />;
}
