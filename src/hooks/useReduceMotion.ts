import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

// Shared so the many components that use it don't each query the system.
let current = false;
const listeners = new Set<(value: boolean) => void>();
const update = (value: boolean) => {
  current = value;
  listeners.forEach((listener) => listener(value));
};

AccessibilityInfo.isReduceMotionEnabled().then(update).catch(() => {});
AccessibilityInfo.addEventListener("reduceMotionChanged", update);

export const useReduceMotion = (): boolean => {
  const [value, setValue] = useState(current);
  useEffect(() => {
    setValue(current);
    listeners.add(setValue);
    return () => {
      listeners.delete(setValue);
    };
  }, []);
  return value;
};
