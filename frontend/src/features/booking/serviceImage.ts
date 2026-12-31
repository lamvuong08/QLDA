import hairSpa from '../../assets/home/hair-spa.png';
import massage from '../../assets/home/massage.png';
import skincare from '../../assets/home/skincare.png';
import hairHerbal from '../../assets/catalog/hair-herbal.webp';
import hairRelax from '../../assets/catalog/hair-relax.webp';
import massageHotStone from '../../assets/catalog/massage-hot-stone.webp';
import massageNeckShoulder from '../../assets/catalog/massage-neck-shoulder.webp';
import packageHair1 from '../../assets/catalog/package-hair-1.webp';
import packageHair2 from '../../assets/catalog/package-hair-2.webp';
import packageMassage1 from '../../assets/catalog/package-massage-1.webp';
import packageMassage2 from '../../assets/catalog/package-massage-2.webp';
import packageSkincare1 from '../../assets/catalog/package-skincare-1.webp';
import packageSkincare2 from '../../assets/catalog/package-skincare-2.webp';
import skincareDeep from '../../assets/catalog/skincare-deep.webp';
import skincareGentle from '../../assets/catalog/skincare-gentle.webp';
import {
  resolveServiceImageSource,
  selectPackageImageKey,
} from '../catalog/catalogImageKey';
import type {
  CatalogImageKey,
  PackageImageInput,
  ServiceImageInput,
} from '../catalog/catalogImageKey';

const catalogImages: Record<CatalogImageKey, string> = {
  massage,
  'massage-hot-stone': massageHotStone,
  'massage-neck-shoulder': massageNeckShoulder,
  skincare,
  'skincare-deep': skincareDeep,
  'skincare-gentle': skincareGentle,
  'hair-spa': hairSpa,
  'hair-herbal': hairHerbal,
  'hair-relax': hairRelax,
  'package-massage-1': packageMassage1,
  'package-massage-2': packageMassage2,
  'package-skincare-1': packageSkincare1,
  'package-skincare-2': packageSkincare2,
  'package-hair-1': packageHair1,
  'package-hair-2': packageHair2,
};

/** Resolves a service's display image: custom DB URL first, then keyword match within category, then deterministic ID fallback. */
export function serviceImage(service: ServiceImageInput): string {
  const resolved = resolveServiceImageSource(service);
  return resolved.kind === 'custom' ? resolved.url : catalogImages[resolved.key];
}

/** Resolves a treatment package's fallback image from the dedicated `package-*` pool by category and package ID. */
export function packageFallbackImage(pkg: PackageImageInput): string {
  return catalogImages[selectPackageImageKey(pkg)];
}
