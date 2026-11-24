import React, { useEffect } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';
import { Bell } from 'phosphor-react-native';
import { EmptyState } from '@/components/ui';
import { useSession } from '@/features/auth/session';
import { mergeFeed, setHeart, useAnnouncements, useInbox, useLastSeen, useMyHearts } from '@/features/notifications/api';
import { FeedRow } from '@/features/notifications/FeedRow';
import { addDays, businessDate, dayLabelWithWeekday } from '@/utils/businessDay';
import { formatTime } from '@/utils/format';
import { colors, layout, spacing, typography } from '@/theme/tokens';
import { text } from '@/theme/text';
import { Timestamp } from 'firebase/firestore';

function dayHeader(at: number): string {
  const d = businessDate(new Date(at));
  const today = businessDate();
  if (d === today) return 'Bugün';
  if (d === addDays(today, -1)) return 'Dün';
  return dayLabelWithWeekday(d);
}

/** Bildirimler: duyurular + kişiye özel borç hatırlatmaları (sipariş bildirimleri Siparişlerim'de). */
export default function NotificationsScreen() {
  const session = useSession((s) => s.session);
  const uid = session.status === 'signedIn' ? session.profile.id : null;
  const announcements = useAnnouncements(uid !== null);
  const inbox = useInbox(uid);
  const myHearts = useMyHearts(uid);
  const [lastSeen, markSeen] = useLastSeen();
  const feed = mergeFeed(announcements.items, inbox.items);
  const latest = feed[0]?.at ?? 0;
  // Açılıştaki "okunmamış" durumu ekranda kalsın; zil noktası ise hemen kalksın
  const [seenAtOpen] = React.useState(() => lastSeen ?? 0);

  useEffect(() => {
    if (latest > 0) markSeen(latest);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest]);

  const loading = announcements.loading || inbox.loading;
  let lastHeader = '';

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={[text.displayL, styles.title]} accessibilityRole="header">
        Bildirimler
      </Text>
      {loading ? (
        <ActivityIndicator color={colors.ink} style={styles.status} />
      ) : feed.length === 0 ? (
        <EmptyState icon={<Bell size={40} color={colors.teaDeep} />} title="Henüz bildirim yok" />
      ) : (
        feed.map((item) => {
          const header = dayHeader(item.at);
          const showHeader = header !== lastHeader;
          lastHeader = header;
          return (
            <React.Fragment key={item.id}>
              {showHeader ? <Text style={styles.day}>{header}</Text> : null}
              <FeedRow
                senderName={item.senderName}
                textValue={item.text}
                time={formatTime(Timestamp.fromMillis(item.at))}
                debt={item.kind === 'debt'}
                unread={item.at > seenAtOpen}
                heart={
                  item.kind === 'announcement' && uid
                    ? {
                        count: item.heartCount,
                        mine: myHearts.has(item.id),
                        onChange: (on) => setHeart(item.id, uid, on).catch(() => undefined),
                      }
                    : undefined
                }
              />
            </React.Fragment>
          );
        })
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
    marginBottom: spacing.sm,
  },
  status: {
    paddingVertical: spacing.xl,
  },
  day: {
    ...text.caption,
    fontFamily: typography.body.fontFamily.semiBold,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
});
