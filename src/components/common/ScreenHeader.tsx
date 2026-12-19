import { ReactNode } from "react";
import { StatusBar, StyleProp, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeStore } from "../../store/useThemeStore";

interface ScreenHeaderProps {
  children: ReactNode;
  /** Compiled into `style` by NativeWind. */
  className?: string;
  style?: StyleProp<ViewStyle>;
}

/** Top area of every screen. Clears the notch or status bar on any device. */
export default function ScreenHeader({ children, style }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const { isDark } = useThemeStore();
  return (
    <View style={[style, { paddingTop: insets.top + 8 }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      {children}
    </View>
  );
}
