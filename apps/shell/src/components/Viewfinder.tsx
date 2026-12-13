/** Native build: no camera scanning yet (the paste box and the booked-pass list still work). */
export interface ViewfinderProps {
  onCode: (raw: string) => void;
  paused: boolean;
}
export const cameraScanSupported = () => false;
export function Viewfinder(_props: ViewfinderProps) {
  return null;
}
