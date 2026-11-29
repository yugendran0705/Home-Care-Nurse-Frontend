import { Box } from "@/components/ui/box";
import { Button, ButtonText } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Typography";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { CalendarCheck } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  useColorScheme,
} from "react-native";
import axiosInstance from "../../axiosInstance";
import {
  ALL_DAYS,
  daysFor,
  sameChoices,
  setDays,
  Shift,
  ShiftChoice,
  shiftHours,
  toggleDay,
  WEEKDAYS,
} from "./shiftUtils";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const apiErrorMessage = (error: any, fallback: string) => {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  return fallback;
};

export function ShiftsPanel() {
  const colorScheme = useColorScheme() ?? "light";
  const colors = Colors[colorScheme];

  const [shifts, setShifts] = useState<Shift[]>([]);
  const [saved, setSaved] = useState<ShiftChoice[]>([]);
  const [choices, setChoices] = useState<ShiftChoice[]>([]);
  const [liveIn, setLiveIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const [catalogue, mine, profile] = await Promise.all([
        axiosInstance.get("shifts/"),
        axiosInstance.get("shifts/me"),
        axiosInstance.get("nurses/me"),
      ]);
      setShifts(catalogue.data ?? []);
      setSaved(mine.data?.choices ?? []);
      setChoices(mine.data?.choices ?? []);
      setLiveIn(!!profile.data?.nurse?.continuous_care_available);
    } catch (error: any) {
      Alert.alert(
        "Error",
        apiErrorMessage(error, "Could not load your shifts."),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchAll();
    }, [fetchAll]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchAll();
    setRefreshing(false);
  }, [fetchAll]);

  const dirty = !sameChoices(choices, saved);

  const handleSave = async () => {
    if (saving || !dirty) return;
    setSaving(true);
    try {
      const response = await axiosInstance.put("shifts/me", { choices });
      setSaved(response.data?.choices ?? choices);
      setChoices(response.data?.choices ?? choices);
    } catch (error: any) {
      Alert.alert(
        "Error",
        apiErrorMessage(error, "Could not save your shifts."),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLiveIn = async (next: boolean) => {
    setLiveIn(next);
    try {
      const response = await axiosInstance.put("nurses/me", {
        continuous_care_available: next,
      });
      await AsyncStorage.setItem("profile", JSON.stringify(response.data));
    } catch (error: any) {
      setLiveIn(!next);
      Alert.alert(
        "Error",
        apiErrorMessage(error, "Could not update live-in care."),
      );
    }
  };

  if (loading) {
    return (
      <Box
        className="flex-1 justify-center items-center"
        style={{ backgroundColor: colors.background }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </Box>
    );
  }

  const shiftsAWeek = saved.length;

  // Same border width either way, so picking a chip doesn't reflow the row.
  const chip = (
    label: string,
    active: boolean,
    onPress: () => void,
    fill = false,
  ) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={`py-2 rounded-full items-center active:opacity-70 ${
        fill ? "flex-1" : "px-3"
      }`}
      style={{
        backgroundColor: active ? colors.primaryTint : colors.surface,
        borderColor: active ? colors.primary : colors.border,
        borderWidth: 1.5,
      }}
    >
      <Text
        style={{
          fontFamily: active ? Fonts.semibold : Fonts.regular,
          color: active ? colors.primaryDark : colors.text,
        }}
        className={fill ? "text-[13px]" : "text-[14px]"}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingBottom: 8 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        <Box
          className="rounded-xl px-4 py-3 mb-4 border flex-row items-center gap-3"
          style={{
            backgroundColor: colors.primaryTint,
            borderColor: colors.primarySoft,
          }}
        >
          <Icon as={CalendarCheck} color={colors.primary} />
          <Text
            style={{ fontFamily: Fonts.regular, color: colors.primaryDark }}
            className="text-[13px] flex-1 leading-5"
          >
            {shiftsAWeek === 0
              ? "Tap the days you can work each shift. Patients book you in the shifts you pick."
              : `Patients can book you in ${shiftsAWeek} ${
                  shiftsAWeek === 1 ? "shift" : "shifts"
                } a week.`}
          </Text>
        </Box>

        <Box
          className="rounded-2xl p-4 mb-3 border flex-row items-center gap-3"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
          }}
        >
          <Box className="flex-1">
            <Text
              style={{ fontFamily: Fonts.semibold, color: colors.text }}
              className="text-[16px]"
            >
              Live-in / 24×7 care
            </Text>
            <Text
              style={{
                fontFamily: Fonts.regular,
                color: colors.textSecondary,
              }}
              className="text-[13px] mt-1 leading-5"
            >
              Stay with one patient for days at a time, like post-operative or
              palliative care.
            </Text>
          </Box>
          <Switch
            accessibilityLabel="Live-in care"
            value={liveIn}
            onValueChange={handleLiveIn}
            trackColor={{ false: colors.border, true: colors.primarySoft }}
            thumbColor={liveIn ? colors.primary : colors.textMuted}
          />
        </Box>

        {shifts.map((shift) => {
          const days = daysFor(choices, shift.code);
          const isDays = (set: number[]) =>
            days.length === set.length && set.every((d, i) => d === days[i]);
          return (
            <Box
              key={shift.code}
              testID={`shift-${shift.code}`}
              className="rounded-2xl p-4 mb-3 border"
              style={{
                backgroundColor: colors.surface,
                borderColor: days.length ? colors.primary : colors.border,
              }}
            >
              <Text
                style={{ fontFamily: Fonts.semibold, color: colors.text }}
                className="text-[16px]"
              >
                {shift.label}
              </Text>
              <Text
                style={{ fontFamily: Fonts.medium, color: colors.primary }}
                className="text-[14px] mt-0.5"
              >
                {shiftHours(shift)}
              </Text>
              <Text
                style={{
                  fontFamily: Fonts.regular,
                  color: colors.textSecondary,
                }}
                className="text-[13px] mt-1"
              >
                {shift.description}
              </Text>

              <Box className="flex-row gap-1.5 mt-3">
                {DAY_LABELS.map((label, day) =>
                  chip(
                    label,
                    days.includes(day),
                    () =>
                      setChoices((prev) => toggleDay(prev, shift.code, day)),
                    true,
                  ),
                )}
              </Box>
              <Box className="flex-row gap-2 mt-2">
                {chip("Weekdays", isDays(WEEKDAYS), () =>
                  setChoices((prev) => setDays(prev, shift.code, WEEKDAYS)),
                )}
                {chip("Every day", isDays(ALL_DAYS), () =>
                  setChoices((prev) => setDays(prev, shift.code, ALL_DAYS)),
                )}
              </Box>
            </Box>
          );
        })}

        <Text
          style={{ fontFamily: Fonts.regular, color: colors.textMuted }}
          className="text-[12px] mt-1 mb-2 leading-5"
        >
          A night shift belongs to the day it starts. Need other hours? Add them
          under Custom hours. Bookings you already have aren&apos;t affected.
        </Text>
      </ScrollView>

      <Box
        className="px-5 pt-3 pb-5 border-t"
        style={{
          borderTopColor: colors.border,
          backgroundColor: colors.background,
        }}
      >
        <Button
          onPress={handleSave}
          isDisabled={saving || !dirty}
          style={{
            backgroundColor: colors.secondaryBackgroundGradient,
            opacity: saving || !dirty ? 0.5 : 1,
          }}
          className="h-14 rounded-xl items-center active:opacity-90"
        >
          <ButtonText
            style={{
              fontFamily: Fonts.semibold,
              color: colors.textInverted,
              fontSize: 17,
              lineHeight: 22,
            }}
          >
            {saving ? "Saving…" : dirty ? "Save shifts" : "Shifts saved"}
          </ButtonText>
        </Button>
      </Box>
    </>
  );
}
