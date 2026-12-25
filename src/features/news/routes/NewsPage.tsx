import { useState, useEffect } from "react"
import {
  Plus,
  Newspaper,
  ClipboardCheck,
  ImageIcon,
  Eye,
  Heart,
  MessageSquare,
  Share2,
} from "lucide-react"
import { useNavigate } from "react-router-dom"
import Button from "../../../components/ui/Button"
import { PostAnalyticsCards } from "../components"
import type { Post } from "../types"
import { getPost } from "../../analytics/api/getAnalytics"
import type { AnalyticsPeriod, PostResponse } from "../../analytics/types"
import { getApiErrorMessage } from "../../../lib/axios"
import { PageHeader } from "../../../components/ui/PageHeader"
import Table from "../../../components/ui/table/Table"
import { getPosts, type PostSortBy, type GetPostsParams } from "../api/getPosts"
import { getTopics } from "../api/getTopics"
import { getPendingTrendReviewCount } from "../api/trendReview"
import { COMMUNITIES } from "../constants"
import Badge from "../../../components/ui/Badge"
import { useLanguage } from "../../../stores/languageStore"
import Avatar from "../../../components/ui/Avatar"
import FlagBadge, {
  type FlagBadgeLanguage,
} from "../../../components/ui/FlagBadge"
import {
  formatDateTime,
  formatDateToUtcStartOfDay,
  formatDateToUtcEndOfDay,
} from "../../../lib/utils"

