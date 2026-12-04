import { TestIds } from 'react-native-google-mobile-ads';

/**
 * Reklam ayarları. Şimdilik TEST modu: Google'ın test reklamları gösterilir, gelir gelmez.
 * Gerçek reklama geçmek için: AdMob'dan alınan birim kodlarını aşağıya yaz, TEST_MODE'u false yap,
 * app.json'daki react-native-google-mobile-ads eklentisinde androidAppId/iosAppId'yi gerçek ID'lerle değiştir
 * ve yeni build al (uygulama ID'si native ayara gömülü, OTA ile değişmez).
 */
export const ADS_TEST_MODE = false;

// AdMob hesabındaki gerçek birimler (2026-12-04). Geliştirme ve deneme sırasında TEST_MODE açık kalır:
// kendi reklamına gösterim/tıklama AdMob hesabının kapanmasına yol açabilir.
const REAL_UNITS = {
  ios: {
    banner: 'ca-app-pub-4662794520982042/5974220593',
    interstitial: 'ca-app-pub-4662794520982042/4609168031',
    native: 'ca-app-pub-4662794520982042/5171615674',
  },
  android: {
    banner: 'ca-app-pub-4662794520982042/5215672699',
    interstitial: 'ca-app-pub-4662794520982042/9913465602',
    native: 'ca-app-pub-4662794520982042/7235331373',
  },
};

export function adUnits(os: 'ios' | 'android') {
  if (ADS_TEST_MODE) return { banner: TestIds.ADAPTIVE_BANNER, interstitial: TestIds.INTERSTITIAL, native: TestIds.NATIVE };
  return REAL_UNITS[os];
}

/** Tam ekran reklamlar arasında en az bu kadar süre geçer (AdMob "aşırı reklam" kuralı + kullanıcı rahatsız olmasın). */
export const INTERSTITIAL_COOLDOWN_MS = 3 * 60 * 1000;

/**
 * Kişiselleştirilmiş reklam açık. iOS'ta takip izni (ATT) uygulama açılışında sorulur;
 * izin verilmezse Google SDK kendiliğinden reklam kimliği olmadan reklam gösterir.
 */
export const REQUEST_OPTIONS = {} as const;
