import { formatRupees } from "@/components/account/DeactivateAccountSheet";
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
import { apiErrorMessage, formatDay, type Booking } from "./bookingUtils";

type Preview = {
  cancellable: boolean;
  reason: string | null;
  visits_to_cancel: number;
  refund_amount: string;
  short_notice: boolean;
  patient_name: string;
};

const REASONS = [
  { key: "Unwell", label: "I'm unwell" },
  { key: "Emergency", label: "Emergency" },
  { key: "Schedule_Conflict", label: "Schedule conflict" },
  { key: "Other", label: "Other" },
] as const;

type ReasonKey = (typeof REASONS)[number]["key"];

type Props = {
  /** The root booking (a Continuous booking or a Daily_Shift parent). */
  booking: Booking | null;
  /** One shift to cancel; omit to cancel every upcoming visit. */
  shift?: Booking | null;
  onClose: () => void;
  onCancelled: () => void;
};

/**
 * The nurse cancels a booking, or one shift of it. The preview comes from the
 * same server-side plan as the cancel itself: the patient is always refunded
 * in full, and a visit within 24 hours is allowed but flagged to the team.
 */
export function CancelBookingSheet({
  booking,
  shift,
  onClose,
  onCancelled,
}: Props) {
  const colorScheme = useColorScheme() ?? "light";
  const colors = Colors[colorScheme];

  const [preview, setPreview] = useState<Preview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [reason, setReason] = useState<ReasonKey | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const shiftId = shift?.id ?? null;

  useEffect(() => {
    if (!booking) return;
    setPreview(null);
    setReason(null);
    setNote("");
    setError("");
    setLoadingPreview(true);
    axiosInstance
      .get(`bookings/${booking.id}/nurse-cancellation`, {
        params: shiftId ? { shift_id: shiftId } : {},
      })
      .then((res) => setPreview(res.data))
      .catch((e) =>
        setError(apiErrorMessage(e, "Couldn't check this booking.")),
      )
      .finally(() => setLoadingPreview(false));
  }, [booking, shiftId]);

  const handleCancel = async () => {
    if (!booking || !reason || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await axiosInstance.post(`bookings/${booking.id}/nurse-cancel`, {
        reason,
        note: note.trim() || null,
        ...(shiftId ? { shift_id: shiftId } : {}),
      });
      onCancelled();
    } catch (e: any) {
      setError(apiErrorMessage(e, "Couldn't cancel this booking."));
    } finally {
      setSubmitting(false);
    }
  };

  const title = shift
    ? `Cancel visit on ${formatDay(shift.scheduled_start_time)}?`
    : "Cancel booking?";

  const summary = () => {
    if (!preview) return null;
    if (!preview.cancellable)
      return preview.reason ?? "This can't be cancelled.";
    const visits =
      preview.visits_to_cancel === 1
        ? "1 visit"
        : `${preview.visits_to_cancel} upcoming visits`;
    return `This cancels ${visits} with ${preview.patient_name}. They'll get a full refund of ${formatRupees(
      preview.refund_amount,
    )} and be told you can't make it.`;
  };

  const canSubmit = !!preview?.cancellable && !!reason && !submitting;

  return (
    <Modal
      visible={!!booking}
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
            className="text-[18px] mb-3"
          >
            {title}
          </Text>

          <Box
            className="rounded-xl px-4 py-3 mb-3 border"
            style={{
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
            }}
          >
            {loadingPreview ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Text
                style={{ fontFamily: Fonts.regular, color: colors.text }}
                className="text-[14px] leading-5"
              >
                {summary() ?? "—"}
              </Text>
            )}
          </Box>

          {preview?.cancellable && preview.short_notice ? (
            <Box
              className="rounded-xl px-4 py-3 mb-3 border"
              style={{
                backgroundColor: colors.warningSoft,
                borderColor: colors.warning,
              }}
            >
              <Text
                style={{ fontFamily: Fonts.medium, color: colors.text }}
                className="text-[13px] leading-5"
              >
                This starts within 24 hours. Our team will be alerted to help{" "}
                {preview.patient_name} find another nurse in time.
              </Text>
            </Box>
          ) : null}

          <Text
            style={{ fontFamily: Fonts.medium, color: colors.textSecondary }}
            className="text-[12px] uppercase tracking-wide mb-2 mt-1"
          >
            Reason
          </Text>
          <Box className="flex-row flex-wrap gap-2 mb-3">
            {REASONS.map((r) => {
              const selected = reason === r.key;
              return (
                <Pressable
                  key={r.key}
                  onPress={() => setReason(r.key)}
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
              placeholder="Add a note for our team (optional)"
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
            onPress={handleCancel}
            isDisabled={!canSubmit}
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
              {submitting
                ? "Cancelling…"
                : shift
                  ? "Cancel visit"
                  : "Cancel booking"}
            </ButtonText>
          </Button>
          {!reason && preview?.cancellable ? (
            <Text
              style={{ fontFamily: Fonts.regular, color: colors.textSecondary }}
              className="text-[12px] text-center mt-2"
            >
              Choose a reason to continue.
            </Text>
          ) : null}
          <Button
            onPress={onClose}
            variant="outline"
            className="h-12 rounded-xl items-center mt-1 border-0"
          >
            <ButtonText
              style={{
                fontFamily: Fonts.medium,
                color: colors.textSecondary,
                fontSize: 15,
                lineHeight: 20,
              }}
            >
              Keep booking
            </ButtonText>
          </Button>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
