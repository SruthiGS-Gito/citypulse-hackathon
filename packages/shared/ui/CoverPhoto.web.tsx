import { createElement } from 'react';
import { View } from 'react-native';
// Internal but stable: the same registry react-native-web's own <Image> reads bundled assets from.
import { getAssetByID } from 'react-native-web/dist/modules/AssetRegistry';
import type { Photo } from '../photo';
import type { CoverPhotoProps } from './CoverPhoto';


export type { CoverPhotoProps } from './CoverPhoto';

function uriOf(source: Photo['source']): string | undefined {
  if (typeof source === 'number') {
    const a = getAssetByID(source) as { httpServerLocation: string; name: string; type: string } | null;
    return a ? `${a.httpServerLocation}/${a.name}.${a.type}` : undefined;
  }
  if (typeof source === 'string') return source;
  if (source && !Array.isArray(source) && typeof (source as { uri?: string }).uri === 'string') return (source as { uri: string }).uri;
  return undefined;
}

/** Web: a real <img> with native lazy loading, async decoding and object-fit (same props as native). */
export function CoverPhoto({ photo, height, style, fit = 'cover' }: CoverPhotoProps) {
  const src = uriOf(photo.source);
  return (
    <View style={[{ height, width: '100%', overflow: 'hidden' }, style]}>
      {src
        ? createElement('img', {
            src,
            alt: photo.alt,
            loading: 'lazy',
            decoding: 'async',
            width: photo.width,
            height: photo.height,
            draggable: false,
            style: {
              width: '100%',
              height: '100%',
              objectFit: fit,
              objectPosition: `50% ${Math.round(photo.focusY * 100)}%`,
              display: 'block',
            },
          })
        : null}
    </View>
  );
}
