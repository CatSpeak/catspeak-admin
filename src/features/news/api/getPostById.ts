import { axiosClient, getResponseData } from "../../../lib/axios";
import { loadPostContent } from "./loadPostContent";
import type { GetPostResponse } from "../types";

/**
 * Fetch a single post by its ID.
 */
export const getPostById = async (postId: number): Promise<GetPostResponse> => {
  const response = await getResponseData(
    axiosClient.get<GetPostResponse>(`/post/${postId}`),
  );
  return loadPostContent(response);
};
