import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { NativeAdView, NativeAsset, NativeAssetType, NativeMediaView, useNativeAd } from 'react-native-google-mobile-ads';
import { adUnits, REQUEST_OPTIONS } from './config';
import { colors, rounded, spacing, typography } from '@/theme/tokens';

// AdMob kuralı: reklam görseli en az 120x120 olmalı
const MEDIA = 120;

/** Siparişlerim listesinde sipariş satırı gibi duran reklam. Reklam gelmezse hiç yer kaplamaz. */
export function NativeAdRow() {
  const unit = adUnits(Platform.OS === 'ios' ? 'ios' : 'android').native;
  const { status, nativeAd } = useNativeAd({ adUnitId: unit || null, requestOptions: REQUEST_OPTIONS });
  if (status !== 'loaded') return null;

  return (
    <NativeAdView nativeAd={nativeAd} style={styles.card}>
      <NativeMediaView style={styles.media} resizeMode="cover" />
      <View style={styles.body}>
        <Text style={styles.badge}>Reklam</Text>
        <NativeAsset assetType={NativeAssetType.HEADLINE}>
          <Text style={styles.headline} numberOfLines={2}>
            {nativeAd.headline}
          </Text>
        </NativeAsset>
        {nativeAd.body ? (
          <NativeAsset assetType={NativeAssetType.BODY}>
            <Text style={styles.sub} numberOfLines={2}>
              {nativeAd.body}
            </Text>
          </NativeAsset>
        ) : null}
        {nativeAd.callToAction ? (
          <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
            <Text style={styles.cta} numberOfLines={1}>
              {nativeAd.callToAction}
            </Text>
          </NativeAsset>
        ) : null}
      </View>
    </NativeAdView>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginHorizontal: spacing.gutter,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
    padding: spacing.xs,
    borderRadius: rounded.card,
    backgroundColor: colors.surface,
  },
  media: {
    width: MEDIA,
    height: MEDIA,
    borderRadius: rounded.button,
    overflow: 'hidden',
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xxs,
  },
  badge: {
    alignSelf: 'flex-start',
    fontFamily: typography.body.fontFamily.medium,
    fontSize: typography.body.sizes.caption,
    color: colors.muted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    borderRadius: rounded.pill,
    paddingHorizontal: spacing.xs,
    overflow: 'hidden',
  },
  headline: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.body,
    color: colors.ink,
  },
  sub: {
    fontFamily: typography.body.fontFamily.regular,
    fontSize: typography.body.sizes.small,
    color: colors.muted,
  },
  cta: {
    alignSelf: 'flex-start',
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.caption + 1,
    color: colors.tea,
    borderWidth: 1,
    borderColor: colors.tea,
    borderRadius: rounded.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 1,
    marginTop: 'auto',
    overflow: 'hidden',
  },
});
