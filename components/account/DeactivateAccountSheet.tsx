import { Box } from "@/components/ui/box";
import { Button, ButtonText } from "@/components/ui/button";
import { Input, InputField } from "@/components/ui/input";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Typography";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  useColorScheme,
} from "react-native";
import axiosInstance from "../../axiosInstance";
import { apiErrorMessage } from "../bookings/bookingUtils";

type Preview = {
  upcoming_bookings: number;
  upcoming_visits: number;
  patients: number;
  refund_amount: string;
};

export type DeactivationResult = {
  cancelled_visits: number;
  patients: number;
  refund_amount: string;
  refund_pending_amount: string;
};

const REASONS = [
  { key: "Taking_Break", label: "Taking a break" },
  { key: "Moved_City", label: "Moved city" },
  { key: "Other", label: "Other" },
] as const;

type ReasonKey = (typeof REASONS)[number]["key"];

type Props = {
  visible: boolean;
  onClose: () => void;
  onDeactivated: (result: DeactivationResult) => void;
};

export const formatRupees = (value: string | number) =>
  `₹${Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/**
 * Confirms deactivation. The preview comes from the same server-side plan the
 * deactivation runs, so the visits and refund shown here are exactly what
 * happens: every upcoming visit is cancelled and refunded in full.
 */
export function DeactivateAccountSheet({
  visible,
  onClose,
  onDeactivated,
}: Props) {
  const colorScheme = useColorScheme() ?? "light";
  const colors = Colors[colorScheme];

  const [preview, setPreview] = useState<Preview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [reason, setReason] = useState<ReasonKey | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setPreview(null);
    setReason(null);
    setNote("");
    setError("");
    setLoadingPreview(true);
    axiosInstance
      .get("nurses/me/deactivation")
      .then((res) => setPreview(res.data))
      .catch((e) =>
        setError(apiErrorMessage(e, "Couldn't check your upcoming visits.")),
      )
      .finally(() => setLoadingPreview(false));
  }, [visible]);

  const handleDeactivate = async () => {
    if (submitting || !preview) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await axiosInstance.post("nurses/me/deactivate", {
        reason,
        note: note.trim() || null,
      });
      onDeactivated(res.data);
    } catch (e: any) {
      setError(apiErrorMessage(e, "Couldn't deactivate your account."));
    } finally {
      setSubmitting(false);
    }
  };

  const impact = () => {
    if (!preview) return null;
    if (preview.upcoming_visits === 0) {
      return "You have no upcoming visits, so nothing will be cancelled.";
    }
    const visits = `${preview.upcoming_visits} upcoming visit${
      preview.upcoming_visits === 1 ? "" : "s"
    }`;
    const patients = `${preview.patients} patient${
      preview.patients === 1 ? "" : "s"
    }`;
    return `This will cancel ${visits} for ${patients}. They'll get a full refund of ${formatRupees(
      preview.refund_amount,
    )}.`;
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        className="flex-1 justify-end"
        style={{ backgroundColor: "rgba(15,23,42,0.45)" }}
        onPress={onClose}
      >
        <Pressable
          className="rounded-t-3xl px-5 pt-5 pb-8"
          style={{ backgroundColor: colors.surface }}
          onPress={(event) => event.stopPropagation()}
        >
          <Text
            style={{ fontFamily: Fonts.semibold, color: colors.text }}
            className="text-[18px] mb-1"
          >
            Deactivate account?
          </Text>
          <Text
            style={{ fontFamily: Fonts.regular, color: colors.textSecondary }}
            className="text-[14px] mb-4 leading-5"
          >
            Patients won&apos;t be able to find or book you. You can still sign
            in, finish a visit that&apos;s under way, and reactivate anytime.
          </Text>

          <Box
            className="rounded-xl px-4 py-3 mb-5 border"
            style={{
              backgroundColor: colors.warningSoft,
              borderColor: colors.warning,
            }}
          >
            {loadingPreview ? (
              <ActivityIndicator color={colors.warning} />
            ) : (
              <Text
                style={{ fontFamily: Fonts.medium, color: colors.text }}
                className="text-[14px] leading-5"
              >
                {impact() ?? "—"}
              </Text>
            )}
          </Box>

          <Text
            style={{ fontFamily: Fonts.medium, color: colors.textSecondary }}
            className="text-[12px] uppercase tracking-wide mb-2"
          >
            Reason (optional)
          </Text>
          <Box className="flex-row flex-wrap gap-2 mb-3">
            {REASONS.map((r) => {
              const selected = reason === r.key;
              return (
                <Pressable
                  key={r.key}
                  onPress={() => setReason(selected ? null : r.key)}
                  className="px-4 py-2 rounded-full border active:opacity-70"
                  style={{
                    backgroundColor: selected
                      ? colors.primaryTint
                      : colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                    borderWidth: selected ? 2 : 1,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: selected ? Fonts.semibold : Fonts.regular,
                      color: selected ? colors.primaryDark : colors.text,
                    }}
                    className="text-[14px]"
                  >
                    {r.label}
                  </Text>
                </Pressable>
              );
            })}
          </Box>

          <Input
            className="rounded-xl h-14 pl-3 border"
            size="md"
            style={{
              backgroundColor: colors.inputBackground,
              borderColor: colors.border,
            }}
          >
            <InputField
              style={{ fontFamily: Fonts.regular, color: colors.text }}
              placeholder="Anything you'd like to tell us"
              placeholderTextColor={colors.textMuted}
              cursorColor={colors.cursorColor}
              maxLength={500}
              value={note}
              onChangeText={setNote}
            />
          </Input>

          {!!error && (
            <Box
              className="rounded-xl px-3 py-2 mt-3 border"
              style={{
                backgroundColor: colors.errorSoft,
                borderColor: colors.error,
              }}
            >
              <Text
                style={{ fontFamily: Fonts.regular, color: colors.error }}
                className="text-[13px] leading-5"
              >
                {error}
              </Text>
            </Box>
          )}

          <Button
            onPress={handleDeactivate}
            isDisabled={submitting || loadingPreview || !preview}
            style={{ backgroundColor: colors.error }}
            className="h-14 rounded-xl items-center mt-4 active:opacity-90"
          >
            <ButtonText
              style={{
                fontFamily: Fonts.semibold,
                color: colors.textInverted,
                fontSize: 17,
                lineHeight: 22,
              }}
            >
              {submitting ? "Deactivating…" : "Deactivate"}
            </ButtonText>
          </Button>
          <Button
            onPress={onClose}
            variant="outline"
            className="h-12 rounded-xl items-center mt-2 border-0"
          >
            <ButtonText
              style={{
                fontFamily: Fonts.medium,
                color: colors.textSecondary,
                fontSize: 15,
                lineHeight: 20,
              }}
            >
              Keep my account active
            </ButtonText>
          </Button>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
