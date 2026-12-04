import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { adUnits, REQUEST_OPTIONS } from './config';
import { colors } from '@/theme/tokens';

/** Ekranın altındaki küçük reklam şeridi. Reklam gelmezse yer kaplamaz. */
export function AdBanner() {
  const [failed, setFailed] = useState(false);
  const unit = adUnits(Platform.OS === 'ios' ? 'ios' : 'android').banner;
  if (!unit || failed) return null;
  return (
    <View style={styles.wrap}>
      <BannerAd
        unitId={unit}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={REQUEST_OPTIONS}
        onAdFailedToLoad={(e) => {
          if (__DEV__) console.warn('[ads] banner yüklenemedi', e?.message ?? e);
          setFailed(true);
        }}
        onAdLoaded={() => __DEV__ && console.log('[ads] banner yüklendi')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', backgroundColor: colors.ground, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
});
