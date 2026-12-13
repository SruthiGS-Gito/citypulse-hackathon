import { useState } from 'react';
import { Image, View, type ViewStyle } from 'react-native';
import type { Photo } from '../photo';



export interface CoverPhotoProps {
  photo: Photo;
  height: number | '100%';
  style?: ViewStyle;
  /** "contain" shows the whole photo (fullscreen viewer); default "cover" crops to the box */
  fit?: 'cover' | 'contain';
}

/**
 * "cover" crop with a vertical focus point (RN Image has no object-position on every platform).
 * Web uses CoverPhoto.web.tsx: a real <img loading="lazy"> with object-fit.
 */
export function CoverPhoto({ photo, height, style, fit = 'cover' }: CoverPhotoProps) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const aspect = photo.width / photo.height;
  const imgW = fit === 'contain' ? Math.min(box.w, box.h * aspect) : Math.max(box.w, box.h * aspect);
  const imgH = imgW / aspect;
  const top = fit === 'contain' ? (box.h - imgH) / 2 : Math.min(0, Math.max(box.h - imgH, box.h / 2 - photo.focusY * imgH));
  return (
    <View
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={[{ height, width: '100%', overflow: 'hidden' }, style]}
    >
      {box.w > 0 && (
        <Image
          source={photo.source}
          accessibilityLabel={photo.alt}
          alt={photo.alt}
          style={{ position: 'absolute', width: imgW, height: imgH, top, left: (box.w - imgW) / 2 }}
        />
      )}
    </View>
  );
}
