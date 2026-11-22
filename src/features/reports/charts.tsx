// Rapor ve istatistik grafikleri: sütun (boy = ciro, içinde sipariş sayısı), halka (kategori), sıralı liste.
// Kantinci raporları ve öğrenci istatistikleri aynı bileşenleri kullanır.
import React, { useRef } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { chartColors, colors, rounded, spacing, typography } from '@/theme/tokens';
import { text } from '@/theme/text';

export interface Bar {
  key: string;
  label: string;
  value: number; // boy (ciro, ₺)
  count: number; // çubuğun içinde (sipariş sayısı)
  current?: boolean; // içinde bulunulan gün/hafta/ay koyu
}

const BAR_AREA = 120;
const SCROLL_AFTER = 12; // 12'den fazla sütun yan yana kaydırılır

/** "7.840" → "7,8 bin"; dar grafikte (çok sütun) sadece bin sayısı */
function shortMoney(value: number, narrow: boolean): string {
  if (value >= 1000) {
    const k = value / 1000;
    if (narrow) return String(Math.round(k));
    return `${k.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} bin`;
  }
  return value.toLocaleString('tr-TR');
}

export function BarChart({ bars }: { bars: Bar[] }) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const max = Math.max(1, ...bars.map((b) => b.value));
  const narrow = bars.length > 8;
  const scroll = bars.length > SCROLL_AFTER;

  const columns = bars.map((b) => {
    const h = b.value > 0 ? Math.max(4, (b.value / max) * BAR_AREA) : 2;
    return (
      <View
        key={b.key}
        style={[styles.barCol, scroll && styles.barColFixed]}
        accessible
        accessibilityLabel={`${b.label}: ${b.value.toLocaleString('tr-TR')} lira, ${b.count} sipariş`}
      >
        <Text style={[styles.barValue, narrow && styles.barValueNarrow]} numberOfLines={1}>
          {b.value > 0 ? shortMoney(b.value, narrow) : ''}
        </Text>
        <View style={[styles.bar, { height: h }, b.current && styles.barCurrent, b.value === 0 && styles.barEmpty]}>
          {h > 24 && b.count > 0 ? (
            <Text style={[styles.barCount, narrow && styles.barCountNarrow]} numberOfLines={1}>
              {b.count}
            </Text>
          ) : null}
        </View>
        <Text style={styles.barLabel} numberOfLines={1}>
          {b.label}
        </Text>
      </View>
    );
  });

  if (!scroll) return <View style={styles.bars}>{columns}</View>;
  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
    >
      <View style={styles.bars}>{columns}</View>
    </ScrollView>
  );
}

export interface Slice {
  key: string;
  name: string;
  value: number;
}

const DONUT_SIZE = 128;
const DONUT_STROKE = 24;
const MAX_SLICES = 6; // fazlası "Diğer"de toplanır

export function DonutChart({ slices }: { slices: Slice[] }) {
  const sorted = [...slices].filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
  const shown = sorted.slice(0, MAX_SLICES);
  const rest = sorted.slice(MAX_SLICES).reduce((sum, s) => sum + s.value, 0);
  const parts = rest > 0 ? [...shown, { key: '__rest', name: 'Diğer', value: rest }] : shown;
  const total = parts.reduce((sum, s) => sum + s.value, 0);
  if (total === 0) return null;

  const r = (DONUT_SIZE - DONUT_STROKE) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <View style={styles.donutRow}>
      <Svg width={DONUT_SIZE} height={DONUT_SIZE} style={styles.donut}>
        {parts.map((p, i) => {
          const len = (p.value / total) * c;
          const el = (
            <Circle
              key={p.key}
              cx={DONUT_SIZE / 2}
              cy={DONUT_SIZE / 2}
              r={r}
              stroke={chartColors[i % chartColors.length]}
              strokeWidth={DONUT_STROKE}
              fill="none"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${DONUT_SIZE / 2} ${DONUT_SIZE / 2})`}
            />
          );
          offset += len;
          return el;
        })}
      </Svg>
      <View style={styles.legend}>
        {parts.map((p, i) => (
          <View key={p.key} style={styles.legendRow}>
            <View style={[styles.swatch, { backgroundColor: chartColors[i % chartColors.length] }]} />
            <Text style={[text.small, styles.flex]} numberOfLines={1}>
              {p.name}
            </Text>
            <Text style={styles.legendValue}>%{Math.round((p.value / total) * 100)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function RankList({ items }: { items: { key: string; name: string; qty: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.qty));
  return (
    <View style={styles.rank}>
      {items.map((item, i) => (
        <View key={item.key} accessible accessibilityLabel={`${i + 1}. ${item.name}, ${item.qty} adet`}>
          <View style={styles.rankRow}>
            <Text style={styles.rankNo}>{i + 1}</Text>
            <Text style={[text.body, styles.flex]} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={text.bodyMedium}>{item.qty} adet</Text>
          </View>
          <View style={styles.rankTrack}>
            <View style={[styles.rankFill, { width: `${(item.qty / max) * 100}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Gri yüzeyli başlıklı kutu */
export function ChartBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.box}>
      <Text style={[text.bodyMedium, styles.boxTitle]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  box: {
    backgroundColor: colors.surface,
    borderRadius: rounded.card,
    padding: spacing.sm,
    marginTop: spacing.md,
  },
  boxTitle: {
    marginBottom: spacing.sm,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xxs,
    minHeight: BAR_AREA + 40,
  },
  barCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  barColFixed: {
    flex: 0,
    width: 26,
  },
  barValue: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.caption - 1,
    color: colors.muted,
    marginBottom: 2,
  },
  barValueNarrow: {
    fontSize: typography.body.sizes.caption - 2,
  },
  bar: {
    width: '100%',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    backgroundColor: colors.tea,
    opacity: 0.82,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 3,
  },
  barCurrent: {
    opacity: 1,
  },
  barEmpty: {
    backgroundColor: colors.hairline,
    opacity: 1,
  },
  barCount: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.caption - 1,
    color: colors.onTea,
  },
  barCountNarrow: {
    fontSize: typography.body.sizes.caption - 3,
  },
  barLabel: {
    ...text.caption,
    marginTop: spacing.xxs,
  },
  donutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  donut: {
    flexShrink: 0,
  },
  legend: {
    flex: 1,
    gap: 3,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendValue: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.small,
    color: colors.ink,
  },
  rank: {
    gap: spacing.xs,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  rankNo: {
    ...text.small,
    width: 18,
  },
  rankTrack: {
    height: 7,
    marginLeft: 18 + spacing.xs,
    marginTop: 3,
    borderRadius: rounded.pill,
    backgroundColor: colors.hairline,
    overflow: 'hidden',
  },
  rankFill: {
    height: '100%',
    borderRadius: rounded.pill,
    backgroundColor: colors.tea,
  },
});
