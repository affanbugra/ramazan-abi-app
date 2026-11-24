import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { GestureDetector, useExclusiveGestures, useLongPressGesture, useTapGesture } from 'react-native-gesture-handler';
import { Heart } from 'phosphor-react-native';
import { colors, rounded, spacing, typography } from '@/theme/tokens';
import { text } from '@/theme/text';

/** "Ramazan abi" → "RA", "Affan Buğra" → "AB" */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toLocaleUpperCase('tr-TR'))
    .join('');
}

interface FeedRowProps {
  senderName: string;
  textValue: string;
  time: string;
  debt?: boolean;
  unread?: boolean;
  footer?: React.ReactNode;
  /** Duyuru kalbi: sayı herkese görünür; onChange verilirse çift dokunma / basılı tutma kalp atar, kalbe dokunma geri alır */
  heart?: { count: number; mine: boolean; onChange?: (on: boolean) => void };
}

/** Kalp satırı: dokununca hemen dolar/boşalır (sunucudaki sayı gelince ona döner). */
function useHeartState(heart: FeedRowProps['heart']) {
  const [local, setLocal] = useState<{ mine: boolean; count: number } | null>(null);
  // Sunucudan yeni sayı ya da durum gelince yerel tahmini bırak
  useEffect(() => setLocal(null), [heart?.count, heart?.mine]);
  const mine = local?.mine ?? heart?.mine ?? false;
  const count = local?.count ?? heart?.count ?? 0;
  const change = (on: boolean) => {
    if (!heart?.onChange || on === mine) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setLocal({ mine: on, count: Math.max(0, count + (on ? 1 : -1)) });
    heart.onChange(on);
  };
  return { mine, count, change };
}

/** Bildirim / duyuru satırı: gönderen (baş harfler), saat, metin; borç hatırlatmasında "Sana özel". */
export function FeedRow({ senderName, textValue, time, debt, unread, footer, heart }: FeedRowProps) {
  const h = useHeartState(heart);
  const canHeart = Boolean(heart?.onChange);
  const doubleTap = useTapGesture({ numberOfTaps: 2, runOnJS: true, enabled: canHeart, onActivate: () => h.change(true) });
  const longPress = useLongPressGesture({ minDuration: 400, runOnJS: true, enabled: canHeart, onActivate: () => h.change(true) });
  const gesture = useExclusiveGestures(doubleTap, longPress);

  return (
    <GestureDetector gesture={gesture}>
    <View style={[styles.row, unread && styles.unread]} accessibilityLabel={`${senderName}: ${textValue}`}>
      <View style={[styles.avatar, debt && styles.avatarDebt]}>
        <Text style={[styles.avatarText, debt && styles.avatarDebtText]}>{debt ? '₺' : initials(senderName)}</Text>
      </View>
      <View style={styles.body}>
        <View style={styles.head}>
          <Text style={text.bodyMedium} numberOfLines={1}>
            {senderName}
          </Text>
          <Text style={text.caption}>{time}</Text>
        </View>
        <Text style={[text.body, styles.message]}>{textValue}</Text>
        {debt ? (
          <View style={styles.tag}>
            <Text style={styles.tagText}>Sana özel</Text>
          </View>
        ) : null}
        {heart ? (
          <Pressable
            onPress={canHeart ? () => h.change(!h.mine) : undefined}
            disabled={!canHeart}
            hitSlop={8}
            style={styles.heart}
            accessibilityRole={canHeart ? 'button' : 'text'}
            accessibilityLabel={`${h.count} kalp${canHeart ? (h.mine ? ', kalbini geri al' : ', kalp at') : ''}`}
          >
            <Heart size={18} weight={h.mine ? 'fill' : 'regular'} color={h.mine ? colors.alert : colors.muted} />
            {h.count > 0 ? <Text style={[styles.heartCount, h.mine && styles.heartCountMine]}>{h.count}</Text> : null}
          </Pressable>
        ) : null}
        {footer}
      </View>
      {unread ? <View style={styles.dot} /> : null}
    </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: rounded.card,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  unread: {
    backgroundColor: colors.teaSoft,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: rounded.button,
    backgroundColor: colors.tea,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: typography.display.fontFamily,
    fontSize: typography.body.sizes.body,
    color: colors.onTea,
  },
  avatarDebt: {
    backgroundColor: colors.busySoft,
  },
  avatarDebtText: {
    color: colors.busy,
  },
  body: {
    flex: 1,
    paddingRight: spacing.xs,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  message: {
    marginTop: 2,
  },
  tag: {
    alignSelf: 'flex-start',
    marginTop: spacing.xxs,
    backgroundColor: colors.busySoft,
    borderRadius: rounded.pill,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
  },
  tagText: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.caption,
    color: colors.busy,
  },
  heart: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: spacing.xs,
  },
  heartCount: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.small,
    color: colors.muted,
  },
  heartCountMine: {
    color: colors.alert,
  },
  dot: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 9,
    height: 9,
    borderRadius: rounded.pill,
    backgroundColor: colors.tea,
  },
});
