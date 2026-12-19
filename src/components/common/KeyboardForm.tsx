import { ReactNode, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  KeyboardEvent,
  ScrollView,
  StyleProp,
  StyleSheet,
  TextInput,
  View,
  ViewStyle,
} from "react-native";

const GAP_ABOVE_KEYBOARD = 24;

interface KeyboardFormProps {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

/** Scrolling form that keeps the field being typed in above the keyboard. */
export default function KeyboardForm({ children, contentContainerStyle }: KeyboardFormProps) {
  const scroll = useRef<ScrollView>(null);
  const frame = useRef<View>(null);
  const scrollY = useRef(0);
  const keyboardTop = useRef<number | null>(null);
  // Only fields inside this form, so a picker's search box never scrolls it.
  const hasFocus = useRef(false);
  const [covered, setCovered] = useState(0);

  // measure, not measureInWindow: on Android that one leaves out the status bar.
  const revealFocusedField = () => {
    if (!hasFocus.current) return;
    TextInput.State.currentlyFocusedInput()?.measure((_x, _y, _width, height, _pageX, y) => {
      if (keyboardTop.current === null) return;
      const hidden = y + height + GAP_ABOVE_KEYBOARD - keyboardTop.current;
      if (hidden > 0) scroll.current?.scrollTo({ y: scrollY.current + hidden });
    });
  };

  useEffect(() => {
    const onShow = (e: KeyboardEvent) => {
      const top = e.endCoordinates.screenY;
      keyboardTop.current = top;
      frame.current?.measure((_x, _y, _width, height, _pageX, y) => {
        setCovered(Math.max(0, y + height - top));
        // When the space below changes, onContentSizeChange reveals it again.
        revealFocusedField();
      });
    };
    const onHide = () => {
      keyboardTop.current = null;
      setCovered(0);
    };
    const subscriptions = [
      Keyboard.addListener("keyboardDidShow", onShow),
      Keyboard.addListener("keyboardDidHide", onHide),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, []);

  const { paddingBottom } = StyleSheet.flatten(contentContainerStyle) ?? {};
  const restingPadding = typeof paddingBottom === "number" ? paddingBottom : 0;

  return (
    <View
      ref={frame}
      collapsable={false}
      style={{ flex: 1 }}
      onFocus={() => {
        hasFocus.current = true;
        revealFocusedField();
      }}
      onBlur={() => {
        hasFocus.current = false;
      }}
    >
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={[contentContainerStyle, { paddingBottom: restingPadding + covered }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
        }}
        onContentSizeChange={revealFocusedField}
      >
        {children}
      </ScrollView>
    </View>
  );
}
