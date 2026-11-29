import axiosInstance from "@/axiosInstance";
import { act, renderHook } from "@testing-library/react-native";
import { PAGE_SIZE, useMyReviews, type MyReview } from "../useMyReviews";

const api = axiosInstance as jest.Mocked<typeof axiosInstance>;

const review = (i: number): MyReview => ({
  id: `r${i}`,
  rating: 5,
  comment: null,
  review_date: new Date(Date.UTC(2030, 0, 30) - i * 86_400_000).toISOString(),
  reviewer_name: "Yugen S.",
  service_name: "Wound Dressing",
});
const page = (from: number, count: number) =>
  Array.from({ length: count }, (_, k) => review(from + k));

beforeEach(() => jest.clearAllMocks());

it("loads the nurse's own reviews with the summary", async () => {
  api.get.mockResolvedValueOnce({
    data: { average_rating: 4.5, review_count: 2, reviews: page(0, 2) },
  });
  const { result } = renderHook(() => useMyReviews());
  await act(() => result.current.fetchFirstPage());
  expect(api.get).toHaveBeenCalledWith("reviews/nurses/me", {
    params: { limit: PAGE_SIZE },
  });
  expect(result.current.averageRating).toBe(4.5);
  expect(result.current.reviewCount).toBe(2);
  expect(result.current.hasMore).toBe(false);
});

it("pages older reviews with the last review_date as the cursor", async () => {
  api.get.mockResolvedValueOnce({
    data: { average_rating: 5, review_count: 25, reviews: page(0, PAGE_SIZE) },
  });
  const { result } = renderHook(() => useMyReviews());
  await act(() => result.current.fetchFirstPage());
  const cursor = result.current.reviews[PAGE_SIZE - 1].review_date;

  api.get.mockResolvedValueOnce({
    data: { average_rating: 5, review_count: 25, reviews: page(PAGE_SIZE, 5) },
  });
  await act(() => result.current.fetchMore());
  expect(api.get).toHaveBeenLastCalledWith("reviews/nurses/me", {
    params: { limit: PAGE_SIZE, before: cursor },
  });
  expect(result.current.reviews).toHaveLength(PAGE_SIZE + 5);
  expect(result.current.hasMore).toBe(false);
});

it("shows an error when reviews can't load", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  api.get.mockRejectedValueOnce(new Error("Network Error"));
  const { result } = renderHook(() => useMyReviews());
  await act(() => result.current.fetchFirstPage());
  expect(result.current.error).toBe(
    "Couldn't load your reviews. Please try again.",
  );
  expect(result.current.loading).toBe(false);
});
