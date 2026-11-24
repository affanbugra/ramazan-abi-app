import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, StatusToggle, TextField } from '@/components/ui';
import { useSession } from '@/features/auth/session';
import { deleteAnnouncement, sendAnnouncement, useAnnouncements } from '@/features/notifications/api';
import { FeedRow } from '@/features/notifications/FeedRow';
import { formatDateTime } from '@/utils/format';
import { colors, layout, spacing, typography } from '@/theme/tokens';
import { text } from '@/theme/text';

const MAX_LENGTH = 500;

/** Duyuru yap: metin + "telefonlara da gönder"; gönderen adı hesaba göre (Ramazan abi / Affan Buğra). */
export default function AnnounceScreen() {
  const session = useSession((s) => s.session);
  const profile = session.status === 'signedIn' ? session.profile : null;
  const senderName = profile?.announceAs?.trim() || profile?.name || '';
  const [message, setMessage] = useState('');
  const [push, setPush] = useState(true);
  const [sending, setSending] = useState(false);
  const { items, loading } = useAnnouncements(true);

  const send = () => {
    const clean = message.trim();
    if (!clean || sending) return;
    Alert.alert(
      push ? 'Herkese gönderilsin mi?' : 'Duyuru yayınlansın mı?',
      push ? 'Bildirim olarak herkesin telefonuna gidecek.' : 'Sadece uygulamadaki Bildirimler ekranında görünecek.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Gönder',
          onPress: async () => {
            setSending(true);
            const result = await sendAnnouncement(clean, push);
            setSending(false);
            if (result.ok) setMessage('');
            else Alert.alert('Gönderilemedi', result.message);
          },
        },
      ],
    );
  };

  const remove = (id: string) =>
    Alert.alert('Duyuru silinsin mi?', 'Bildirimler ekranından kalkar. Telefonlara gitmiş bildirim geri alınamaz.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => deleteAnnouncement(id).catch(() => Alert.alert('Silinemedi', 'İnternet bağlantını kontrol edip tekrar dene.')),
      },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={[text.displayL, styles.title]} accessibilityRole="header">
        Duyuru yap
      </Text>
      <Text style={[text.small, styles.hint]}>Öğrencilere "{senderName}" adıyla görünür.</Text>
      <TextField
        label="Duyuru"
        value={message}
        onChangeText={setMessage}
        placeholder="Ör. Yeni ürün: Tavuk Pilav menüde!"
        multiline
        maxLength={MAX_LENGTH}
        containerStyle={styles.field}
      />
      <View style={styles.toggle}>
        <StatusToggle
          label="Telefonlara bildirim de gönder"
          on={push}
          onTone="fresh"
          offTone="neutral"
          onPress={() => setPush((p) => !p)}
          accessibilityLabel={push ? 'Telefonlara bildirim gönderilecek' : 'Sadece uygulamada görünecek'}
        />
        <Text style={[text.caption, styles.toggleHint]}>Kapalıysa sadece Bildirimler ekranında görünür.</Text>
      </View>
      <Button title="Duyuruyu gönder" loading={sending} disabled={message.trim().length === 0} onPress={send} style={styles.send} />

      <Text style={styles.section}>Önceki duyurular</Text>
      {loading ? (
        <ActivityIndicator color={colors.ink} />
      ) : items.length === 0 ? (
        <Text style={text.small}>Henüz duyuru yok.</Text>
      ) : (
        items.map((a) => (
          <FeedRow
            key={a.id}
            senderName={a.senderName}
            textValue={a.text}
            time={a.createdAt ? formatDateTime(a.createdAt) : ''}
            heart={{ count: a.heartCount ?? 0, mine: false }}
            footer={
              <Pressable onPress={() => remove(a.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Duyuruyu sil">
                <Text style={styles.delete}>Sil</Text>
              </Pressable>
            }
          />
        ))
      )}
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
    marginBottom: spacing.xxs,
  },
  hint: {
    color: colors.muted,
  },
  field: {
    marginTop: spacing.md,
  },
  toggle: {
    marginTop: spacing.md,
  },
  toggleHint: {
    marginTop: spacing.xxs,
  },
  send: {
    marginTop: spacing.lg,
  },
  section: {
    ...text.caption,
    fontFamily: typography.body.fontFamily.semiBold,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginTop: spacing.xl,
    marginBottom: spacing.xs,
  },
  delete: {
    fontFamily: typography.body.fontFamily.semiBold,
    fontSize: typography.body.sizes.small,
    color: colors.tea,
    marginTop: spacing.xxs,
  },
});