export default function NewsPage() {
  const navigate = useNavigate()
  const { t } = useLanguage()

  // Post Analytics States
  const [selectedPeriod, setSelectedPeriod] =
    useState<AnalyticsPeriod>("last7days")
  const [fromDate, setFromDate] = useState<string>("")
  const [toDate, setToDate] = useState<string>("")
  const [analyticsData, setAnalyticsData] = useState<PostResponse | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(false)
  const [analyticsError, setAnalyticsError] = useState<string | null>(null)
  const [pendingReviewCount, setPendingReviewCount] = useState<number>(0)

  useEffect(() => {
    let active = true
    getPendingTrendReviewCount()
      .then((count) => {
        if (active) setPendingReviewCount(count)
      })
      .catch(() => {
        // Keep silent if queue count fails to load
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (selectedPeriod === "custom" && (!fromDate || !toDate)) {
      return
    }

    let active = true
    const fetchAnalytics = async () => {
      setAnalyticsLoading(true)
      setAnalyticsError(null)
      try {
        const res = await getPost({
          period: selectedPeriod,
          ...(selectedPeriod === "custom"
            ? {
                fromDate: formatDateToUtcStartOfDay(fromDate),
                toDate: formatDateToUtcEndOfDay(toDate),
              }
            : {}),
        })
        if (active) {
          setAnalyticsData(res)
        }
      } catch (err: unknown) {
        if (active) {
          setAnalyticsError(
            getApiErrorMessage(err, "Failed to fetch post analytics."),
          )
        }
      } finally {
        if (active) {
          setAnalyticsLoading(false)
        }
      }
    }

    fetchAnalytics()

    return () => {
      active = false
    }
  }, [selectedPeriod, fromDate, toDate])

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        icon={<Newspaper />}
        title={t.news.title}
        desc={t.news.desc}
        rightButtons={[
          <Button
            key="trend-review"
            variant="outline"
            size="sm"
            onClick={() => navigate("/news/pending-review")}
            className="whitespace-nowrap shrink-0 min-h-[44px]"
            title={t.news.pendingCountLabel.replace(
              "{count}",
              String(pendingReviewCount),
            )}
          >
            <ClipboardCheck className="w-4 h-4 mr-1 shrink-0" />
            <span>{t.news.reviewPending}</span>
            {pendingReviewCount > 0 && (
              <span className="ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">
                {pendingReviewCount}
              </span>
            )}
          </Button>,
          <Button
            key="create-post"
            variant="primary"
            size="sm"
            onClick={() => navigate("/news/create")}
            className="whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <Plus className="w-4 h-4 mr-1 shrink-0" />
            {t.news.createPost}
          </Button>,
        ]}
      />

      <PostAnalyticsCards
        analytics={analyticsData}
        loading={analyticsLoading}
        error={analyticsError}
        selectedPeriod={selectedPeriod}
        fromDate={fromDate}
        toDate={toDate}
        onPeriodChange={setSelectedPeriod}
        onDateRangeChange={(from, to) => {
          setFromDate(from)
          setToDate(to)
        }}
      />

      <Table<Post>
        fetcher={async (page, pageSize) => {
          const data = await getPosts(page, pageSize)
          return {
            data: data.data,
            total: data.total_records,
          }
        }}
        sorter={async (attribute, sortOrder) => {
          let sortBy: PostSortBy | undefined = undefined
          if (attribute === "createDate") {
            sortBy = "CreateDate"
          } else {
            sortBy = "Title"
          }
          const order =
            sortOrder === "asc"
              ? "Asc"
              : sortOrder === "desc"
                ? "Desc"
                : undefined
          const res = await getPosts({ SortBy: sortBy, SortOrder: order })
          return {
            data: res.data,
            total: res.total_records,
          }
        }}
        filter={async (attribute, value, toDate) => {
          const params: GetPostsParams = {}
          if (attribute === "global") {
            params.SearchKeyword = value ? String(value) : undefined
          } else if (attribute === "createDate" || attribute === "fromDate") {
            const from =
              typeof value === "string"
                ? value
                : Array.isArray(value)
                  ? value[0]
                  : undefined
            const to = toDate || (Array.isArray(value) ? value[1] : undefined)
            params.FromDate = formatDateToUtcStartOfDay(from)
            params.ToDate = formatDateToUtcEndOfDay(to)
          } else if (attribute === "languageCommunity") {
            if (Array.isArray(value)) {
              const filtered = value.filter((c) => c && c !== "All")
              params.LanguageCommunities =
                filtered.length > 0 ? (filtered as string[]) : undefined
            } else if (typeof value === "string") {
              params.LanguageCommunities =
                value && value !== "All" ? [value] : undefined
            }
          } else if (attribute === "topics") {
            if (value && typeof value === "string" && value.trim()) {
              const keyword = value.trim()
              try {
                const topicRes = await getTopics({ keyword })
                if (topicRes && topicRes.data && topicRes.data.length > 0) {
                  params.TopicIds = topicRes.data.map((tp) => tp.topicId)
                } else {
                  return {
                    data: [],
                    total: 0,
                  }
                }
              } catch {
                return {
                  data: [],
                  total: 0,
                }
              }
            }
          }
          const res = await getPosts(params)
          return {
            data: res.data,
            total: res.total_records,
          }
        }}
        onClickRow={(p) => navigate(`/news/${p.slug}`)}
        headers={[
          {
            name: t.users.id,
            accessorKey: "postId",
          },
          {
            name: t.news.author,
            accessorKey: "authorName",
            allowSort: true,
            render: (p) => (
              <div className="flex items-center gap-2">
                <Avatar name={p.authorName} url={p.avatarUrl} size="xs" />
                <span className="text-gray-700 whitespace-nowrap font-bold">
                  {p.authorName}
                </span>
              </div>
            ),
          },
          {
            name: t.news.postTitle,
            accessorKey: "title",
            allowSort: true,
            render: (p) => (
              <span
                className="text-gray-900 font-semibold max-w-xs truncate block"
                title={p.Title || p.title || ""}
              >
                {p.Title || p.title || "—"}
              </span>
            ),
          },
          {
            name: t.news.topics,
            accessorKey: "topics",
            showFilter: true,
            width: 210,
            headerClassName: "w-[210px] min-w-[210px] max-w-[210px]",
            cellClassName: "w-[210px] min-w-[210px] max-w-[210px]",
            render: (p) => {
              if (!p.topics || p.topics.length === 0) {
                return <span className="text-gray-400">—</span>
              }
              return (
                <div
                  className="flex items-center gap-1.5 overflow-x-auto w-[200px] max-w-[200px] py-1 [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-gray-400"
                  onClick={(e) => e.stopPropagation()}
                >
                  {p.topics.map((tp) => (
                    <Badge
                      key={tp.topicId}
                      type="Red"
                      title={`#${tp.title}`}
                      className="shrink-0"
                    />
                  ))}
                </div>
              )
            },
          },
          {
            name: t.news.preview,
            accessorKey: "content",
            render: (p) => {
              return (
                <span
                  className="text-gray-600 max-w-xs truncate block"
                  title={p.content ?? ""}
                >
                  {p.content ?? ""}
                </span>
              )
            },
          },
          {
            name: t.news.media,
            accessorKey: "media",
            render: (p) =>
              p.media?.length ? (
                <div className="flex items-center gap-1 text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded w-max">
                  <ImageIcon size={14} /> {p.media.length}
                </div>
              ) : (
                <span className="text-gray-400">—</span>
              ),
          },
          {
            name: t.news.privacy,
            accessorKey: "privacy",
            render: (p) => {
              switch (p.privacy) {
                case "Public":
                  return <Badge title={t.news.publicLabel} type="Green" />
                case "Private":
                  return <Badge title={t.news.privateLabel} type="Blue" />
                default:
                  return <Badge title={p.privacy || "?"} type="Gray" />
              }
            },
          },
          {
            name: t.news.community,
            accessorKey: "languageCommunity",
            values: [...COMMUNITIES],
            valueLabels: COMMUNITIES.map((c) =>
              c === "All" ? t.common.all : (t.room?.languages?.[c] || c),
            ),
            choiceMode: "multi",
            showFilter: true,
            render: (p) => (
              <FlagBadge
                languageType={
                  p.languageCommunity || ("all" as FlagBadgeLanguage)
                }
              />
            ),
          },
          {
            name: t.news.views,
            accessorKey: "viewCount",
            // allowSort: true,
            render: (p) => (
              <div className="flex items-center justify-center gap-1.5 text-gray-700">
                <Eye size={14} className="text-gray-400" />
                <span>{p.viewCount}</span>
              </div>
            ),
          },
          {
            name: t.news.reactions,
            accessorKey: "totalReactions",
            // allowSort: true,
            render: (p) => (
              <div className="flex items-center justify-center gap-1.5 text-gray-700">
                <Heart size={14} className="text-gray-400" />
                <span>{p.totalReactions}</span>
              </div>
            ),
          },
          {
            name: t.news.comments,
            accessorKey: "totalComments",
            // allowSort: true,
            render: (p) => (
              <div className="flex items-center justify-center gap-1.5 text-gray-700">
                <MessageSquare size={14} className="text-gray-400" />
                <span>{p.totalComments}</span>
              </div>
            ),
          },
          {
            name: t.news.shares,
            accessorKey: "shareCount",
            // allowSort: true,
            render: (p) => (
              <div className="flex items-center justify-center gap-1.5 text-gray-700">
                <Share2 size={14} className="text-gray-400" />
                <span>{p.shareCount}</span>
              </div>
            ),
          },
          {
            name: t.common.createdDate,
            accessorKey: "createDate",
            isDuration: true,
            showFilter: true,
            render: (p) => (
              <span className="whitespace-nowrap">
                {formatDateTime(p.createDate)}
              </span>
            ),
          },
          {
            name: t.plans.lastUpdated,
            accessorKey: "lastEdited",
            render: (p) => (
              <span className="whitespace-nowrap">
                {formatDateTime(p.lastEdited)}
              </span>
            ),
          },
        ]}
      />

      {/* Optional: Filter Section matches UserTable style */}
      {/* <div className="flex gap-3 p-4 rounded-lg bg-orange-50 border border-accent/20">
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search posts..."
          className="px-3 py-2 text-sm rounded border border-gray-200 bg-white focus:outline-none focus:ring-1 focus:ring-primary w-full max-w-sm"
        />
        <select
          value={communityFilter}
          onChange={(e) => setCommunityFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded border border-gray-200 bg-white focus:outline-none focus:ring-1 focus:ring-primary text-gray-600 focus:border-primary"
        >
          <option value="All">All</option>
          <option value="English">English</option>
          <option value="Chinese">Chinese</option>
        </select>
      </div> */}

      {/* <PostTable
        posts={filteredPosts}
        loading={loading}
        error={error}
        currentPage={currentPage}
        hasNextPage={hasNextPage}
        goToPage={goToPage}
        onEdit={handleEditClick}
        onDelete={openDeleteModal}
      />

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
        isDeleting={isDeleting}
      /> */}
    </div>
  )
}
