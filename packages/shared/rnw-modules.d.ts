// react-native-web ships no types for its internal asset registry (used by CoverPhoto.web.tsx).
declare module 'react-native-web/dist/modules/AssetRegistry' {
  export function getAssetByID(id: number): unknown;
}
