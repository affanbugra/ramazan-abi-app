import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { CaretRight, EnvelopeSimple, InstagramLogo, LinkedinLogo } from 'phosphor-react-native';
import { APP_VERSION } from '@/lib/appVersion';
import { colors, layout, rounded, spacing, typography } from '@/theme/tokens';
import { text } from '@/theme/text';

const LOGO = require('../../assets/images/icon.png');

const LINKS = [
  { key: 'instagram', label: 'Instagram', detail: '@affanbugra', url: 'https://instagram.com/affanbugra', Icon: InstagramLogo },
  { key: 'linkedin', label: 'LinkedIn', detail: 'linkedin.com/in/affanbugra', url: 'https://www.linkedin.com/in/affanbugra', Icon: LinkedinLogo },
  {
    key: 'mail',
    label: 'Öneri / sorun bildir',
    detail: 'E-posta ile yaz',
    url: `mailto:affanbugra@gmail.com?subject=${encodeURIComponent('Ramazan Abi uygulaması')}`,
    Icon: EnvelopeSimple,
  },
] as const;

/** Profil → Uygulama hakkında: uygulama, geliştirici ve iletişim. */
export default function AboutScreen() {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Image source={LOGO} style={styles.logo} contentFit="cover" />
        <Text style={[text.displayL, styles.appName]}>Ramazan Abi</Text>
        <Text style={text.small}>Sürüm {APP_VERSION}</Text>
      </View>

      <View style={styles.story}>
        <View style={styles.dev}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>AB</Text>
          </View>
          <View>
            <Text style={text.displayM}>Affan Buğra Özaytaş</Text>
            <Text style={text.small}>Geliştirici · yurt sakini</Text>
          </View>
        </View>
        <Text style={text.body}>
          Kantinde sıra beklemeyelim, Ramazan abinin de işi kolaylaşsın diye bu uygulamayı yurt için geliştirdim. Bir
          fikrin, önerin olursa ya da bir sorun görürsen yazman yeter.
        </Text>
      </View>

      <View style={styles.links}>
        {LINKS.map(({ key, label, detail, url, Icon }) => (
          <Pressable
            key={key}
            onPress={() => Linking.openURL(url).catch(() => undefined)}
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}
            accessibilityRole="link"
            accessibilityLabel={label}
          >
            <View style={styles.linkIcon}>
              <Icon size={20} color={colors.onTea} />
            </View>
            <View style={styles.flex}>
              <Text style={text.bodyMedium}>{label}</Text>
              <Text style={text.small}>{detail}</Text>
            </View>
            <CaretRight size={18} color={colors.muted} />
          </Pressable>
        ))}
      </View>

      <Text style={[text.caption, styles.note]}>İYC'nin resmi uygulaması değildir.</Text>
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
  flex: {
    flex: 1,
  },
  hero: {
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  logo: {
    width: 88,
    height: 88,
    borderRadius: 22,
  },
  appName: {
    marginTop: spacing.sm,
  },
  story: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: rounded.card,
    padding: spacing.md,
    gap: spacing.sm,
  },
  dev: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: rounded.pill,
    backgroundColor: colors.teaSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: typography.display.fontFamily,
    fontSize: typography.body.sizes.body + 2,
    color: colors.tea,
  },
  links: {
    marginTop: spacing.md,
    gap: spacing.xs,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: rounded.card,
    padding: spacing.sm,
    backgroundColor: colors.ground,
  },
  pressed: {
    opacity: 0.7,
  },
  linkIcon: {
    width: 36,
    height: 36,
    borderRadius: rounded.button,
    backgroundColor: colors.tea,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});
