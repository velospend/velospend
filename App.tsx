import { useEffect, useState } from "react";
import { View, ActivityIndicator, Appearance } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { NavigationContainer } from "@react-navigation/native";
import { createTables, seedGuestUser } from "./src/database/schema";
import RootNavigator, { navigationRef } from "./src/navigation";
import { removeOldExports } from "./src/services/exportData";
import { useReminders } from "./src/hooks/useReminders";
import { COLORS } from "./src/constants";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { usePrivacyStore } from "./src/store/usePrivacyStore";
import { useMonthStartStore } from "./src/store/useMonthStartStore";
import { useThemeStore } from "./src/store/useThemeStore";

export default function App() {
  const { loadTheme, syncSystemTheme } = useThemeStore();
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        createTables();
        seedGuestUser();
        removeOldExports();
        await Promise.all([
          loadTheme(),
          usePrivacyStore.getState().loadPreference(),
          useMonthStartStore.getState().loadStartDay(),
        ]);
        console.log("✅ App initialized successfully");
      } catch (error) {
        console.error("❌ Initialization failed:", error);
      } finally {
        setDbReady(true);
      }
    };
    init();
  }, []);

  const openTappedReminder = useReminders(dbReady);

  // listen for system theme changes
  useEffect(() => {
    const subscription = Appearance.addChangeListener(() => {
      syncSystemTheme();
    });
    return () => subscription.remove();
  }, []);

  if (!dbReady) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: COLORS.primary,
        }}
      >
        <ActivityIndicator size="large" color="white" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NavigationContainer ref={navigationRef} onReady={openTappedReminder}>
          <RootNavigator />
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}