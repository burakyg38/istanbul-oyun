import type { PermanentModelEntry } from '../types/scene';
import { SIDEWALK_HEIGHT } from './terrain';

/**
 * KALICI MODEL KATALOĞU (Permanent Model Registry)
 *
 * Üsküdar Meydanı sahilindeki klasik döküm demir iskele saati + kullanıcı 3B modelleri.
 */
export const PERMANENT_MODELS: PermanentModelEntry[] = [
  {
    id: 'uskudar-pier-clock',
    name: 'Üsküdar İskele Saati',
    description: 'Üsküdar Vapur İskelesi ile meydan arasında döküm demir ve pirinç çerçeveli tarihî saat.',
    sourceKind: 'procedural',
    format: 'procedural',
    proceduralKey: 'clock',
    defaultPosition: { x: -23.5, y: SIDEWALK_HEIGHT, z: 6.5 },
    defaultRotationY: 90,
    defaultScale: 1,
    collisionRadius: 0.38,
  },
];
