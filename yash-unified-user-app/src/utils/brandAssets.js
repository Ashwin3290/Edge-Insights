// Brand assets resolved at build time via REACT_APP_BRAND env variable.
// Set REACT_APP_BRAND=nia (default) or REACT_APP_BRAND=neupac in .env
// Both brand folders use identical file names under src/assets/BrandAssests/<Brand>/

import nia_NiaMascotFace from '../assets/BrandAssests/Nia/NiaMascot_face.svg';
import nia_NiaFullMascot from '../assets/BrandAssests/Nia/NiaFullMascot.svg';
import nia_botLogo from '../assets/BrandAssests/Nia/nia_bot_logo.png';
import nia_fullLogo from '../assets/BrandAssests/Nia/nia_full_logo.png';
import nia_logoAnimated from '../assets/BrandAssests/Nia/nia_logo_animated.gif';

import neupac_NiaMascotFace from '../assets/BrandAssests/Neupac/NiaMascot_face.svg';
import neupac_NiaFullMascot from '../assets/BrandAssests/Neupac/NiaFullMascot.svg';
import neupac_botLogo from '../assets/BrandAssests/Neupac/nia_bot_logo.png';
import neupac_fullLogo from '../assets/BrandAssests/Neupac/nia_full_logo.svg';
import neupac_logoAnimated from '../assets/BrandAssests/Neupac/nia_logo_animated.gif';

const isNeupac = process.env.REACT_APP_BRAND === 'neupac';

// Imported (bundled) assets — use these in <img src={...}> via import
export const mascotFace = isNeupac ? neupac_NiaMascotFace : nia_NiaMascotFace;
export const fullMascot = isNeupac ? neupac_NiaFullMascot : nia_NiaFullMascot;
export const botLogo = isNeupac ? neupac_botLogo : nia_botLogo;
export const fullLogo = isNeupac ? neupac_fullLogo : nia_fullLogo;
export const logoAnimated = isNeupac ? neupac_logoAnimated : nia_logoAnimated;

// Public-folder URL paths — use these with globalThis.location.origin + path
export const mascotFaceUrl = isNeupac
  ? '/BrandAssests/Neupac/NiaMascot_face.svg'
  : '/BrandAssests/Nia/NiaMascot_face.svg';
export const fullMascotUrl = isNeupac
  ? '/BrandAssests/Neupac/NiaFullMascot.svg'
  : '/BrandAssests/Nia/NiaFullMascot.svg';
export const logoAnimatedUrl = isNeupac
  ? '/BrandAssests/Neupac/nia_logo_animated.gif'
  : '/BrandAssests/Nia/nia_logo_animated.gif';
