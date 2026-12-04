import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
} from '@expo-google-fonts/barlow';
import {
  BarlowCondensed_600SemiBold,
} from '@expo-google-fonts/barlow-condensed';
import { startSessionListener, useSession } from '@/features/auth/session';
import { useShopSettings } from '@/features/menu/api';
import { UpdateScreen } from '@/features/update/UpdateScreen';
import { APP_VERSION, isVersionAtLeast } from '@/lib/appVersion';
import { NotificationBridge } from '@/features/notifications/NotificationBridge';
import { setupNotificationChannels } from '@/lib/notifications';
import { initAds } from '@/features/ads/interstitial';
import { colors } from '@/theme/tokens';

// Splash screen'in fontlar ve oturum bilgisi gelene kadar ekranda kalmasını sağla
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    BarlowCondensed_600SemiBold,
  });
  const session = useSession((s) => s.session);
  // settings/shop herkese açık; minAppVersion'dan eski sürüm uygulamaya giremez (zorunlu güncelleme)
  const minAppVersion = useShopSettings().data?.minAppVersion;
  const outdated = Boolean(minAppVersion && !isVersionAtLeast(APP_VERSION, minAppVersion));

  useEffect(() => startSessionListener(), []);
  useEffect(() => initAds(), []);
  useEffect(() => {
    setupNotificationChannels().catch(() => undefined);
  }, []);

  const ready = (fontsLoaded || Boolean(fontError)) && session.status !== 'loading';

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  if (outdated) {
    return (
      <GestureHandlerRootView style={styles.container}>
        <StatusBar style="dark" />
        <UpdateScreen />
      </GestureHandlerRootView>
    );
  }

  const profile = session.status === 'signedIn' ? session.profile : null;
  const isActive = profile?.status === 'active';

  // Rol ve duruma göre yalnızca bir grup erişilebilir; durum değişince expo-router
  // kullanıcıyı ilk erişilebilir ekrana (index → doğru gruba) taşır.
  return (
    <GestureHandlerRootView style={styles.container}>
      <KeyboardProvider>
      <BottomSheetModalProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.ground },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Protected guard={!profile}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={profile?.status === 'suspended'}>
            <Stack.Screen name="suspended" />
          </Stack.Protected>
          <Stack.Protected guard={isActive && profile?.role === 'student'}>
            <Stack.Screen name="(student)" />
          </Stack.Protected>
          <Stack.Protected guard={isActive && profile?.role === 'admin'}>
            <Stack.Screen name="(admin)" />
          </Stack.Protected>
          <Stack.Protected guard={__DEV__}>
            <Stack.Screen name="_kitchen-sink" />
          </Stack.Protected>
        </Stack>
        {profile && isActive ? <NotificationBridge uid={profile.id} role={profile.role} /> : null}
      </BottomSheetModalProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ground,
  },
});
