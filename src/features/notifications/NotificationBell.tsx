import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { limit, orderBy, query } from 'firebase/firestore';
import { Bell } from 'phosphor-react-native';
import { useSession } from '@/features/auth/session';
import { typedCollection } from '@/lib/firebase';
import { useLiveCollection } from '@/lib/useFirestore';
import type { AnnouncementDoc, InboxDoc } from '@/types/models';
import { colors, rounded } from '@/theme/tokens';
import { useLastSeen } from './api';

/** Menü başlığındaki zil: okunmamış duyuru/hatırlatma varsa kırmızı nokta (en yeni 1'er doküman okunur). */
export function NotificationBell() {
  const session = useSession((s) => s.session);
  const uid = session.status === 'signedIn' && session.profile.status === 'active' ? session.profile.id : null;
  const latestAnnouncement = useLiveCollection(uid ? 'announcements-latest' : null, () =>
    query(typedCollection<AnnouncementDoc>('announcements'), orderBy('createdAt', 'desc'), limit(1)),
  );
  const latestInbox = useLiveCollection(uid ? `inbox-latest-${uid}` : null, () =>
    query(typedCollection<InboxDoc>(`users/${uid}/inbox`), orderBy('createdAt', 'desc'), limit(1)),
  );
  const [lastSeen] = useLastSeen();
  const latest = Math.max(
    latestAnnouncement.items[0]?.createdAt?.toMillis() ?? 0,
    latestInbox.items[0]?.createdAt?.toMillis() ?? 0,
  );
  const unread = lastSeen !== null && latest > lastSeen;

  return (
    <Pressable
      onPress={() => router.push('/(student)/notifications')}
      hitSlop={6}
      style={({ pressed }) => [styles.bell, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={unread ? 'Bildirimler, okunmamış var' : 'Bildirimler'}
    >
      <Bell size={22} color={colors.ink} />
      {unread ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: {
    width: 44,
    height: 44,
    borderRadius: rounded.button,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  dot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: rounded.pill,
    backgroundColor: colors.alert,
    borderWidth: 2,
    borderColor: colors.surface,
  },
});
