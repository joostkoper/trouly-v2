import {
  Inter,
  Playfair_Display,
  Lora,
  Montserrat,
  Raleway,
  Roboto_Slab,
  Merriweather,
  Cormorant_Garamond,
  Dancing_Script,
  Great_Vibes,
  Josefin_Sans,
  Noto_Serif,
  Cinzel,
  Quicksand,
  Poppins,
  Open_Sans,
  Roboto,
  Source_Sans_3,
  Nunito,
  Work_Sans,
  Oswald,
  PT_Sans,
  PT_Serif,
  Bitter,
  Abril_Fatface,
  Fira_Sans,
  Karla,
  Rubik,
  DM_Sans,
  DM_Serif_Display,
  Lato,
  IBM_Plex_Sans,
  IBM_Plex_Serif,
  Mulish,
  Heebo,
  Arvo,
  Cabin,
  Catamaran,
  Exo_2,
  Hind,
  Spectral,
  Noto_Sans,
  Source_Serif_4,
} from 'next/font/google';

// Explicit weights for non-variable families
const inter = Inter({ subsets: ['latin'], weight: ['400', '700'] });
const playfair = Playfair_Display({ subsets: ['latin'], weight: ['400', '700'] });
const lora = Lora({ subsets: ['latin'], weight: ['400', '700'] });
const montserrat = Montserrat({ subsets: ['latin'], weight: ['400', '600', '700'] });
const raleway = Raleway({ subsets: ['latin'], weight: ['400', '700'] });
const robotoSlab = Roboto_Slab({ subsets: ['latin'], weight: ['400', '700'] });
const merriweather = Merriweather({ subsets: ['latin'], weight: ['400', '700'] });
const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '700'] });
const dancing = Dancing_Script({ subsets: ['latin'], weight: ['400', '700'] });
const greatVibes = Great_Vibes({ subsets: ['latin'], weight: '400' });
const josefin = Josefin_Sans({ subsets: ['latin'], weight: ['400', '700'] });
const notoSerif = Noto_Serif({ subsets: ['latin'], weight: ['400', '700'] });
const cinzel = Cinzel({ subsets: ['latin'], weight: ['400', '700'] });
const quicksand = Quicksand({ subsets: ['latin'], weight: ['400', '700'] });
const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600'] });
// Added extended set
const openSans = Open_Sans({ subsets: ['latin'], weight: ['400', '700'] });
const roboto = Roboto({ subsets: ['latin'], weight: ['400', '700'] });
const sourceSans3 = Source_Sans_3({ subsets: ['latin'], weight: ['400', '700'] });
const nunito = Nunito({ subsets: ['latin'], weight: ['400', '700'] });
const workSans = Work_Sans({ subsets: ['latin'], weight: ['400', '700'] });
const oswald = Oswald({ subsets: ['latin'], weight: ['400', '700'] });
const ptSans = PT_Sans({ subsets: ['latin'], weight: ['400', '700'] });
const ptSerif = PT_Serif({ subsets: ['latin'], weight: ['400', '700'] });
const bitter = Bitter({ subsets: ['latin'], weight: ['400', '700'] });
const abril = Abril_Fatface({ subsets: ['latin'], weight: '400' });
const firaSans = Fira_Sans({ subsets: ['latin'], weight: ['400', '700'] });
const karla = Karla({ subsets: ['latin'], weight: ['400', '700'] });
const rubik = Rubik({ subsets: ['latin'], weight: ['400', '700'] });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '700'] });
const dmSerifDisplay = DM_Serif_Display({ subsets: ['latin'], weight: '400' });
const lato = Lato({ subsets: ['latin'], weight: ['400', '700'] });
const plexSans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '700'] });
const plexSerif = IBM_Plex_Serif({ subsets: ['latin'], weight: ['400', '700'] });
const mulish = Mulish({ subsets: ['latin'], weight: ['400', '700'] });
const heebo = Heebo({ subsets: ['latin'], weight: ['400', '700'] });
const arvo = Arvo({ subsets: ['latin'], weight: ['400', '700'] });
const cabin = Cabin({ subsets: ['latin'], weight: ['400', '700'] });
const catamaran = Catamaran({ subsets: ['latin'], weight: ['400', '700'] });
const exo2 = Exo_2({ subsets: ['latin'], weight: ['400', '700'] });
const hind = Hind({ subsets: ['latin'], weight: ['400', '700'] });
const spectral = Spectral({ subsets: ['latin'], weight: ['400', '700'] });
const notoSans = Noto_Sans({ subsets: ['latin'], weight: ['400', '700'] });
const sourceSerif = Source_Serif_4({ subsets: ['latin'], weight: ['400', '700'] });

