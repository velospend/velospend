import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { toStartDay } from "../utils/period";

const SETTINGS_KEY = "velospend_settings";

interface MonthStartStore {
  /** Day of the month, 1 to 28, on which the user's month begins. */
  startDay: number;
  loadStartDay: () => Promise<void>;
  setStartDay: (day: number) => Promise<void>;
}

export const useMonthStartStore = create<MonthStartStore>((set) => ({
  startDay: 1,

  loadStartDay: async () => {
    try {
      const stored = await AsyncStorage.getItem(SETTINGS_KEY);
      set({ startDay: toStartDay(stored ? JSON.parse(stored).monthStartDay : undefined) });
    } catch (error) {
      console.error("Failed to load month start:", error);
    }
  },

  setStartDay: async (day: number) => {
    try {
      const stored = await AsyncStorage.getItem(SETTINGS_KEY);
      const settings = stored ? JSON.parse(stored) : {};
      await AsyncStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({ ...settings, monthStartDay: day })
      );
      set({ startDay: day });
    } catch (error) {
      console.error("Failed to save month start:", error);
    }
  },
}));
