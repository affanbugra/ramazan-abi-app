import { Platform } from 'react-native';
import mobileAds, { AdEventType, InterstitialAd } from 'react-native-google-mobile-ads';
import { requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import { adUnits, INTERSTITIAL_COOLDOWN_MS, REQUEST_OPTIONS } from './config';

let ad: InterstitialAd | null = null;
let lastShownAt = 0;
let showing = false;

function load() {
  if (!ad) return;
  try {
    ad.load();
  } catch {
    // reklam yüklenemezse uygulama etkilenmez
  }
}

/** Uygulama açılışında bir kez: SDK'yı başlatır ve ilk tam ekran reklamı önceden yükler. */
export function initAds() {
  if (ad) return;
  const unit = adUnits(Platform.OS === 'ios' ? 'ios' : 'android').interstitial;
  if (!unit) return;
  // iOS: önce takip izni sorulur (bir kez; sonraki açılışlarda soru çıkmaz), cevap ne olursa olsun reklamlar başlar
  const askTracking = Platform.OS === 'ios' ? requestTrackingPermissionsAsync().catch(() => null) : Promise.resolve(null);
  askTracking
    .then(() => mobileAds().initialize())
    .then(() => {
      ad = InterstitialAd.createForAdRequest(unit, REQUEST_OPTIONS);
      ad.addAdEventListener(AdEventType.CLOSED, () => {
        showing = false;
        load(); // bir sonraki için hazırla
      });
      ad.addAdEventListener(AdEventType.LOADED, () => __DEV__ && console.log('[ads] tam ekran hazır'));
      ad.addAdEventListener(AdEventType.ERROR, (e) => {
        if (__DEV__) console.warn('[ads] tam ekran hatası', e?.message ?? e);
        showing = false;
        setTimeout(load, 60_000);
      });
      load();
    })
    .catch((e) => __DEV__ && console.warn('[ads] başlatılamadı', e));
}

/**
 * Hazırsa ve son tam ekran reklamdan beri 3 dk geçtiyse gösterir; değilse hiçbir şey yapmaz.
 * Asla beklemez / akışı durdurmaz.
 */
export function maybeShowInterstitial() {
  if (!ad || showing || !ad.loaded) return;
  if (Date.now() - lastShownAt < INTERSTITIAL_COOLDOWN_MS) return;
  showing = true;
  lastShownAt = Date.now();
  ad.show().catch(() => {
    showing = false;
  });
}
