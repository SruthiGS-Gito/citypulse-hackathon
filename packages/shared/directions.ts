/**
 * Google Maps directions link built from the place NAME (not our coordinates).
 * Format from https://developers.google.com/maps/documentation/urls/get-started
 * ("api=1 ... is required in every request"; destination may be a place name; must be URL-encoded;
 * no API key needed). Checked 2026-12-13.
 */
import { Linking, Platform } from 'react-native';

export function directionsUrl(placeName: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${placeName}, Thiruvananthapuram`)}`;
}

/** Web: new tab, no opener. Native: hand the URL to the OS (Maps app or browser). */
export function openDirections(placeName: string): void {
  const url = directionsUrl(placeName);
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    void Linking.openURL(url);
  }
}
