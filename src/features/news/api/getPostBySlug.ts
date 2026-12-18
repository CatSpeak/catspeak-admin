import { axiosClient, getResponseData } from "../../../lib/axios";
import { loadPostContent } from "./loadPostContent";
import type { GetPostResponse } from "../types";

/**
 * Fetch a single post by its slug (response includes topics).
 */
export const getPostBySlug = async (slug: string): Promise<GetPostResponse> => {
  const response = await getResponseData(
    axiosClient.get<GetPostResponse>(`/Post/slug/${slug}`),
  );
  return loadPostContent(response);
};
