import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretLeft, CaretRight } from 'phosphor-react-native';
import { colors, rounded, spacing, typography } from '@/theme/tokens';
import { text } from '@/theme/text';

interface PeriodPickerProps<P extends string> {
  options: { key: P; label: string }[];
  value: P;
  onChange: (p: P) => void;
  label: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}

/** Üstte dönem seçimi (Gün / Hafta / Ay / Tümü), altında ‹ dönem adı › */
export function PeriodPicker<P extends string>({ options, value, onChange, label, canPrev, canNext, onPrev, onNext }: PeriodPickerProps<P>) {
  return (
    <View>
      <View style={styles.segment} accessibilityRole="tablist">
        {options.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              onPress={() => onChange(o.key)}
              style={[styles.segmentItem, on && styles.segmentOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.segmentLabel, on && styles.segmentLabelOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.nav}>
        <Pressable
          onPress={canPrev ? onPrev : undefined}
          style={[styles.arrow, !canPrev && styles.arrowOff]}
          accessibilityRole="button"
          accessibilityLabel="Önceki dönem"
          disabled={!canPrev}
        >
          <CaretLeft size={20} color={colors.ink} weight="bold" />
        </Pressable>
        <Text style={[text.bodyMedium, styles.navLabel]} numberOfLines={1}>
          {label}
        </Text>
        <Pressable
          onPress={canNext ? onNext : undefined}
          style={[styles.arrow, !canNext && styles.arrowOff]}
          accessibilityRole="button"
          accessibilityLabel="Sonraki dönem"
          disabled={!canNext}
        >
          <CaretRight size={20} color={colors.ink} weight="bold" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: rounded.button,
    padding: spacing.xxs,
    gap: spacing.xxs,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rounded.button - 3,
  },
  segmentOn: {
    backgroundColor: colors.ink,
  },
  segmentLabel: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.body,
    color: colors.muted,
  },
  segmentLabelOn: {
    color: colors.ground,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: rounded.button,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowOff: {
    opacity: 0.3,
  },
  navLabel: {
    flex: 1,
    textAlign: 'center',
  },
});
