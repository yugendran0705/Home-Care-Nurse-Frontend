import axiosInstance from "@/axiosInstance";
import { useCallback, useRef, useState } from "react";

// GET reviews/nurses/me: reviews about the signed-in nurse, reduced to what a
// profile shows (no patient or booking ids).
export interface MyReview {
  id: string;
  rating: number;
  comment: string | null;
  review_date: string;
  reviewer_name: string; // "Yugen S."
  service_name: string | null;
}

interface ReviewsPage {
  average_rating: number;
  review_count: number;
  reviews: MyReview[];
}

export const PAGE_SIZE = 20;

export function useMyReviews() {
  const [reviews, setReviews] = useState<MyReview[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const loadingMoreRef = useRef(false);

  const fetchFirstPage = useCallback(async () => {
    setError("");
    try {
      const { data } = await axiosInstance.get<ReviewsPage>(
        "reviews/nurses/me",
        {
          params: { limit: PAGE_SIZE },
        },
      );
      setReviews(data.reviews);
      setAverageRating(data.average_rating);
      setReviewCount(data.review_count);
      setHasMore(data.reviews.length === PAGE_SIZE);
    } catch (e) {
      console.error(e);
      setError("Couldn't load your reviews. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Cursor pagination: the API returns reviews strictly older than `before`.
  const fetchMore = useCallback(async () => {
    if (loadingMoreRef.current || !hasMore || reviews.length === 0) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const { data } = await axiosInstance.get<ReviewsPage>(
        "reviews/nurses/me",
        {
          params: {
            limit: PAGE_SIZE,
            before: reviews[reviews.length - 1].review_date,
          },
        },
      );
      setReviews((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...data.reviews.filter((r) => !seen.has(r.id))];
      });
      setHasMore(data.reviews.length === PAGE_SIZE);
    } catch (e) {
      console.error(e);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [hasMore, reviews]);

  return {
    reviews,
    averageRating,
    reviewCount,
    loading,
    loadingMore,
    hasMore,
    error,
    fetchFirstPage,
    fetchMore,
  };
}
