import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusToggle } from '@/components/ui';
import { useSession } from '@/features/auth/session';
import { prefValue, updateNotifPrefs } from '@/features/profile/api';
import { permissionState, requestPermissionAndRegister, type PermissionState } from '@/lib/notifications';
import type { NotifPrefs } from '@/types/models';
import { colors, layout, rounded, spacing, typography } from '@/theme/tokens';
import { text } from '@/theme/text';

const OPTIONS: { key: keyof NotifPrefs; label: string; hint: string }[] = [
  { key: 'announcements', label: 'Duyurular', hint: 'Yeni ürünler, kantin haberleri, güncellemeler' },
  { key: 'shopOpened', label: 'Kantin açıldı', hint: 'Kantin açılınca haber ver' },
  { key: 'shopClosed', label: 'Kantin kapandı', hint: 'Sessiz bildirim' },
];

/** Profil → Bildirimler: telefonun bildirim izni + duyuru ve kantin bildirimi tercihleri. */
export default function NotificationSettingsScreen() {
  const session = useSession((s) => s.session);
  const profile = session.status === 'signedIn' ? session.profile : null;
  const [permission, setPermission] = useState<PermissionState | null>(null);

  const refresh = useCallback(() => {
    permissionState()
      .then(setPermission)
      .catch(() => setPermission(null));
  }, []);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  if (!profile) return null;

  const openPermission = async () => {
    if (permission === 'undetermined') setPermission(await requestPermissionAndRegister(profile.id));
    else Linking.openSettings().catch(() => undefined);
  };

  const toggle = (key: keyof NotifPrefs) => {
    const next: NotifPrefs = { ...profile.notifPrefs, [key]: !prefValue(profile.notifPrefs, key) };
    updateNotifPrefs(profile.id, next).catch(() => Alert.alert('Kaydedilemedi', 'İnternet bağlantını kontrol edip tekrar dene.'));
  };

  const granted = permission === 'granted';

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={[text.displayL, styles.title]} accessibilityRole="header">
        Bildirimler
      </Text>

      <Pressable
        onPress={granted ? undefined : openPermission}
        style={styles.permission}
        accessibilityRole={granted ? undefined : 'button'}
      >
        <View style={styles.flex}>
          <Text style={text.bodyMedium}>Telefon bildirimleri</Text>
          <Text style={text.small}>{granted ? 'Açık' : 'Kapalı. Sipariş hazır olunca haber alamazsın.'}</Text>
        </View>
        {granted ? <Text style={styles.on}>Açık</Text> : <Text style={styles.open}>Aç</Text>}
      </Pressable>

      <View style={styles.group}>
        {OPTIONS.map((o) => {
          const on = prefValue(profile.notifPrefs, o.key);
          return (
            <View key={o.key} style={styles.option}>
              <View style={styles.flex}>
                <Text style={text.bodyMedium}>{o.label}</Text>
                <Text style={text.small}>{o.hint}</Text>
              </View>
              <View style={styles.toggle}>
                <StatusToggle
                  label={on ? 'Açık' : 'Kapalı'}
                  on={on}
                  onTone="fresh"
                  offTone="neutral"
                  onPress={() => toggle(o.key)}
                  accessibilityLabel={`${o.label}, ${on ? 'açık' : 'kapalı'}`}
                />
              </View>
            </View>
          );
        })}
      </View>
      <Text style={[text.small, styles.note]}>
        Sipariş durumu ve borç hatırlatmaları her zaman gelir. Duyuruları kapatsan da Bildirimler ekranında görebilirsin.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.xxl,
    width: '100%',
    maxWidth: layout.formMaxWidth,
    alignSelf: 'center',
  },
  title: {
    marginBottom: spacing.md,
  },
  flex: {
    flex: 1,
  },
  permission: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: rounded.card,
    padding: spacing.sm,
  },
  on: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.body,
    color: colors.fresh,
  },
  open: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.body,
    color: colors.tea,
  },
  group: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: rounded.card,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  toggle: {
    width: 112,
  },
  note: {
    marginTop: spacing.sm,
    color: colors.muted,
  },
});
