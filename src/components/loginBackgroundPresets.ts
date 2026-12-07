import campusCourtyardImg from '../assets/images/campus_courtyard_backdrop_1796370066279.jpg';
import campusAtriumImg from '../assets/images/campus_atrium_backdrop_1796370066848.jpg';
import type { LoginBackgroundPreset } from '../types/pmb';

export interface LoginBackgroundPresetMeta {
  id: Exclude<LoginBackgroundPreset, 'custom_image'>;
  imageUrl?: string;
}

export const LOGIN_BACKGROUND_PRESETS: LoginBackgroundPresetMeta[] = [
  { id: 'clean' },
  { id: 'architectural_grid' },
  { id: 'campus_courtyard', imageUrl: campusCourtyardImg },
  { id: 'campus_atrium', imageUrl: campusAtriumImg },
];

export function getPresetImageUrl(
  preset: LoginBackgroundPreset
): string | undefined {
  if (preset === 'campus_courtyard') return campusCourtyardImg;
  if (preset === 'campus_atrium') return campusAtriumImg;
  return undefined;
}
