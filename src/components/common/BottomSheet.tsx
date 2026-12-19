import { ReactNode, useEffect, useRef, useState } from "react";
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { useThemeStore } from "../../store/useThemeStore";
import { projectMomentum, rubberBand, spring } from "../../utils/motion";

interface BottomSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Sheet that slides up over a dimmed background. Dismiss it by dragging the
 * header down, tapping outside, the close button, or Android's back gesture.
 */
export default function BottomSheet({ visible, title, onClose, children }: BottomSheetProps) {
  const { colors } = useThemeStore();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const reduceMotion = useReduceMotion();

  const [mounted, setMounted] = useState(visible);
  const [sheetHeight, setSheetHeight] = useState(0);

  // Distance below the resting position: 0 is open, sheetHeight is closed.
  const offset = useRef(new Animated.Value(windowHeight)).current;
  const hasOpened = useRef(false);
  // Callers may reset their state on close; keep the old title while sliding away.
  const shownTitle = useRef(title);
  if (visible) shownTitle.current = title;
  const dragStart = useRef(0);
  const releaseVelocity = useRef(0);
  const latest = useRef({ onClose, sheetHeight, visible });
  latest.current = { onClose, sheetHeight, visible };

  // Springs always start from the current position, so this can interrupt itself.
  const settle = (toValue: number, onClosed?: () => void) => {
    const velocity = releaseVelocity.current;
    releaseVelocity.current = 0;
    Animated.spring(offset, {
      toValue,
      velocity,
      useNativeDriver: true,
      overshootClamping: true,
      // The screen below can't be touched until the modal is gone, so closing is
      // quicker and ends as soon as the sheet is practically off screen.
      restDisplacementThreshold: onClosed ? 8 : 1,
      restSpeedThreshold: onClosed ? 400 : 20,
      ...spring(onClosed ? 0.25 : 0.35),
    }).start(({ finished }) => {
      if (finished) onClosed?.();
    });
  };

  useEffect(() => {
    if (visible) {
      Keyboard.dismiss(); // otherwise it stays up over the sheet, and number pads have no Done key
      setMounted(true);
      if (hasOpened.current) settle(0);
    } else if (mounted) {
      settle(sheetHeight || windowHeight, () => {
        if (latest.current.visible) return;
        hasOpened.current = false;
        setMounted(false);
      });
    }
  }, [visible]);

  const handleLayout = (height: number) => {
    setSheetHeight(height);
    if (hasOpened.current || !latest.current.visible) return;
    hasOpened.current = true;
    offset.setValue(height);
    settle(0);
  };

  const pan = useRef(
    PanResponder.create({
      // Claim on touch start: moves alone never reach a responder inside a Modal.
      // The close button still works because the innermost view is asked first.
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        offset.stopAnimation((value) => {
          dragStart.current = value;
        });
      },
      onPanResponderMove: (_, g) => {
        const position = dragStart.current + g.dy;
        offset.setValue(
          position >= 0 ? position : rubberBand(position, latest.current.sheetHeight)
        );
      },
      onPanResponderRelease: (_, g) => {
        const { sheetHeight: height, onClose: close } = latest.current;
        const landing = dragStart.current + g.dy + projectMomentum(g.vy);
        releaseVelocity.current = g.vy * 1000;
        if (landing > height / 2) close();
        else settle(0);
      },
      onPanResponderTerminate: () => settle(0),
    })
  ).current;

  if (!mounted) return null;

  const openness = offset.interpolate({
    inputRange: [0, sheetHeight || windowHeight],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay, opacity: openness }]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        />
      </Animated.View>

      <KeyboardAvoidingView behavior="padding" style={styles.container} pointerEvents="box-none">
        <Animated.View
          accessibilityViewIsModal
          onLayout={(e) => handleLayout(e.nativeEvent.layout.height)}
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, paddingBottom: insets.bottom + 12 },
            reduceMotion ? { opacity: openness } : { transform: [{ translateY: offset }] },
          ]}
        >
          {/* Fills the space underneath when the sheet is pulled up past its limit */}
          <View style={[styles.underfill, { backgroundColor: colors.surface }]} />
          <View {...pan.panHandlers}>
            <View style={[styles.handle, { backgroundColor: colors.gray300 }]} />
            <View style={styles.header}>
              <Text
                accessibilityRole="header"
                style={[styles.title, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {shownTitle.current}
              </Text>
              <Pressable
                onPress={onClose}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <MaterialCommunityIcons name="close" size={24} color={colors.textMuted} />
              </Pressable>
            </View>
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "80%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  underfill: { position: "absolute", left: 0, right: 0, top: "100%", height: 600 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 12 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  title: { fontSize: 18, fontWeight: "700", flexShrink: 1, marginRight: 12 },
});
