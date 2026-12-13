import type { Photo } from '@citypulse/shared';

/**
 * Bundled photos (never hotlinked). Both from Wikimedia Commons, 1920 px versions, author and
 * licence checked on each file page on 2026-12-12. Credits also in docs/SOURCES.md.
 */
export const PHOTOS: Photo[] = [
  {
    attractionId: 'napier-museum',
    source: require('../assets/photos/napier-museum.jpg'),
    width: 1920,
    height: 1440,
    focusY: 0.72,
    alt: 'Napier Museum, a red and cream heritage building with gabled roofs, under a cloudy sky',
    title: 'Napier museum thiruvananthapuram evening view',
    author: 'Navaneeth Krishnan S',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    pageUrl: 'https://commons.wikimedia.org/wiki/File:Napier_museum_thiruvananthapuram_evening_view.jpg',
  },
  {
    attractionId: 'kanakakkunnu-palace',
    source: require('../assets/photos/kanakakkunnu-palace.jpg'),
    width: 1920,
    height: 1337,
    focusY: 0.66,
    alt: 'Kanakakkunnu Palace, a curved red building with arched wooden doors and a tiled roof',
    title: 'Kanakakkunnu Palace Tvm',
    author: 'Abhijith VG',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    pageUrl: 'https://commons.wikimedia.org/wiki/File:Kanakakkunnu_Palace_Tvm.jpg',
  },
];
