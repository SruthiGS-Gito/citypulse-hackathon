import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Button, radius, space, Txt, useTheme } from '@citypulse/shared';
import type { ViewfinderProps } from './Viewfinder';

/** Minimal typing for the browser BarcodeDetector API (not in TypeScript's DOM lib). */
interface Detected {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<Detected[]>;
}
type BarcodeDetectorCtor = new (opts: { formats: string[] }) => BarcodeDetectorLike;
const ctor = (): BarcodeDetectorCtor | null =>
  typeof window !== 'undefined' && 'BarcodeDetector' in window ? ((window as unknown as { BarcodeDetector: BarcodeDetectorCtor }).BarcodeDetector) : null;

export const cameraScanSupported = () => ctor() !== null && typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/**
 * Live camera viewfinder that reads QR codes with the browser's BarcodeDetector. The camera only
 * starts when staff press "Start camera", and stops when they leave the page. Frames stay in the
 * browser: nothing is uploaded or recorded.
 */
export function Viewfinder({ onCode, paused }: ViewfinderProps) {
  const { colors } = useTheme();
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [on, setOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setOn(false);
  };

  const start = async () => {
    setError(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      stream.current = s;
      setOn(true);
    } catch {
      setError('Camera not available or permission denied. Paste the code or use a booked pass.');
    }
  };

  useEffect(() => {
    if (!on || !video.current || !stream.current) return;
    const v = video.current;
    v.srcObject = stream.current;
    void v.play().catch(() => undefined);
    const Det = ctor();
    if (!Det) return;
    const det = new Det({ formats: ['qr_code'] });
    let alive = true;
    const tick = async () => {
      if (!alive) return;
      if (!pausedRef.current && v.readyState >= 2) {
        try {
          const found = await det.detect(v);
          if (found[0]?.rawValue) onCodeRef.current(found[0].rawValue);
        } catch {
          /* a frame that can't be read is skipped */
        }
      }
      setTimeout(tick, 250);
    };
    void tick();
    return () => {
      alive = false;
    };
  }, [on]);

  useEffect(() => stop, []);

  return (
    <View style={{ gap: space[3] }}>
      <View style={{ aspectRatio: 4 / 3, borderRadius: radius.card, overflow: 'hidden', backgroundColor: '#0B1220', alignItems: 'center', justifyContent: 'center' }}>
        {on ? (
          <video ref={video} muted playsInline aria-label="Camera viewfinder" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <Txt color="#E2E8F0" style={{ textAlign: 'center', padding: space[4] }}>
            Camera is off
          </Txt>
        )}
        {on && (
          <View pointerEvents="none" aria-hidden style={{ position: 'absolute', width: '60%', aspectRatio: 1, borderRadius: radius.control, borderWidth: 3, borderColor: paused ? '#94A3B8' : '#FFFFFF' }} />
        )}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
        <Button kind="neutral" label={on ? 'Stop camera' : 'Start camera'} onPress={on ? stop : start} />
        <Txt variant="small" tone="muted" style={{ flex: 1, minWidth: 180 }}>
          {on ? 'Hold the visitor’s QR code inside the square.' : 'Frames stay in this browser. Nothing is recorded.'}
        </Txt>
      </View>
      {error && (
        <Txt variant="small" color={colors.danger} accessibilityRole="alert">
          {error}
        </Txt>
      )}
    </View>
  );
}
