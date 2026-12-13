import type { ImageSourcePropType } from 'react-native';

/** A bundled, openly licensed photo plus the credit we must show (see docs/SOURCES.md). */
export interface Photo {
  attractionId: string;
  source: ImageSourcePropType;
  /** pixel size of the bundled file */
  width: number;
  height: number;
  /** 0 = keep the top, 1 = keep the bottom when cropping to a wide box */
  focusY: number;
  /** what the photo shows, for screen readers */
  alt: string;
  title: string;
  author: string;
  licence: string;
  licenceUrl: string;
  pageUrl: string;
}

/** Every photo of one place, in display order (the first is the cover). */
export const photosFor = (photos: Photo[], attractionId: string | undefined | null): Photo[] =>
  attractionId ? photos.filter((p) => p.attractionId === attractionId) : [];

/** Credit line text: "Author, Licence, Wikimedia Commons". */
export const creditText = (p: Photo) => `${p.author}, ${p.licence}, Wikimedia Commons`;
