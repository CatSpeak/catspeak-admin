import { axiosClient, getResponseData } from "../../../lib/axios";

export interface TrendReviewItem {
  intakeId: string;
  postId: number;
  title: string;
  content: string;
  slug: string;
  languageCommunity: string;
  createdAtUtc: string;
  sourceKey: string;
  sourceTitle: string;
  sourceUrl: string;
  summary: string | null;
  publishedAtUtc: string | null;
  topics: string[];
  mediaUrls: string[];
}

export const getPendingTrendReviews = async (): Promise<TrendReviewItem[]> =>
  getResponseData(
    axiosClient.get<TrendReviewItem[]>("/post/pending-review"),
  );

export const approveTrendReview = async (postId: number): Promise<void> => {
  await axiosClient.post(`/post/${postId}/approve`);
};

export const rejectTrendReview = async (
  postId: number,
  reason?: string,
): Promise<void> => {
  await axiosClient.post(`/post/${postId}/reject`, { reason });
};
