import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, ShieldCheck } from "lucide-react";
import { useAuthStore } from "../../../stores/authStore";
import TeacherQualificationCard from "../../teacher-trust/components/TeacherQualificationCard";
import TeacherTrustBreakdownCard from "../../teacher-trust/components/TeacherTrustBreakdownCard";
import TeacherPenaltiesPanel from "../../teacher-trust/components/TeacherPenaltiesPanel";
import TeacherTrustHistoryTable from "../../teacher-trust/components/TeacherTrustHistoryTable";

interface UserTeacherTrustSectionProps {
  teacherAccountId: number;
  isDedicatedTeacherAccount?: boolean;
}

export default function UserTeacherTrustSection({
  teacherAccountId,
  isDedicatedTeacherAccount = false,
}: UserTeacherTrustSectionProps) {
  const currentUser = useAuthStore((state) => state.user);
  const [refreshToken, setRefreshToken] = useState(0);

  const bumpRefresh = useCallback(() => {
    setRefreshToken((prev) => prev + 1);
  }, []);

  const permissions = currentUser?.permissions ?? [];
  const isAdmin =
    currentUser?.roleId === 1 || currentUser?.roleName === "Admin";
  const canViewTrust = isAdmin || permissions.includes("teacher_trust");
  const canVerifyQualification =
    canViewTrust || permissions.includes("instructor_applications");

  if (!canVerifyQualification) {
    return null;
  }

  return (
    <section className="bg-white border border-gray-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-gray-900 tracking-tight">
                Điểm tin cậy giáo viên
              </h3>
              <span className="inline-flex items-center whitespace-nowrap rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                {isDedicatedTeacherAccount
                  ? `Tài khoản giáo viên #${teacherAccountId}`
                  : `Tài khoản liên kết #${teacherAccountId}`}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              Xác minh trình độ, cập nhật điểm tin cậy và theo dõi lịch sử điều chỉnh.
            </p>
          </div>
        </div>

        {canViewTrust && (
          <Link
            to="/teacher-trust?tab=appeals"
            className="inline-flex min-h-[40px] w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary/5 px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            Mở trung tâm tin cậy
            <ChevronRight className="w-4 h-4" />
          </Link>
        )}
      </div>

      <div className="space-y-4">
        <TeacherQualificationCard
          teacherAccountId={teacherAccountId}
          onUpdated={bumpRefresh}
        />

        {canViewTrust && (
          <>
            <TeacherTrustBreakdownCard
              teacherAccountId={teacherAccountId}
              refreshToken={refreshToken}
              onRecalculated={bumpRefresh}
            />
            <TeacherPenaltiesPanel
              teacherAccountId={teacherAccountId}
              onChanged={bumpRefresh}
            />
            <TeacherTrustHistoryTable
              teacherAccountId={teacherAccountId}
              refreshToken={refreshToken}
            />
          </>
        )}
      </div>
    </section>
  );
}
