import { Box } from "@/components/ui/box";
import { Icon } from "@/components/ui/icon";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Typography";
import { useMyReviews, type MyReview } from "@/hooks/useMyReviews";
import { router, useFocusEffect } from "expo-router";
import { ArrowLeft, MessageSquareText, Star } from "lucide-react-native";
import React, { useCallback } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  useColorScheme,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function Stars({
  rating,
  size,
  color,
  empty,
}: {
  rating: number;
  size: number;
  color: string;
  empty: string;
}) {
  return (
    <Box className="flex-row gap-0.5">
      {[1, 2, 3, 4, 5].map((v) => (
        <Star
          key={v}
          size={size}
          color={v <= rating ? color : empty}
          fill={v <= rating ? color : "transparent"}
        />
      ))}
    </Box>
  );
}

/** Reviews patients have left for the signed-in nurse (from the profile's rating row). */
export default function MyReviewsScreen() {
  const colorScheme = useColorScheme() ?? "light";
  const colors = Colors[colorScheme];
  const {
    reviews,
    averageRating,
    reviewCount,
    loading,
    loadingMore,
    error,
    fetchFirstPage,
    fetchMore,
  } = useMyReviews();
  const [refreshing, setRefreshing] = React.useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchFirstPage();
    }, [fetchFirstPage]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchFirstPage();
    setRefreshing(false);
  };

  const centered = (node: React.ReactNode) => (
    <Box className="flex-1 items-center justify-center px-8">{node}</Box>
  );

  const renderItem = ({ item }: { item: MyReview }) => (
    <Box
      className="rounded-2xl p-4 border"
      style={{ backgroundColor: colors.surface, borderColor: colors.border }}
    >
      <Box className="flex-row items-center justify-between mb-2">
        <Stars
          rating={item.rating}
          size={14}
          color={colors.accent}
          empty={colors.borderStrong}
        />
        <Text
          className="text-[12px]"
          style={{ fontFamily: Fonts.regular, color: colors.textSecondary }}
        >
          {formatDate(item.review_date)}
        </Text>
      </Box>
      {item.comment ? (
        <Text
          className="text-[15px] mb-2 leading-5"
          style={{ fontFamily: Fonts.regular, color: colors.text }}
        >
          {item.comment}
        </Text>
      ) : null}
      <Text
        className="text-[13px]"
        style={{ fontFamily: Fonts.medium, color: colors.textSecondary }}
      >
        {item.reviewer_name}
        {item.service_name ? ` · ${item.service_name}` : ""}
      </Text>
    </Box>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView
        className="flex-1"
        style={{ backgroundColor: colors.background }}
        edges={["top", "left", "right"]}
      >
        <Box className="flex-row items-center px-5 pt-4 pb-3">
          <Pressable onPress={() => router.back()} className="mr-3">
            <Icon as={ArrowLeft} size="xl" style={{ color: colors.text }} />
          </Pressable>
          <Text
            className="text-2xl flex-1"
            style={{ fontFamily: Fonts.bold, color: colors.text }}
          >
            My reviews
          </Text>
        </Box>

        {loading ? (
          centered(<ActivityIndicator size="large" color={colors.primary} />)
        ) : error && reviews.length === 0 ? (
          centered(
            <>
              <Text
                className="text-[15px] text-center mb-3"
                style={{ fontFamily: Fonts.regular, color: colors.text }}
              >
                {error}
              </Text>
              <Pressable onPress={() => fetchFirstPage()}>
                <Text
                  className="text-[15px]"
                  style={{ fontFamily: Fonts.semibold, color: colors.primary }}
                >
                  Retry
                </Text>
              </Pressable>
            </>,
          )
        ) : (
          <FlatList
            data={reviews}
            keyExtractor={(r) => r.id}
            renderItem={renderItem}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingBottom: 32,
              gap: 12,
              flexGrow: 1,
            }}
            onEndReached={fetchMore}
            onEndReachedThreshold={0.4}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[colors.primary]}
                tintColor={colors.primary}
              />
            }
            ListHeaderComponent={
              reviewCount > 0 ? (
                <Box className="flex-row items-center gap-3 mb-2">
                  <Text
                    className="text-[36px]"
                    style={{ fontFamily: Fonts.bold, color: colors.text }}
                  >
                    {averageRating.toFixed(1)}
                  </Text>
                  <Box>
                    <Stars
                      rating={Math.round(averageRating)}
                      size={16}
                      color={colors.accent}
                      empty={colors.borderStrong}
                    />
                    <Text
                      className="text-[13px] mt-1"
                      style={{
                        fontFamily: Fonts.regular,
                        color: colors.textSecondary,
                      }}
                    >
                      {reviewCount} review{reviewCount === 1 ? "" : "s"}
                    </Text>
                  </Box>
                </Box>
              ) : null
            }
            ListEmptyComponent={centered(
              <>
                <Icon
                  as={MessageSquareText}
                  size="xl"
                  style={{ color: colors.iconMuted }}
                />
                <Text
                  className="text-[15px] text-center mt-3"
                  style={{
                    fontFamily: Fonts.regular,
                    color: colors.textSecondary,
                  }}
                >
                  No reviews yet. Patients can review a visit once it&apos;s
                  completed.
                </Text>
              </>,
            )}
            ListFooterComponent={
              loadingMore ? (
                <ActivityIndicator
                  color={colors.primary}
                  style={{ marginTop: 8 }}
                />
              ) : null
            }
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
