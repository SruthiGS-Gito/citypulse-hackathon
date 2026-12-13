import { Linking, View } from 'react-native';
import { space, Txt, type Photo } from '@citypulse/shared';

/** Attribution required by CC BY-SA: title/place, author, licence, link to the file page. */
export function PhotoCredits({ photos }: { photos: Photo[] }) {
  if (photos.length === 0) return null;
  return (
    <View accessibilityLabel="Photo credits" style={{ gap: space[1], paddingTop: space[2] }}>
      <Txt variant="caption" tone="subtle">
        Photo credits (Wikimedia Commons; bundled, not hotlinked; resized to 1920 px):
      </Txt>
      {photos.map((p) => (
        <Txt key={p.pageUrl} variant="caption" tone="subtle">
          {p.alt.split(',')[0]}: "{p.title}" by {p.author},{' '}
          <Txt variant="caption" tone="muted" accessibilityRole="link" onPress={() => Linking.openURL(p.licenceUrl)} style={{ textDecorationLine: 'underline' }}>
            {p.licence}
          </Txt>
          {' · '}
          <Txt variant="caption" tone="muted" accessibilityRole="link" onPress={() => Linking.openURL(p.pageUrl)} style={{ textDecorationLine: 'underline' }}>
            file page
          </Txt>
        </Txt>
      ))}
    </View>
  );
}
