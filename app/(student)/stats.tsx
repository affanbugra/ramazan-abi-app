import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSession } from '@/features/auth/session';
import { membershipLabel } from '@/features/profile/api';
import { buildMyStats, useMyMonthStats } from '@/features/profile/stats';
import { buildBars, periodRange, shiftAnchor, type Period } from '@/features/reports/api';
import { BarChart, ChartBox, DonutChart, RankList } from '@/features/reports/charts';
import { PeriodPicker } from '@/features/reports/PeriodPicker';
import { maybeShowInterstitial } from '@/features/ads/interstitial';
import { businessDate } from '@/utils/businessDay';
import { formatPrice } from '@/utils/format';
import { colors, layout, rounded, spacing } from '@/theme/tokens';
import { text } from '@/theme/text';

type StudentPeriod = Exclude<Period, 'day'>;

const PERIODS: { key: StudentPeriod; label: string }[] = [
  { key: 'week', label: 'Hafta' },
  { key: 'month', label: 'Ay' },
  { key: 'all', label: 'Tümü' },
];

const CHART_TITLE: Record<StudentPeriod, string> = {
  week: 'Günlere göre',
  month: 'Haftalara göre',
  all: 'Aylara göre',
};

/** Öğrencinin kendi istatistikleri (yalnız kendi verisi; kantinin toplamları hiç görünmez). */
export default function StatsScreen() {
  useEffect(() => maybeShowInterstitial(), []);
  const session = useSession((s) => s.session);
  const profile = session.status === 'signedIn' ? session.profile : null;
  const today = businessDate();
  const [period, setPeriod] = useState<StudentPeriod>('week');
  const [anchor, setAnchor] = useState(today);
  const range = periodRange(period, anchor, today);
  const { items: months, loading, error } = useMyMonthStats(profile?.id ?? null);
  const stats = buildMyStats(months, range, 5);
  const bars = buildBars(period, range, stats.days, today);
  const since = membershipLabel(profile?.createdAt);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={[text.displayL, styles.title]} accessibilityRole="header">
        İstatistiklerim
      </Text>
      <PeriodPicker
        options={PERIODS}
        value={period}
        onChange={(p) => {
          setPeriod(p);
          setAnchor(today);
        }}
        label={range.label}
        canPrev={period !== 'all'}
        canNext={range.canNext}
        onPrev={() => setAnchor(shiftAnchor(period, anchor, -1))}
        onNext={() => setAnchor(shiftAnchor(period, anchor, 1))}
      />

      {loading ? (
        <ActivityIndicator color={colors.ink} style={styles.status} />
      ) : error ? (
        <Text style={[text.error, styles.status]}>İstatistikler yüklenemedi. İnternet bağlantını kontrol et.</Text>
      ) : (
        <>
          <Text style={styles.heroNumber}>{formatPrice(stats.spent)}</Text>
          <Text style={[text.body, styles.heroSub]}>{stats.count} sipariş</Text>

          {stats.count === 0 ? (
            <Text style={[text.body, styles.empty]}>Bu dönemde siparişin yok.</Text>
          ) : (
            <>
              {bars.length > 0 ? (
                <ChartBox title={CHART_TITLE[period]}>
                  <BarChart bars={bars} />
                </ChartBox>
              ) : null}
              <ChartBox title="En çok sipariş ettiklerin">
                <RankList items={stats.top} />
              </ChartBox>
              <ChartBox title="Ne yiyorsun?">
                <DonutChart slices={stats.categories} />
              </ChartBox>
            </>
          )}

          <View style={styles.facts}>
            {stats.favorite ? (
              <View style={styles.fact}>
                <Text style={styles.factLabel}>En sevdiğin</Text>
                <Text style={styles.factValue} numberOfLines={2}>
                  {stats.favorite}
                </Text>
              </View>
            ) : null}
            {since ? (
              <View style={styles.fact}>
                <Text style={styles.factLabel}>Kantinde</Text>
                <Text style={styles.factValue}>{since}</Text>
              </View>
            ) : null}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
  facts: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  fact: {
    flex: 1,
    backgroundColor: colors.teaSoft,
    borderRadius: rounded.card,
    padding: spacing.sm,
  },
  factLabel: {
    ...text.caption,
    color: colors.teaDeep,
  },
  factValue: {
    ...text.displayM,
    color: colors.teaDeep,
    marginTop: 2,
  },
});
