import { SplashScreen, Stack } from "expo-router";
import { useFonts } from "expo-font";
import { useEffect, useRef } from "react";
import { overrideTextDefaultFont } from "../providers/fontProvider";
import { ThemeProvider, useTheme } from "../providers/themeProvider";
import * as Notifications from "expo-notifications";
import {
  ensureNotificationCategories,
  handleNotificationResponse,
  requestNotificationPermissions,
  syncMedicineNotifications,
} from "../utils/notifications";
import { resetDailyTakenIfNeeded } from "../storage/medicines";

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootStack() {
  const { colors } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="auth" />
      <Stack.Screen name="home" />
      <Stack.Screen name="add" />
      <Stack.Screen name="calendar" />
      <Stack.Screen name="history" />
      <Stack.Screen name="refills" />
      <Stack.Screen name="backup" />
    </Stack>
  );
}

export default function Layout() {
  const [fontsLoaded] = useFonts({
    ComicRegular: require("../assets/fonts/ComicRelief-Regular.ttf"),
    ComicBold: require("../assets/fonts/ComicRelief-Bold.ttf"),
  });
  const responseSub = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    if (fontsLoaded) {
      overrideTextDefaultFont("ComicBold");
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      await resetDailyTakenIfNeeded();
      await ensureNotificationCategories();
      const granted = await requestNotificationPermissions();
      if (!cancelled && granted) {
        await syncMedicineNotifications();
      }
    })().catch((error) => {
      console.error("Notification setup failed", error);
    });

    responseSub.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        handleNotificationResponse(response).catch((error) => {
          console.error("Notification response failed", error);
        });
      }
    );

    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        handleNotificationResponse(response).catch(() => {});
      }
    });

    return () => {
      cancelled = true;
      responseSub.current?.remove();
    };
  }, []);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <ThemeProvider>
      <RootStack />
    </ThemeProvider>
  );
}
