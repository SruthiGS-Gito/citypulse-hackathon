import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Linking, Modal, Platform, Pressable, View, type GestureResponderEvent } from 'react-native';
import { creditText, type Photo } from '../photo';
import { useTheme } from '../theme';
import { aspect, palette, radius, space, touch } from '../tokens';
import { CoverPhoto } from './CoverPhoto';
import { Illustration } from './Illustration';
import { Txt } from './Txt';

const SWIPE_PX = 40;

/** Swipe left/right on a touch screen (no gesture library needed). */
function useSwipe(onPrev: () => void, onNext: () => void) {
  const x0 = useRef<number | null>(null);
  return {
    onTouchStart: (e: GestureResponderEvent) => {
      x0.current = e.nativeEvent.pageX;
    },
    onTouchEnd: (e: GestureResponderEvent) => {
      if (x0.current === null) return;
      const dx = e.nativeEvent.pageX - x0.current;
      x0.current = null;
      if (dx > SWIPE_PX) onPrev();
      else if (dx < -SWIPE_PX) onNext();
    },
  };
}

/** "Author, Licence, Wikimedia Commons": licence and Commons are links. */
export function PhotoCredit({ photo, onDark = false, small = false }: { photo: Photo; onDark?: boolean; small?: boolean }) {
  const { colors } = useTheme();
  const c = onDark ? palette.slate[200] : colors.textSubtle;
  const v = small ? 'caption' : 'small';
  return (
    <Txt variant={v} color={c} accessibilityLabel={`Photo: ${creditText(photo)}`}>
      {photo.author},{' '}
      <Txt variant={v} color={c} accessibilityRole="link" onPress={() => Linking.openURL(photo.licenceUrl)} style={{ textDecorationLine: 'underline' }}>
        {photo.licence}
      </Txt>
      ,{' '}
      <Txt variant={v} color={c} accessibilityRole="link" onPress={() => Linking.openURL(photo.pageUrl)} style={{ textDecorationLine: 'underline' }}>
        Wikimedia Commons
      </Txt>
    </Txt>
  );
}

function RoundButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        width: touch.min,
        height: touch.min,
        borderRadius: touch.min / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? 'rgba(7,14,32,0.85)' : 'rgba(7,14,32,0.6)',
      })}
    >
      {children}
    </Pressable>
  );
}

/**
 * Photos of one place in a fixed-ratio box: swipe or arrows, dots, a fullscreen button and the
 * credit line. No photos: a labelled illustration and no credit line.
 */
export function PlaceGallery({
  photos,
  name,
  category,
  ratio = 'wide',
  thumbnails = false,
  credit = true,
}: {
  photos: Photo[];
  name: string;
  category: string;
  ratio?: keyof typeof aspect;
  /** a thumbnail strip under the image (place page) */
  thumbnails?: boolean;
  credit?: boolean;
}) {
  const { colors } = useTheme();
  const [i, setI] = useState(0);
  const [full, setFull] = useState(false);
  const n = photos.length;
  const idx = n ? Math.min(i, n - 1) : 0;
  const prev = () => setI((v) => (v - 1 + n) % n);
  const next = () => setI((v) => (v + 1) % n);
  const swipe = useSwipe(prev, next);

  if (n === 0) {
    return (
      <View style={{ width: '100%', aspectRatio: aspect[ratio], overflow: 'hidden', borderRadius: radius.lg }}>
        <Illustration category={category} height="100%" label={`Illustration for ${name}. No verified photo yet.`} />
      </View>
    );
  }
  const p = photos[idx];
  return (
    <View style={{ gap: space[2] }}>
      <View
        {...swipe}
        accessibilityLabel={n > 1 ? `Photos of ${name}, ${idx + 1} of ${n}` : undefined}
        style={{ width: '100%', aspectRatio: aspect[ratio], overflow: 'hidden', borderRadius: radius.lg, backgroundColor: colors.surfaceMuted }}
      >
        <CoverPhoto photo={p} height="100%" />
        <View style={{ position: 'absolute', top: space[2], right: space[2] }}>
          <RoundButton label={`View ${name} photo fullscreen`} onPress={() => setFull(true)}>
            <Expand size={18} color={palette.white} aria-hidden />
          </RoundButton>
        </View>
        {n > 1 && (
          <>
            <View style={{ position: 'absolute', left: space[2], top: '50%', marginTop: -touch.min / 2 }}>
              <RoundButton label="Previous photo" onPress={prev}>
                <ChevronLeft size={22} color={palette.white} aria-hidden />
              </RoundButton>
            </View>
            <View style={{ position: 'absolute', right: space[2], top: '50%', marginTop: -touch.min / 2 }}>
              <RoundButton label="Next photo" onPress={next}>
                <ChevronRight size={22} color={palette.white} aria-hidden />
              </RoundButton>
            </View>
            <View aria-hidden style={{ position: 'absolute', bottom: space[2], alignSelf: 'center', flexDirection: 'row', gap: 6 }}>
              {photos.map((ph, k) => (
                <View key={ph.pageUrl} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: k === idx ? palette.white : 'rgba(255,255,255,0.45)' }} />
              ))}
            </View>
          </>
        )}
      </View>
      {thumbnails && n > 1 && (
        <View role="group" aria-label={`Choose a photo of ${name}`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {photos.map((ph, k) => (
            <Pressable
              key={ph.pageUrl}
              accessibilityRole="button"
              accessibilityLabel={`Photo ${k + 1}: ${ph.alt}`}
              accessibilityState={{ selected: k === idx }}
              onPress={() => setI(k)}
              style={{ width: 72, aspectRatio: aspect.photo, borderRadius: radius.md, overflow: 'hidden', borderWidth: 2, borderColor: k === idx ? colors.accent : 'transparent' }}
            >
              <CoverPhoto photo={ph} height="100%" />
            </Pressable>
          ))}
        </View>
      )}
      {credit && <PhotoCredit photo={p} small={!thumbnails} />}
      {full && <PhotoViewer photos={photos} start={idx} name={name} onClose={(at) => { setI(at); setFull(false); }} />}
    </View>
  );
}

