import React from 'react';
import { View } from 'react-native';
import { BottomTabBar, type BottomTabBarProps } from 'expo-router/js-tabs';
import { AdBanner } from '@/features/ads/AdBanner';

/** Sekme çubuğunun hemen üstünde reklam şeridi: tüm ana ekranların en altında görünür. */
export function TabBarWithAd(props: BottomTabBarProps) {
  return (
    <View>
      <AdBanner />
      <BottomTabBar {...props} />
    </View>
  );
}
