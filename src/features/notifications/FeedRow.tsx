import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
}

/** Bildirim / duyuru satırı: gönderen (baş harfler), saat, metin; borç hatırlatmasında "Sana özel". */
export function FeedRow({ senderName, textValue, time, debt, unread, footer }: FeedRowProps) {
  return (
    <View style={[styles.row, unread && styles.unread]} accessible accessibilityLabel={`${senderName}: ${textValue}`}>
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
        {footer}
      </View>
      {unread ? <View style={styles.dot} /> : null}
    </View>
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
