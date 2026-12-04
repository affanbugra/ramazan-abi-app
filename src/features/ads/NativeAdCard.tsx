import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { NativeAdView, NativeAsset, NativeAssetType, NativeMediaView, useNativeAd } from 'react-native-google-mobile-ads';
import { adUnits, REQUEST_OPTIONS } from './config';
import { colors, rounded, spacing, typography } from '@/theme/tokens';

/**
 * Menü ızgarasında ürün kartıyla aynı boyda duran reklam: kare görsel + altında başlık ve buton.
 * "Reklam" etiketi görselin üstünde hep görünür (yanlışlıkla tıklama sayılmasın diye).
 * Reklam gelmezse hiç yer kaplamaz.
 */
export function NativeAdCard({ width }: { width: number }) {
  const unit = adUnits(Platform.OS === 'ios' ? 'ios' : 'android').native;
  const { status, nativeAd } = useNativeAd({ adUnitId: unit || null, requestOptions: REQUEST_OPTIONS });
  if (status !== 'loaded') return null;

  return (
    // 1 pt iç boşluk: varlıklar reklam kutusunun kenarına değerse AdMob "kutunun dışında" sayıyor
    <NativeAdView nativeAd={nativeAd} style={{ width, padding: 1 }}>
      <NativeMediaView style={[styles.photo, { width: width - 2, height: width - 2 }]} resizeMode="cover" />
      <View style={[styles.pill, { top: width - 32 }]} pointerEvents="none">
        <Text style={styles.pillText}>Reklam</Text>
      </View>
      <NativeAsset assetType={NativeAssetType.HEADLINE}>
        <Text style={styles.name} numberOfLines={2}>
          {nativeAd.headline}
        </Text>
      </NativeAsset>
      {nativeAd.callToAction ? (
        <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
          <Text style={styles.cta} numberOfLines={1}>
            {nativeAd.callToAction}
          </Text>
        </NativeAsset>
      ) : null}
    </NativeAdView>
  );
}

const styles = StyleSheet.create({
  photo: {
    borderRadius: rounded.photo,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  pill: {
    position: 'absolute',
    left: spacing.xs,
    backgroundColor: colors.ground,
    borderRadius: rounded.pill,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
  },
  pillText: {
    fontFamily: typography.body.fontFamily.medium,
    fontSize: typography.body.sizes.caption,
    color: colors.ink,
  },
  name: {
    marginTop: spacing.xs,
    fontFamily: typography.body.fontFamily.medium,
    fontSize: typography.body.sizes.body,
    lineHeight: typography.body.sizes.body * typography.body.lineHeight,
    color: colors.ink,
  },
  cta: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.body,
    color: colors.tea,
  },
});
