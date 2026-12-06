import React from "react"
import {
  BookOpen,
  Building2,
  Check,
  Globe2,
  GraduationCap,
  ListTodo,
  Loader2,
  Search,
  Settings2,
  Users,
  X,
  type LucideIcon,
} from "lucide-react"
import Badge from "../../../../components/ui/Badge"
import { useLanguage } from "../../../../stores/languageStore"
import type { AdminCourse, AdminClass } from "../../../classes/types"
import type {
  VoucherInstructorOptionDto,
  VoucherScopeType,
} from "../../types"

interface ConditionsSectionProps {
  scopeType: VoucherScopeType
  setScopeType: (scope: VoucherScopeType) => void

  courseIds: number[]
  toggleCourse: (id: number) => void
  clearCourses: () => void
  courses: AdminCourse[]
  courseSearch: string
  setCourseSearch: (search: string) => void
  loadingCourses: boolean
  selectedCourseNames: Record<number, string>

  classIds: number[]
  toggleClass: (id: number) => void
  clearClasses: () => void
  classes: AdminClass[]
  classSearch: string
  setClassSearch: (search: string) => void
  loadingClasses: boolean
  selectedClassNames: Record<number, string>

  instructorIds: number[]
  toggleInstructor: (id: number) => void
  clearInstructors: () => void
  instructors: VoucherInstructorOptionDto[]
  instructorSearch: string
  setInstructorSearch: (search: string) => void
  loadingInstructors: boolean
  selectedInstructorNames: Record<number, string>

  internalCourses: AdminCourse[]
  internalCoursesCount: number
  loadingInternalCourses: boolean
  onManageInternalCourses: () => void

  isOnlyNewUser: boolean
  setIsOnlyNewUser: (val: boolean) => void
  isNotCombineOther: boolean
  setIsNotCombineOther: (val: boolean) => void
  minLearners: number
  setMinLearners: (val: number) => void
}

type ScopeOption = {
  value: VoucherScopeType
  labelKey:
    | "scopeAll"
    | "scopeCourses"
    | "scopeClasses"
    | "scopeInstructors"
    | "scopeInternal"
  descKey:
    | "scopeAllDesc"
    | "scopeCoursesDesc"
    | "scopeClassesDesc"
    | "scopeInstructorsDesc"
    | "scopeInternalDesc"
  icon: LucideIcon
}

const VOUCHER_SCOPE_OPTIONS: ScopeOption[] = [
  { value: "All", labelKey: "scopeAll", descKey: "scopeAllDesc", icon: Globe2 },
  {
    value: "SpecificCourses",
    labelKey: "scopeCourses",
    descKey: "scopeCoursesDesc",
    icon: BookOpen,
  },
  {
    value: "SpecificClasses",
    labelKey: "scopeClasses",
    descKey: "scopeClassesDesc",
    icon: GraduationCap,
  },
  {
    value: "SpecificInstructors",
    labelKey: "scopeInstructors",
    descKey: "scopeInstructorsDesc",
    icon: Users,
  },
  {
    value: "InternalCourses",
    labelKey: "scopeInternal",
    descKey: "scopeInternalDesc",
    icon: Building2,
  },
]

const SelectionChip: React.FC<{
  label: string
  removeLabel: string
  onRemove: () => void
}> = ({ label, removeLabel, onRemove }) => (
  <span
    className="inline-flex max-w-[220px] min-w-0 items-center gap-1 rounded-full border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-medium text-blue-800"
    title={label}
  >
    <span className="truncate">{label}</span>
    <button
      type="button"
      onClick={onRemove}
      aria-label={removeLabel}
      title={removeLabel}
      className="shrink-0 rounded-full p-0.5 text-blue-500 hover:bg-blue-100 hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
    >
      <X size={11} />
    </button>
  </span>
)

const SearchInput: React.FC<{
  id: string
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}> = ({ id, label, placeholder, value, onChange }) => (
  <div className="flex flex-1 flex-col gap-1">
    <label htmlFor={id} className="sr-only">
      {label}
    </label>
    <div className="relative flex items-center">
      <Search
        size={14}
        aria-hidden="true"
        className="pointer-events-none absolute left-3 text-gray-400"
      />
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-gray-200 bg-white py-1.5 pl-8 pr-3 text-xs text-gray-800 placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
      />
    </div>
  </div>
)

const LoadingState: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex items-center justify-center gap-2 py-6 text-gray-500">
    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
    <span className="text-xs">{label}</span>
  </div>
)

const EmptyState: React.FC<{ label: string }> = ({ label }) => (
  <div className="py-6 text-center text-xs italic text-gray-400">{label}</div>
)

