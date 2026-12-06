import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import {
  Building2,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react"
import Badge from "../../../../components/ui/Badge"
import { getApiErrorMessage } from "../../../../lib/axios"
import { useLanguage } from "../../../../stores/languageStore"
import { useToastStore } from "../../../../stores/toastStore"
import { getCourses } from "../../../classes/api/classApi"
import { setVoucherCourseInternal } from "../../api/setVoucherCourseInternal"
import type { AdminCourse } from "../../../classes/types"
import { useDebouncedValue } from "../../hooks/useDebouncedValue"

interface ManageInternalCoursesModalProps {
  isOpen: boolean
  onClose: () => void
  onChanged: (internalCount: number) => void
}

const readTotal = (res: {
  additionalData?: { totalCount?: number }
  total_records?: number
  data?: unknown[]
} | null): number => {
  if (!res) return 0
  if (typeof res.additionalData?.totalCount === "number") {
    return res.additionalData.totalCount
  }
  if (typeof res.total_records === "number") return res.total_records
  return Array.isArray(res.data) ? res.data.length : 0
}

/**
 * Modal cho Admin tìm kiếm toàn bộ khóa học và bật/tắt cờ "Nội bộ CatSpeak"
 * (PUT /vouchers/courses/{id}/internal) với phản hồi tức thì (optimistic update).
 */
export function ManageInternalCoursesModal({
  isOpen,
  onClose,
  onChanged,
}: ManageInternalCoursesModalProps) {
  const { t } = useLanguage()
  const c = t.vouchers.create
  const addToast = useToastStore((s) => s.addToast)

  const [search, setSearch] = useState("")
  const debouncedSearch = useDebouncedValue(search, 300)
  const [courses, setCourses] = useState<AdminCourse[]>([])
  const [loading, setLoading] = useState(false)
  const [togglingId, setTogglingId] = useState<number | null>(null)
  const [internalCount, setInternalCount] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const onChangedRef = useRef(onChanged)

  useEffect(() => {
    onChangedRef.current = onChanged
  }, [onChanged])

  const refreshCount = useCallback(async () => {
    try {
      const res = await getCourses("", 1, 1, { onlyInternal: true })
      const total = readTotal(res)
      setInternalCount(total)
      onChangedRef.current(total)
    } catch {
      // Keep the previous count; the list itself still reflects the toggles.
    }
  }, [])

  const loadCourses = useCallback(async (keyword: string) => {
    setLoading(true)
    try {
      const res = await getCourses(keyword, 1, 50)
      setCourses(Array.isArray(res?.data) ? res.data : [])
    } catch {
      setCourses([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return
    setSearch("")
    setCourses([])
    setTogglingId(null)
    void loadCourses("")
    void refreshCount()
    const focusTimer = setTimeout(() => searchRef.current?.focus(), 60)
    return () => clearTimeout(focusTimer)
  }, [isOpen, loadCourses, refreshCount])

  useEffect(() => {
    if (!isOpen) return
    void loadCourses(debouncedSearch)
  }, [isOpen, debouncedSearch, loadCourses])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleToggle = async (course: AdminCourse) => {
    const wasInternal = Boolean(course.isInternal)
    const next = !wasInternal
    setTogglingId(course.id)
    setCourses((prev) =>
      prev.map((item) =>
        item.id === course.id ? { ...item, isInternal: next } : item,
      ),
    )
    try {
      await setVoucherCourseInternal(course.id, next)
      addToast("success", c.internalToggleSuccess)
      await refreshCount()
    } catch (err) {
      setCourses((prev) =>
        prev.map((item) =>
          item.id === course.id
            ? { ...item, isInternal: wasInternal }
            : item,
        ),
      )
      addToast("error", getApiErrorMessage(err, c.internalToggleError))
    } finally {
      setTogglingId(null)
    }
  }

  const modalContent = (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-internal-courses-title"
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-fadeIn"
        onClick={onClose}
      />

      <div className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-2xl animate-slideUp">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-200 px-5 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <Building2 size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="manage-internal-courses-title"
                className="truncate text-base font-bold text-gray-900"
              >
                {c.manageInternalCoursesTitle}
              </h2>
              <p className="text-xs leading-snug text-gray-500">
                {c.manageInternalCoursesDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="shrink-0 rounded-full bg-gray-100 p-1.5 text-gray-500 transition-colors hover:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex shrink-0 flex-col gap-3 border-b border-gray-100 px-5 py-3 sm:flex-row sm:items-center">
          <div className="relative flex flex-1 items-center">
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 text-gray-400"
            />
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={c.searchAllCourses}
              aria-label={c.searchAllCourses}
              className="w-full rounded-lg border border-gray-200 py-2 pl-8 pr-3 text-sm focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 transition-all"
            />
          </div>
          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <span
              role="status"
              aria-atomic="true"
              className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-[11px] font-bold text-violet-700"
            >
              {internalCount} {c.internalCoursesCountSuffix}
            </span>
            <button
              type="button"
              onClick={() => void loadCourses(debouncedSearch)}
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw
                size={13}
                className={loading ? "animate-spin" : ""}
                aria-hidden="true"
              />
              {t.common.refresh}
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto px-5 py-3">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-gray-500">
              <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
              <span className="text-sm">{c.loadingCourses}</span>
            </div>
          ) : courses.length === 0 ? (
            <p className="py-12 text-center text-sm italic text-gray-400">
              {c.noCoursesFound}
            </p>
          ) : (
            courses.map((course) => {
              const isInternal = Boolean(course.isInternal)
              const busy = togglingId === course.id
              return (
                <div
                  key={course.id}
                  className="flex items-center gap-3 rounded-xl border border-transparent px-2 py-2 transition-colors hover:border-gray-200 hover:bg-gray-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-gray-900">
                        {course.name}
                      </span>
                      {isInternal && (
                        <Badge type="Purple">{c.internalBadge}</Badge>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-gray-400">
                      (ID: {course.id} ·{" "}
                      {course.language || c.languageDefault} ·{" "}
                      {course.classCount || 0} {c.classesCountSuffix}
                      {course.instructorName
                        ? ` · ${course.instructorName}`
                        : ""}
                      )
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={isInternal}
                    aria-label={
                      isInternal ? c.internalToggleOff : c.internalToggleOn
                    }
                    disabled={busy}
                    onClick={() => void handleToggle(course)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-60 cursor-pointer ${
                      isInternal
                        ? "border-violet-600 bg-violet-600"
                        : "border-gray-300 bg-gray-200"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        isInternal ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                    {busy && (
                      <Loader2 className="absolute -right-5 h-3.5 w-3.5 animate-spin text-violet-600" />
                    )}
                  </button>
                </div>
              )
            })
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end border-t border-gray-100 bg-gray-50/60 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-gray-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-black focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-500 cursor-pointer"
          >
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent
}

export default ManageInternalCoursesModal