/** Fullscreen: the whole photo (not cropped), arrows, swipe, keyboard ←/→/Esc, credit always visible. */
export function PhotoViewer({ photos, start, name, onClose }: { photos: Photo[]; start: number; name: string; onClose: (index: number) => void }) {
  const [i, setI] = useState(start);
  const n = photos.length;
  const prev = () => setI((v) => (v - 1 + n) % n);
  const next = () => setI((v) => (v + 1) % n);
  const swipe = useSwipe(prev, next);
  const close = () => onClose(i);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setI((v) => (v - 1 + n) % n);
      if (e.key === 'ArrowRight') setI((v) => (v + 1) % n);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [n]);

  const p = photos[i];
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: '#030712', padding: space[4], gap: space[3] }} aria-modal accessibilityViewIsModal>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3] }}>
          <Txt variant="bodyStrong" color={palette.white} numberOfLines={1} style={{ flexShrink: 1 }}>
            {n > 1 ? `${name} · ${i + 1} of ${n}` : name}
          </Txt>
          <RoundButton label="Close fullscreen photo" onPress={close}>
            <X size={22} color={palette.white} aria-hidden />
          </RoundButton>
        </View>
        <View {...swipe} style={{ flex: 1, justifyContent: 'center' }}>
          <CoverPhoto photo={p} height="100%" fit="contain" />
          {n > 1 && (
            <>
              <View style={{ position: 'absolute', left: 0, top: '50%', marginTop: -touch.min / 2 }}>
                <RoundButton label="Previous photo" onPress={prev}>
                  <ChevronLeft size={24} color={palette.white} aria-hidden />
                </RoundButton>
              </View>
              <View style={{ position: 'absolute', right: 0, top: '50%', marginTop: -touch.min / 2 }}>
                <RoundButton label="Next photo" onPress={next}>
                  <ChevronRight size={24} color={palette.white} aria-hidden />
                </RoundButton>
              </View>
            </>
          )}
        </View>
        <View style={{ gap: space[1], alignItems: 'center' }}>
          <Txt variant="small" color={palette.slate[300]} style={{ textAlign: 'center' }}>
            {p.alt}
          </Txt>
          <PhotoCredit photo={p} onDark />
        </View>
      </View>
    </Modal>
  );
}

/**
 * A card image (DESIGN.md): fixed ratio (4:3 cards, 16:9 heroes), cover fit, lazy, alt text, a
 * muted placeholder while it loads, and a small "Photo: Author, licence" caption in the corner.
 * The full, linked credit list is on the About page. No photo: a labelled illustration, no caption.
 */
export function PhotoFrame({
  photo,
  category,
  name,
  ratio = 'photo',
  caption = true,
  rounded = 0,
  fill = false,
}: {
  photo?: Photo;
  category: string;
  name: string;
  ratio?: keyof typeof aspect;
  caption?: boolean;
  rounded?: number;
  /** fill the parent's height instead of keeping the ratio (e.g. beside text in a card) */
  fill?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ width: '100%', ...(fill ? { height: '100%', minHeight: 240 } : { aspectRatio: aspect[ratio] }), overflow: 'hidden', borderRadius: rounded, backgroundColor: colors.surfaceMuted }}>
      {photo ? (
        <>
          <CoverPhoto photo={photo} height="100%" />
          {caption && (
            <View pointerEvents="none" style={{ position: 'absolute', right: 0, bottom: 0, maxWidth: '100%', paddingHorizontal: 6, paddingVertical: 2, borderTopLeftRadius: 6, backgroundColor: 'rgba(7,14,32,0.62)' }}>
              <Txt variant="caption" numberOfLines={1} color="#F1F5F9" accessibilityLabel={`Photo: ${photo.author}, ${photo.licence}`}>
                Photo: {photo.author}, {photo.licence}
              </Txt>
            </View>
          )}
        </>
      ) : (
        <Illustration category={category} height="100%" label={`Illustration for ${name}. No verified photo yet.`} />
      )}
    </View>
  );
}