export const ConditionsSection: React.FC<ConditionsSectionProps> = ({
  scopeType,
  setScopeType,
  courseIds,
  toggleCourse,
  clearCourses,
  courses,
  courseSearch,
  setCourseSearch,
  loadingCourses,
  selectedCourseNames,
  classIds,
  toggleClass,
  clearClasses,
  classes,
  classSearch,
  setClassSearch,
  loadingClasses,
  selectedClassNames,
  instructorIds,
  toggleInstructor,
  clearInstructors,
  instructors,
  instructorSearch,
  setInstructorSearch,
  loadingInstructors,
  selectedInstructorNames,
  internalCourses,
  internalCoursesCount,
  loadingInternalCourses,
  onManageInternalCourses,
  isOnlyNewUser,
  setIsOnlyNewUser,
  isNotCombineOther,
  setIsNotCombineOther,
  minLearners,
  setMinLearners,
}) => {
  const { t } = useLanguage()
  const c = t.vouchers.create

  return (
    <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
        <div className="rounded-xl bg-violet-50 p-2 text-violet-600">
          <ListTodo size={18} />
        </div>
        <div>
          <h2 className="text-base font-bold text-gray-900">{c.conditions}</h2>
          <p className="text-xs text-gray-500">{c.conditionsDesc}</p>
        </div>
      </div>

      <div className="space-y-4 text-xs">
        {/* ── 5 responsive scope cards ── */}
        <div className="space-y-2">
          <span
            id="voucher-scope-label"
            className="block font-semibold text-gray-700"
          >
            {c.scopeType} <span className="text-red-500">*</span>
          </span>
          <div
            role="radiogroup"
            aria-labelledby="voucher-scope-label"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
          >
            {VOUCHER_SCOPE_OPTIONS.map((option) => {
              const Icon = option.icon
              const checked = scopeType === option.value
              return (
                <label
                  key={option.value}
                  className={`peer flex cursor-pointer select-none items-start gap-3 rounded-xl border p-3 transition-all focus-within:ring-2 focus-within:ring-blue-500/40 ${
                    checked
                      ? "border-blue-500 bg-blue-50/60 text-blue-900 shadow-xs"
                      : "border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="scopeType"
                    value={option.value}
                    checked={checked}
                    onChange={() => setScopeType(option.value)}
                    className="sr-only"
                  />
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      checked
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold leading-snug">
                      {c[option.labelKey]}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-gray-500">
                      {c[option.descKey]}
                    </span>
                  </span>
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      checked
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-gray-300 bg-white"
                    }`}
                    aria-hidden="true"
                  >
                    {checked && <Check size={11} strokeWidth={3} />}
                  </span>
                </label>
              )
            })}
          </div>
        </div>

        {/* ── Specific Courses ── */}
        {scopeType === "SpecificCourses" && (
          <div className="animate-fade-in space-y-3 rounded-2xl border border-gray-200 bg-gray-50/80 p-4">
            <div className="flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center">
              <SearchInput
                id="voucher-course-search"
                label={c.searchCourses}
                placeholder={c.searchCourses}
                value={courseSearch}
                onChange={setCourseSearch}
              />
              <div className="flex items-center justify-between gap-2 text-xs sm:justify-end">
                <span className="font-semibold text-blue-700">
                  {c.selectedCount}: {courseIds.length}
                </span>
                {courseIds.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCourses}
                    className="flex cursor-pointer items-center gap-0.5 text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    <X size={12} /> {c.clearAll}
                  </button>
                )}
              </div>
            </div>

            {courseIds.length > 0 && (
              <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-blue-100 bg-blue-50/40 p-2">
                {courseIds.map((id) => (
                  <SelectionChip
                    key={id}
                    label={selectedCourseNames[id] ?? `#${id}`}
                    removeLabel={`${c.clearAll}: ${selectedCourseNames[id] ?? `#${id}`}`}
                    onRemove={() => toggleCourse(id)}
                  />
                ))}
              </div>
            )}

            <div className="max-h-56 space-y-1 divide-y divide-gray-100 overflow-y-auto pr-1">
              {loadingCourses ? (
                <LoadingState label={c.loadingCourses} />
              ) : courses.length === 0 ? (
                <EmptyState label={c.noCoursesFound} />
              ) : (
                courses.map((course) => {
                  const checked = courseIds.includes(course.id)
                  return (
                    <label
                      key={course.id}
                      className={`flex cursor-pointer select-none items-center gap-3 rounded-lg p-2 transition-colors ${
                        checked
                          ? "bg-blue-50 text-blue-950"
                          : "text-gray-800 hover:bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCourse(course.id)}
                        className="h-4 w-4 shrink-0 cursor-pointer rounded text-blue-600 focus:ring-blue-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-xs font-bold">
                            {course.name}
                          </span>
                          {course.isInternal && (
                            <Badge type="Purple" className="shrink-0">
                              {c.internalBadge}
                            </Badge>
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
                    </label>
                  )
                })
              )}
            </div>
          </div>
        )}

        {/* ── Specific Classes ── */}
        {scopeType === "SpecificClasses" && (
          <div className="animate-fade-in space-y-3 rounded-2xl border border-gray-200 bg-gray-50/80 p-4">
            <div className="flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center">
              <SearchInput
                id="voucher-class-search"
                label={c.searchClasses}
                placeholder={c.searchClasses}
                value={classSearch}
                onChange={setClassSearch}
              />
              <div className="flex items-center justify-between gap-2 text-xs sm:justify-end">
                <span className="font-semibold text-blue-700">
                  {c.selectedCount}: {classIds.length}
                </span>
                {classIds.length > 0 && (
                  <button
                    type="button"
                    onClick={clearClasses}
                    className="flex cursor-pointer items-center gap-0.5 text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    <X size={12} /> {c.clearAll}
                  </button>
                )}
              </div>
            </div>

            {classIds.length > 0 && (
              <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-blue-100 bg-blue-50/40 p-2">
                {classIds.map((id) => (
                  <SelectionChip
                    key={id}
                    label={selectedClassNames[id] ?? `#${id}`}
                    removeLabel={`${c.clearAll}: ${selectedClassNames[id] ?? `#${id}`}`}
                    onRemove={() => toggleClass(id)}
                  />
                ))}
              </div>
            )}

            <div className="max-h-56 space-y-1 divide-y divide-gray-100 overflow-y-auto pr-1">
              {loadingClasses ? (
                <LoadingState label={c.loadingClasses} />
              ) : classes.length === 0 ? (
                <EmptyState label={c.noClassesFound} />
              ) : (
                classes.map((cl) => {
                  const checked = classIds.includes(cl.id)
                  return (
                    <label
                      key={cl.id}
                      className={`flex cursor-pointer select-none items-center gap-3 rounded-lg p-2 transition-colors ${
                        checked
                          ? "bg-blue-50 text-blue-950"
                          : "text-gray-800 hover:bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleClass(cl.id)}
                        className="h-4 w-4 shrink-0 cursor-pointer rounded text-blue-600 focus:ring-blue-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-xs font-bold">
                            {cl.name}
                          </span>
                          {cl.isInternal && (
                            <Badge type="Purple" className="shrink-0">
                              {c.internalBadge}
                            </Badge>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-gray-400">
                          ({c.codePrefix}: #{cl.id} ·{" "}
                          {cl.instructorName ||
                            cl.teacherName ||
                            c.teacherDefault}{" "}
                          ·{" "}
                          {cl.price
                            ? `${cl.price.toLocaleString("vi-VN")} đ`
                            : c.freePrice}
                          )
                        </p>
                      </div>
                    </label>
                  )
                })
              )}
            </div>
          </div>
        )}

        {/* ── Specific Instructors ── */}
        {scopeType === "SpecificInstructors" && (
          <div className="animate-fade-in space-y-3 rounded-2xl border border-gray-200 bg-gray-50/80 p-4">
            <div className="flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center">
              <SearchInput
                id="voucher-instructor-search"
                label={c.searchInstructors}
                placeholder={c.searchInstructors}
                value={instructorSearch}
                onChange={setInstructorSearch}
              />
              <div className="flex items-center justify-between gap-2 text-xs sm:justify-end">
                <span className="font-semibold text-blue-700">
                  {c.selectedCount}: {instructorIds.length}
                </span>
                {instructorIds.length > 0 && (
                  <button
                    type="button"
                    onClick={clearInstructors}
                    className="flex cursor-pointer items-center gap-0.5 text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    <X size={12} /> {c.clearAll}
                  </button>
                )}
              </div>
            </div>

            {instructorIds.length > 0 && (
              <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-blue-100 bg-blue-50/40 p-2">
                {instructorIds.map((id) => (
                  <SelectionChip
                    key={id}
                    label={selectedInstructorNames[id] ?? `#${id}`}
                    removeLabel={`${c.clearAll}: ${selectedInstructorNames[id] ?? `#${id}`}`}
                    onRemove={() => toggleInstructor(id)}
                  />
                ))}
              </div>
            )}

            <div className="max-h-56 space-y-1 divide-y divide-gray-100 overflow-y-auto pr-1">
              {loadingInstructors ? (
                <LoadingState label={c.loadingInstructors} />
              ) : instructors.length === 0 ? (
                <EmptyState label={c.noInstructorsFound} />
              ) : (
                instructors.map((instructor) => {
                  const checked = instructorIds.includes(instructor.id)
                  return (
                    <label
                      key={instructor.id}
                      className={`flex cursor-pointer select-none items-center gap-3 rounded-lg p-2 transition-colors ${
                        checked
                          ? "bg-blue-50 text-blue-950"
                          : "text-gray-800 hover:bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleInstructor(instructor.id)}
                        className="h-4 w-4 shrink-0 cursor-pointer rounded text-blue-600 focus:ring-blue-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="truncate text-xs font-bold">
                            {instructor.fullName}
                          </span>
                          {instructor.username && (
                            <span className="truncate text-[11px] font-medium text-blue-600">
                              @{instructor.username}
                            </span>
                          )}
                          {typeof instructor.courseCount === "number" && (
                            <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                              {instructor.courseCount}{" "}
                              {c.instructorCoursesSuffix}
                            </span>
                          )}
                        </div>
                        {instructor.email && (
                          <p className="truncate text-[11px] text-gray-400">
                            {instructor.email}
                          </p>
                        )}
                      </div>
                    </label>
                  )
                })
              )}
            </div>
          </div>
        )}

        {/* ── Internal Courses ── */}
        {scopeType === "InternalCourses" && (
          <div className="animate-fade-in space-y-3 rounded-2xl border border-violet-200 bg-violet-50/40 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                  <Building2 size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-violet-900">
                    {c.internalCoursesTitle}
                  </p>
                  <p className="text-[11px] leading-snug text-violet-700">
                    {c.internalCoursesDesc}
                  </p>
                </div>
              </div>
              <span
                role="status"
                aria-atomic="true"
                className="shrink-0 rounded-full border border-violet-200 bg-white px-3 py-1 text-[11px] font-bold text-violet-700"
              >
                {internalCoursesCount} {c.internalCoursesCountSuffix}
              </span>
            </div>

            {loadingInternalCourses ? (
              <LoadingState label={c.loadingInternalCourses} />
            ) : internalCourses.length === 0 ? (
              <EmptyState label={c.noInternalCoursesFound} />
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {internalCourses.slice(0, 8).map((course) => (
                  <li
                    key={course.id}
                    title={course.name}
                    className="inline-flex max-w-[240px] min-w-0 items-center gap-1 rounded-full border border-violet-200 bg-white px-2.5 py-1 text-[11px] font-medium text-violet-800"
                  >
                    <span className="truncate">{course.name}</span>
                  </li>
                ))}
                {internalCoursesCount > 8 && (
                  <li className="inline-flex items-center rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-semibold text-violet-700">
                    +{internalCoursesCount - 8}
                  </li>
                )}
              </ul>
            )}

            <button
              type="button"
              onClick={onManageInternalCourses}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-800 shadow-xs transition-colors hover:bg-violet-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <Settings2 size={14} aria-hidden="true" />
              {c.manageInternalCourses}
            </button>
          </div>
        )}

        {/* ── Checkboxes & MinLearners ── */}
        <div className="grid grid-cols-1 items-center gap-4 border-t border-gray-100 pt-2 sm:grid-cols-3">
          <label className="flex cursor-pointer select-none items-center gap-2.5 text-gray-700">
            <input
              type="checkbox"
              checked={isOnlyNewUser}
              onChange={(e) => setIsOnlyNewUser(e.target.checked)}
              className="h-4 w-4 cursor-pointer rounded text-blue-600 focus:ring-blue-500"
            />
            <span className="select-none text-xs font-medium">
              {c.isOnlyNewUser}
            </span>
          </label>

          <label className="flex cursor-pointer select-none items-center gap-2.5 text-gray-700">
            <input
              type="checkbox"
              checked={isNotCombineOther}
              onChange={(e) => setIsNotCombineOther(e.target.checked)}
              className="h-4 w-4 cursor-pointer rounded text-blue-600 focus:ring-blue-500"
            />
            <span className="select-none text-xs font-medium">
              {c.isNotCombineOther}
            </span>
          </label>

          <div className="space-y-1">
            <label
              htmlFor="voucher-min-learners"
              className="block text-[11px] font-semibold text-gray-600"
            >
              {c.minLearners}
            </label>
            <input
              id="voucher-min-learners"
              type="number"
              min={1}
              value={minLearners}
              onChange={(e) =>
                setMinLearners(Math.max(1, Number(e.target.value)))
              }
              className="w-full rounded-lg border border-gray-200 px-3 py-1.5 text-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
