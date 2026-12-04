import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCategories, useProducts } from '@/features/menu/api';
import { BarChart, ChartBox, DonutChart, RankList } from '@/features/reports/charts';
import { buildBars, buildReport, periodRange, PERIODS, shiftAnchor, useDailyStatsRange, type Period } from '@/features/reports/api';
import { PeriodPicker } from '@/features/reports/PeriodPicker';
import { maybeShowInterstitial } from '@/features/ads/interstitial';
import { businessDate } from '@/utils/businessDay';
import { formatPrice } from '@/utils/format';
import { colors, layout, spacing } from '@/theme/tokens';
import { text } from '@/theme/text';

const CHART_TITLE: Record<Period, string> = {
  day: 'Saatlere göre',
  week: 'Günlere göre',
  month: 'Haftalara göre',
  all: 'Aylara göre',
};

/** Raporlar: Gün / Hafta / Ay / Tümü; büyük ciro, sütun (boy ciro, içinde sipariş), kategori halkası, en çok satan 10. */
export default function ReportsScreen() {
  useEffect(() => maybeShowInterstitial(), []);
  const today = businessDate();
  const [period, setPeriod] = useState<Period>('day');
  const [anchor, setAnchor] = useState(today);
  const range = periodRange(period, anchor, today);
  const { items, loading, error } = useDailyStatsRange(range);
  const { items: products } = useProducts();
  const { items: categories } = useCategories();
  const report = buildReport(items, products, categories, 10);
  const bars = buildBars(period, range, items, today);

  const changePeriod = (p: Period) => {
    setPeriod(p);
    setAnchor(today);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[text.displayL, styles.title]} accessibilityRole="header">
          Raporlar
        </Text>
        <PeriodPicker
          options={PERIODS}
          value={period}
          onChange={changePeriod}
          label={range.label}
          canPrev={period !== 'all'}
          canNext={range.canNext}
          onPrev={() => setAnchor(shiftAnchor(period, anchor, -1))}
          onNext={() => setAnchor(shiftAnchor(period, anchor, 1))}
        />

        {loading ? (
          <ActivityIndicator color={colors.ink} style={styles.status} />
        ) : error ? (
          <Text style={[text.error, styles.status]}>Raporlar yüklenemedi. İnternet bağlantını kontrol et.</Text>
        ) : (
          <>
            <Text style={styles.heroNumber} accessibilityLabel={`Ciro ${formatPrice(report.revenue)}`}>
              {formatPrice(report.revenue)}
            </Text>
            <Text style={[text.body, styles.heroSub]}>{report.delivered} sipariş teslim edildi</Text>

            {report.delivered === 0 ? (
              <Text style={[text.body, styles.empty]}>Bu dönemde satış yok.</Text>
            ) : (
              <>
                {bars.length > 0 ? (
                  <ChartBox title={CHART_TITLE[period]}>
                    <BarChart bars={bars} />
                  </ChartBox>
                ) : null}
                <ChartBox title="Kategorilere göre ciro">
                  <DonutChart slices={report.categories} />
                </ChartBox>
                <ChartBox title="En çok satanlar">
                  <RankList items={report.top} />
                </ChartBox>
                <View style={styles.statRow}>
                  <Text style={[text.body, styles.flex]}>Ortalama hazırlama süresi</Text>
                  <Text style={text.bodyMedium}>{report.avgPrepMinutes !== null ? `${report.avgPrepMinutes} dk` : '—'}</Text>
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.xxl,
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
  },
  title: {
    marginBottom: spacing.md,
  },
  status: {
    paddingVertical: spacing.xl,
  },
  heroNumber: {
    ...text.displayXl,
    color: colors.ink,
    marginTop: spacing.md,
  },
  heroSub: {
    color: colors.muted,
  },
  empty: {
    marginTop: spacing.lg,
    color: colors.muted,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    marginTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
});