export type FontOption = {
  id: string;
  label: string;
  className: string;
  category: 'Sans Serif' | 'Serif' | 'Script' | 'Display';
};

export const FONT_OPTIONS: FontOption[] = [
  { id: 'inter', label: 'Inter', className: inter.className, category: 'Sans Serif' },
  { id: 'montserrat', label: 'Montserrat', className: montserrat.className, category: 'Sans Serif' },
  { id: 'raleway', label: 'Raleway', className: raleway.className, category: 'Sans Serif' },
  { id: 'josefin', label: 'Josefin Sans', className: josefin.className, category: 'Sans Serif' },
  { id: 'poppins', label: 'Poppins', className: poppins.className, category: 'Sans Serif' },
  { id: 'quicksand', label: 'Quicksand', className: quicksand.className, category: 'Sans Serif' },
  { id: 'openSans', label: 'Open Sans', className: openSans.className, category: 'Sans Serif' },
  { id: 'roboto', label: 'Roboto', className: roboto.className, category: 'Sans Serif' },
  { id: 'sourceSans3', label: 'Source Sans 3', className: sourceSans3.className, category: 'Sans Serif' },
  { id: 'nunito', label: 'Nunito', className: nunito.className, category: 'Sans Serif' },
  { id: 'workSans', label: 'Work Sans', className: workSans.className, category: 'Sans Serif' },
  { id: 'oswald', label: 'Oswald', className: oswald.className, category: 'Sans Serif' },
  { id: 'ptSans', label: 'PT Sans', className: ptSans.className, category: 'Sans Serif' },
  { id: 'firaSans', label: 'Fira Sans', className: firaSans.className, category: 'Sans Serif' },
  { id: 'karla', label: 'Karla', className: karla.className, category: 'Sans Serif' },
  { id: 'rubik', label: 'Rubik', className: rubik.className, category: 'Sans Serif' },
  { id: 'dmSans', label: 'DM Sans', className: dmSans.className, category: 'Sans Serif' },
  { id: 'lato', label: 'Lato', className: lato.className, category: 'Sans Serif' },
  { id: 'plexSans', label: 'IBM Plex Sans', className: plexSans.className, category: 'Sans Serif' },
  { id: 'mulish', label: 'Mulish', className: mulish.className, category: 'Sans Serif' },
  { id: 'heebo', label: 'Heebo', className: heebo.className, category: 'Sans Serif' },
  { id: 'cabin', label: 'Cabin', className: cabin.className, category: 'Sans Serif' },
  { id: 'catamaran', label: 'Catamaran', className: catamaran.className, category: 'Sans Serif' },
  { id: 'exo2', label: 'Exo 2', className: exo2.className, category: 'Sans Serif' },
  { id: 'hind', label: 'Hind', className: hind.className, category: 'Sans Serif' },
  { id: 'notoSans', label: 'Noto Sans', className: notoSans.className, category: 'Sans Serif' },

  { id: 'playfair', label: 'Playfair Display', className: playfair.className, category: 'Serif' },
  { id: 'lora', label: 'Lora', className: lora.className, category: 'Serif' },
  { id: 'merriweather', label: 'Merriweather', className: merriweather.className, category: 'Serif' },
  { id: 'notoSerif', label: 'Noto Serif', className: notoSerif.className, category: 'Serif' },
  { id: 'cormorant', label: 'Cormorant Garamond', className: cormorant.className, category: 'Serif' },
  { id: 'cinzel', label: 'Cinzel', className: cinzel.className, category: 'Serif' },
  { id: 'robotoSlab', label: 'Roboto Slab', className: robotoSlab.className, category: 'Serif' },
  { id: 'ptSerif', label: 'PT Serif', className: ptSerif.className, category: 'Serif' },
  { id: 'bitter', label: 'Bitter', className: bitter.className, category: 'Serif' },
  { id: 'abril', label: 'Abril Fatface', className: abril.className, category: 'Serif' },
  { id: 'dmSerifDisplay', label: 'DM Serif Display', className: dmSerifDisplay.className, category: 'Serif' },
  { id: 'plexSerif', label: 'IBM Plex Serif', className: plexSerif.className, category: 'Serif' },
  { id: 'arvo', label: 'Arvo', className: arvo.className, category: 'Serif' },
  { id: 'spectral', label: 'Spectral', className: spectral.className, category: 'Serif' },
  { id: 'sourceSerif', label: 'Source Serif 4', className: sourceSerif.className, category: 'Serif' },

  { id: 'dancing', label: 'Dancing Script', className: dancing.className, category: 'Script' },
  { id: 'greatVibes', label: 'Great Vibes', className: greatVibes.className, category: 'Script' },
];

export function getFontById(id?: string) {
  if (!id) return undefined;
  return FONT_OPTIONS.find((f) => f.id === id);
}
