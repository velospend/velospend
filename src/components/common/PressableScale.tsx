import { useRef } from "react";
import { Animated, Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { spring } from "../../utils/motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressableScaleProps extends Omit<PressableProps, "style"> {
  style?: StyleProp<ViewStyle>;
  /** Compiled into `style` by NativeWind. */
  className?: string;
  /** Size while pressed. Use a smaller value for small buttons. */
  scale?: number;
}

/** Button that shrinks slightly the moment it is touched. */
export default function PressableScale({
  style,
  scale = 0.97,
  onPressIn,
  onPressOut,
  ...props
}: PressableScaleProps) {
  const pressed = useRef(new Animated.Value(0)).current;
  const reduceMotion = useReduceMotion();

  const animateTo = (toValue: number, response: number) =>
    Animated.spring(pressed, { toValue, useNativeDriver: true, ...spring(response) }).start();

  const feedback = reduceMotion
    ? { opacity: pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }) }
    : {
        transform: [
          { scale: pressed.interpolate({ inputRange: [0, 1], outputRange: [1, scale] }) },
        ],
      };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      onPressIn={(e) => {
        animateTo(1, 0.15);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        animateTo(0, 0.3);
        onPressOut?.(e);
      }}
      style={[style, feedback]}
    />
  );
}
