import React from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusToggle } from '@/components/ui';
import type { ShopSettings } from '@/types/models';
import { spacing } from '@/theme/tokens';

interface ShopStatusRowProps {
  shop: Pick<ShopSettings, 'isOpen' | 'prayerBreak' | 'teaReady' | 'ordersPaused'>;
  /** Verilmezse salt gösterge (öğrenci menüsü); kantinci panosunda anahtar olur */
  onShopPress?: () => void;
  onOrdersPress?: () => void;
  onPrayerPress?: () => void;
  onTeaPress?: () => void;
}

/**
 * Kantinci panosunda dört anahtar tek satırda (Kantin / Sipariş / Çay / Namaz; ad üstte, anahtar altta).
 * Öğrenci menüsünde tam genişlikte üç gösterge: kantin (namazda sarı), sipariş, çay.
 */
export function ShopStatusRow({ shop, onShopPress, onOrdersPress, onPrayerPress, onTeaPress }: ShopStatusRowProps) {
  const open = shop.isOpen;
  const prayer = open && !!shop.prayerBreak;
  const tea = open && !!shop.teaReady;
  const ordersOn = open && !shop.ordersPaused;

  if (!onShopPress) {
    const canOrder = ordersOn && !prayer;
    return (
      <View style={styles.row}>
        <StatusToggle
          chip
          label={prayer ? 'Namazda' : open ? 'Kantin açık' : 'Kantin kapalı'}
          on={open}
          onTone={prayer ? 'busy' : 'fresh'}
          offTone="neutral"
          accessibilityLabel={prayer ? 'Ramazan abi namazda' : open ? 'Kantin açık' : 'Kantin kapalı'}
        />
        <StatusToggle
          chip
          label={canOrder ? 'Sipariş açık' : 'Sipariş kapalı'}
          on={canOrder}
          onTone="fresh"
          offTone="neutral"
          accessibilityLabel={canOrder ? 'Sipariş verilebilir' : 'Şu an sipariş alınmıyor'}
        />
        <StatusToggle
          chip
          label={tea ? 'Çay var' : 'Çay yok'}
          on={tea}
          onTone="fresh"
          offTone="neutral"
          accessibilityLabel={tea ? 'Çay var' : 'Çay yok'}
        />
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <StatusToggle
        stacked
        label="Kantin"
        on={open}
        onTone="fresh"
        offTone="alert"
        onPress={onShopPress}
        accessibilityLabel={open ? 'Kantin açık' : 'Kantin kapalı'}
      />
      <StatusToggle
        stacked
        label="Sipariş"
        on={ordersOn}
        onTone="fresh"
        offTone="neutral"
        dimmed={!open}
        onPress={open ? onOrdersPress : undefined}
        accessibilityLabel={ordersOn ? 'Sipariş alınıyor' : 'Sipariş alınmıyor'}
      />
      <StatusToggle
        stacked
        label="Çay"
        on={tea}
        onTone="fresh"
        offTone="neutral"
        dimmed={!open}
        onPress={open ? onTeaPress : undefined}
        accessibilityLabel={tea ? 'Çay var' : 'Çay yok'}
      />
      <StatusToggle
        stacked
        label="Namaz"
        on={prayer}
        onTone="busy"
        offTone="neutral"
        dimmed={!open}
        onPress={open ? onPrayerPress : undefined}
        accessibilityLabel={prayer ? 'Ramazan abi namazda, sipariş alınmıyor' : 'Ramazan abi namazda değil'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
});
