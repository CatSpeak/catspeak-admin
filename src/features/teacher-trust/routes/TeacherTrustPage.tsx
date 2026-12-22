import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import Tabs, { type Tab } from "../../../components/ui/Tabs";
import AppealsQueueTab from "../components/AppealsQueueTab";
import ScoringRulesTab from "../components/ScoringRulesTab";
import FeedbackResponseRateTab from "../components/FeedbackResponseRateTab";
import TeacherPenaltiesPanel from "../components/TeacherPenaltiesPanel";

const VALID_TABS = ["appeals", "rules", "feedback", "penalties"] as const;
type TeacherTrustTabId = (typeof VALID_TABS)[number];

const TABS: Tab[] = [
  { id: "appeals", label: "Khiếu nại" },
  { id: "rules", label: "Phiên bản quy tắc" },
  { id: "feedback", label: "Tỷ lệ phản hồi" },
  { id: "penalties", label: "Chế tài" },
];

function parseTab(value: string | null): TeacherTrustTabId {
  if (value && (VALID_TABS as readonly string[]).includes(value)) {
    return value as TeacherTrustTabId;
  }
  return "appeals";
}

export default function TeacherTrustPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseTab(searchParams.get("tab"));

  const handleTabChange = useCallback(
    (id: string) => {
      const nextTab = parseTab(id);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("tab", nextTab);
      setSearchParams(nextParams, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<ShieldCheck className="size-5" />}
        title="Điểm tin cậy giáo viên"
        desc="Quản lý khiếu nại, phiên bản quy tắc, tỷ lệ phản hồi và chế tài giáo viên"
      />

      <div className="overflow-x-auto">
        <Tabs
          tabs={TABS}
          activeTab={activeTab}
          onChange={handleTabChange}
          className="min-w-max"
        />
      </div>

      {activeTab === "appeals" && <AppealsQueueTab />}
      {activeTab === "rules" && <ScoringRulesTab />}
      {activeTab === "feedback" && <FeedbackResponseRateTab />}
      {activeTab === "penalties" && <TeacherPenaltiesPanel />}
    </div>
  );
}
