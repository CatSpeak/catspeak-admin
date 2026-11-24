import React, { useState, useEffect, useRef, useCallback } from "react";
import { axiosClient, getApiErrorMessage } from "../../../lib/axios";
import { useSubmitLock } from "../../../lib/useSubmitLock";
import { validateImportListFile } from "../../../lib/fileValidation";
import { useLanguage } from "../../../stores/languageStore";
import {
  Send,
  Mail,
  Users,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Loader2,
  RefreshCw,
  Upload,
  Eye,
  Code,
  XCircle,
  Trash2,
  FileText,
} from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import {
  BroadcastEmailEditor,
  type BroadcastEmailEditorRef,
} from "../components/BroadcastEmailEditor";
import { sanitizeHtml } from "../../../lib/sanitize";

interface BroadcastItem {
  id: number;
  title: string;
  subjectVi: string;
  contentVi: string;
  subjectEn?: string;
  contentEn?: string;
  subjectZh?: string;
  contentZh?: string;
  subjectJa?: string;
  contentJa?: string;
  isMultiLanguage: boolean;
  targetRoleIds: number[];
  targetCountries: string[];
  importedEmailsCount: number;
  scheduledAt?: string;
  createdAt: string;
  completedAt?: string;
  status: number; // 0=Draft, 1=Scheduled, 2=Processing, 3=Completed, 4=Failed, 5=Cancelled
  statusName: string;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  progressPercent: number;
  createdBy: string;
}

interface BroadcastLogItem {
  id: number;
  recipientEmail: string;
  languageUsed: string;
  status: number;
  statusName: string;
  errorMessage?: string;
  sentAt?: string;
}

const BroadcastMailPage: React.FC = () => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"compose" | "history">("compose");

  // Form State
  const [title, setTitle] = useState("");
  const [isMultiLanguage, setIsMultiLanguage] = useState(false);
  const [langTab, setLangTab] = useState<"vi" | "en" | "zh" | "ja">("vi");
  const [viewMode, setViewMode] = useState<"code" | "preview">("code");

  // Contents
  const [subjectVi, setSubjectVi] = useState("");
  const [contentVi, setContentVi] = useState("");
  const [subjectEn, setSubjectEn] = useState("");
  const [contentEn, setContentEn] = useState("");
  const [subjectZh, setSubjectZh] = useState("");
  const [contentZh, setContentZh] = useState("");
  const [subjectJa, setSubjectJa] = useState("");
  const [contentJa, setContentJa] = useState("");

  // Targets (Multi-choice Audience Selection)
  const [isAllUsers, setIsAllUsers] = useState(false);
  const [isFilterRoles, setIsFilterRoles] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<number[]>([]);
  const [isFilterCountries, setIsFilterCountries] = useState(false);
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [isImportCsv, setIsImportCsv] = useState(false);
  const [importedEmailsStr, setImportedEmailsStr] = useState("");
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Schedule
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledDateTime, setScheduledDateTime] = useState("");

  // Estimator & Actions State
  const [estimatedRecipients, setEstimatedRecipients] = useState<number | null>(
    null,
  );
  const [estimating, setEstimating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Test Email Modal
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testEmail, setTestEmail] = useState("");
  const [sendingTest, setSendingTest] = useState(false);
  const { runLocked: runSubmitLocked } = useSubmitLock();
  const { runLocked: runTestLocked } = useSubmitLock();
  const { runLocked: runActionLocked } = useSubmitLock();

  // History State
  const [historyItems, setHistoryItems] = useState<BroadcastItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Detailed Log Inspection Modal
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [selectedBroadcast, setSelectedBroadcast] =
    useState<BroadcastItem | null>(null);
  const [logsList, setLogsList] = useState<BroadcastLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logPage, setLogPage] = useState(1);
  const [logTotalPages, setLogTotalPages] = useState(1);
  const [logStatusFilter, setLogStatusFilter] = useState<string>("all");
  const [logSearch, setLogSearch] = useState("");

  // Fetch Estimate
  const handleEstimate = useCallback(async (signal?: AbortSignal) => {
    setEstimating(true);
    try {
      const importedList = isImportCsv
        ? importedEmailsStr
            .split(/[\n,;]/)
            .map((e) => e.trim())
            .filter((e) => e.includes("@"))
        : [];

      const res = await axiosClient.post<{ estimatedCount: number }>(
        "/Admin/broadcasts/estimate",
        {
          isAllUsers,
          targetRoleIds: isFilterRoles ? selectedRoles : null,
          targetCountries: isFilterCountries ? selectedCountries : null,
          importedEmails: isImportCsv ? importedList : null,
        },
        { signal },
      );

      if (!signal?.aborted) {
        setEstimatedRecipients(res.data.estimatedCount);
      }
    } catch (err: unknown) {
      const cancelErr = err as { name?: string; code?: string };
      if (
        cancelErr?.name === "CanceledError" ||
        cancelErr?.name === "AbortError" ||
        cancelErr?.code === "ERR_CANCELED"
      ) {
        return;
      }
      console.error("Failed to estimate recipients", err);
    } finally {
      if (!signal?.aborted) {
        setEstimating(false);
      }
    }
  }, [
    isAllUsers,
    isFilterRoles,
    selectedRoles,
    isFilterCountries,
    selectedCountries,
    isImportCsv,
    importedEmailsStr,
  ]);

  // Fetch Broadcast History
  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await axiosClient.get<{ items: BroadcastItem[] }>(
        "/Admin/broadcasts?page=1&pageSize=50",
      );
      setHistoryItems(res.data.items || []);
    } catch (err: unknown) {
      console.error("Failed to fetch broadcast history", err);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== "compose") {
      fetchHistory();
      return undefined;
    }

    const controller = new AbortController();
    const timerId = setTimeout(() => {
      handleEstimate(controller.signal);
    }, 300);

    return () => {
      clearTimeout(timerId);
      controller.abort();
    };
  }, [activeTab, fetchHistory, handleEstimate]);

  // CSV File Upload Handler
  const handleCsvFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImportListFile(file);
    if (!validation.valid) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (validation.reason === "size") {
        alert("Tệp vượt quá giới hạn dung lượng 10MB.");
      } else if (validation.reason === "empty") {
        alert("Tệp tải lên đang bị rỗng.");
      } else {
        alert("Định dạng tệp không hợp lệ. Vui lòng chọn CSV, TXT, XLSX, DOC hoặc DOCX.");
      }
      return;
    }

    setUploadingCsv(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await axiosClient.post<{
        validEmails: string[];
        totalFound: number;
      }>("/Admin/broadcasts/parse-csv", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const parsedEmails = res.data.validEmails || [];
      if (parsedEmails.length > 0) {
        setImportedEmailsStr(parsedEmails.join("\n"));
        setIsImportCsv(true);
        alert(
          t.broadcast.csvExtractSuccess.replace(
            "{count}",
            String(parsedEmails.length),
          ),
        );
      } else {
        alert(t.broadcast.csvNoValidEmail);
      }
    } catch (err: unknown) {
      alert(t.broadcast.csvReadError + getApiErrorMessage(err, ""));
    } finally {
      setUploadingCsv(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Editor Refs for WYSIWYG variable insertion
  const editorViRef = useRef<BroadcastEmailEditorRef>(null);
  const editorEnRef = useRef<BroadcastEmailEditorRef>(null);
  const editorZhRef = useRef<BroadcastEmailEditorRef>(null);
  const editorJaRef = useRef<BroadcastEmailEditorRef>(null);

  // Variable Helper Button
  const insertVariable = (variableStr: string) => {
    if (langTab === "vi") {
      if (editorViRef.current) {
        editorViRef.current.insertText(variableStr);
      } else {
        setContentVi((prev) => prev + " " + variableStr);
      }
    } else if (langTab === "en") {
      if (editorEnRef.current) {
        editorEnRef.current.insertText(variableStr);
      } else {
        setContentEn((prev) => prev + " " + variableStr);
      }
    } else if (langTab === "zh") {
      if (editorZhRef.current) {
        editorZhRef.current.insertText(variableStr);
      } else {
        setContentZh((prev) => prev + " " + variableStr);
      }
    } else if (langTab === "ja") {
      if (editorJaRef.current) {
        editorJaRef.current.insertText(variableStr);
      } else {
        setContentJa((prev) => prev + " " + variableStr);
      }
    }
  };

  // Submit Broadcast
  const handleSubmit = async () => {
    const trimmedTitle = title.trim();
    const trimmedSubjectVi = subjectVi.trim();
    if (!trimmedTitle) {
      setMessage({ type: "error", text: t.broadcast.enterCampaignTitleError });
      return;
    }
    if (!trimmedSubjectVi || !contentVi.trim()) {
      setMessage({ type: "error", text: t.broadcast.enterViContentError });
      return;
    }

    let scheduledAtIso: string | null = null;
    if (isScheduled) {
      if (!scheduledDateTime) {
        setMessage({
          type: "error",
          text: "Vui lòng chọn thời điểm hẹn giờ gửi email.",
        });
        return;
      }
      const parsedSchedule = new Date(scheduledDateTime);
      if (Number.isNaN(parsedSchedule.getTime()) || parsedSchedule.getTime() <= Date.now()) {
        setMessage({
          type: "error",
          text: "Thời gian hẹn gửi phải hợp lệ và lớn hơn thời điểm hiện tại.",
        });
        return;
      }
      scheduledAtIso = parsedSchedule.toISOString();
    }

    const importedList = isImportCsv
      ? importedEmailsStr
          .split(/[\n,;]/)
          .map((e) => e.trim())
          .filter((e) => e.includes("@"))
      : [];

    const hasSelection =
      isAllUsers ||
      (isFilterRoles && selectedRoles.length > 0) ||
      (isFilterCountries && selectedCountries.length > 0) ||
      (isImportCsv && importedList.length > 0);

    if (!hasSelection) {
      setMessage({
        type: "error",
        text: "Vui lòng chọn ít nhất 1 đối tượng nhận mail (Tất cả người dùng, Lọc vai trò, Lọc quốc gia, hoặc Import danh sách Email).",
      });
      return;
    }

    await runSubmitLocked(async () => {
      setSubmitting(true);
      setMessage(null);

      try {
        await axiosClient.post(
          "/Admin/broadcasts",
          {
            title: trimmedTitle,
            subjectVi: trimmedSubjectVi,
            contentVi,
            subjectEn: isMultiLanguage ? subjectEn.trim() : null,
            contentEn: isMultiLanguage ? contentEn : null,
            subjectZh: isMultiLanguage ? subjectZh.trim() : null,
            contentZh: isMultiLanguage ? contentZh : null,
            subjectJa: isMultiLanguage ? subjectJa.trim() : null,
            contentJa: isMultiLanguage ? contentJa : null,
            isMultiLanguage,
            isAllUsers,
            targetRoleIds: isFilterRoles ? selectedRoles : null,
            targetCountries: isFilterCountries ? selectedCountries : null,
            importedEmails: isImportCsv ? importedList : null,
            scheduledAt: scheduledAtIso,
            sendImmediately: !isScheduled,
          },
          {
            headers: {
              "X-Idempotency-Key": crypto.randomUUID(),
            },
          },
        );

        setMessage({ type: "success", text: t.broadcast.campaignCreatedSuccess });
        setActiveTab("history");
        fetchHistory();
      } catch (err: unknown) {
        setMessage({
          type: "error",
          text: getApiErrorMessage(err, t.broadcast.campaignCreatedError),
        });
      } finally {
        setSubmitting(false);
      }
    });
  };

  // Cancel Campaign
  const handleCancelCampaign = async (id: number) => {
    if (!window.confirm(t.broadcast.confirmCancel.replace("{id}", String(id))))
      return;

    await runActionLocked(async () => {
      try {
        await axiosClient.post(`/Admin/broadcasts/${id}/cancel`);
        alert(t.broadcast.cancelSuccess.replace("{id}", String(id)));
        fetchHistory();
      } catch (err: unknown) {
        alert(t.broadcast.cancelError + getApiErrorMessage(err, ""));
      }
    });
  };

  // Delete Campaign
  const handleDeleteCampaign = async (id: number) => {
    if (!window.confirm(t.broadcast.confirmDelete.replace("{id}", String(id))))
      return;

    await runActionLocked(async () => {
      try {
        await axiosClient.delete(`/Admin/broadcasts/${id}`);
        fetchHistory();
      } catch (err: unknown) {
        alert(t.broadcast.deleteError + getApiErrorMessage(err, ""));
      }
    });
  };

  // Open Log Modal & Fetch Logs
  const handleOpenLogs = async (broadcast: BroadcastItem) => {
    setSelectedBroadcast(broadcast);
    setLogModalOpen(true);
    setLogPage(1);
    fetchBroadcastLogs(broadcast.id, 1, logStatusFilter, logSearch);
  };

  const fetchBroadcastLogs = async (
    broadcastId: number,
    page: number,
    statusFilter: string,
    search: string,
  ) => {
    setLoadingLogs(true);
    try {
      let url = `/Admin/broadcasts/${broadcastId}/logs?page=${page}&pageSize=30`;
      if (statusFilter !== "all") url += `&statusFilter=${statusFilter}`;
      if (search.trim()) url += `&search=${encodeURIComponent(search.trim())}`;

      const res = await axiosClient.get<{
        items: BroadcastLogItem[];
        totalPages: number;
      }>(url);
      setLogsList(res.data.items || []);
      setLogTotalPages(res.data.totalPages || 1);
    } catch (err: unknown) {
      console.error("Failed to fetch logs", err);
    } finally {
      setLoadingLogs(false);
    }
  };

  // Send Test Email
  const handleSendTestEmail = async () => {
    const trimmedEmail = testEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      alert(t.broadcast.invalidEmailError);
      return;
    }

    await runTestLocked(async () => {
      setSendingTest(true);
      try {
        let subj = subjectVi;
        let body = contentVi;
        if (langTab === "en" && subjectEn) {
          subj = subjectEn;
          body = contentEn;
        } else if (langTab === "zh" && subjectZh) {
          subj = subjectZh;
          body = contentZh;
        } else if (langTab === "ja" && subjectJa) {
          subj = subjectJa;
          body = contentJa;
        }

        await axiosClient.post("/Admin/broadcasts/test", {
          targetEmail: trimmedEmail,
          subject: subj || "Test Mail CatSpeak",
          contentHtml: body || "<p>Nội dung thử nghiệm</p>",
          language: langTab,
        });

        alert(t.broadcast.testEmailSentSuccess.replace("{email}", trimmedEmail));
        setTestModalOpen(false);
      } catch (err: unknown) {
        alert(t.broadcast.testEmailSentError + getApiErrorMessage(err, ""));
      } finally {
        setSendingTest(false);
      }
    });
  };

  // Get active HTML content for preview
  const getActiveContentHtml = () => {
    let body = contentVi;
    if (langTab === "en" && contentEn) body = contentEn;
    if (langTab === "zh" && contentZh) body = contentZh;
    if (langTab === "ja" && contentJa) body = contentJa;
    return (
      body ||
      `<p style='color: #888; text-align: center;'>${t.broadcast.noPreviewContent}</p>`
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <PageHeader
          icon={<Mail />}
          title={t.broadcast.title}
          desc={t.broadcast.desc}
          rightButtons={[
            <div className="flex items-center bg-gray-100 p-1 rounded-xl">
              <button
                onClick={() => setActiveTab("compose")}
                className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${
                  activeTab === "compose"
                    ? "bg-white text-[#8f0d15] shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {t.broadcast.composeNewMail}
              </button>
              <button
                onClick={() => setActiveTab("history")}
                className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${
                  activeTab === "history"
                    ? "bg-white text-[#8f0d15] shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {t.broadcast.broadcastHistory}
              </button>
            </div>,
          ]}
        />
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 ${
            message.type === "success"
              ? "bg-green-50 text-green-800 border border-green-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span className="text-sm font-medium">{message.text}</span>
        </div>
      )}

      {activeTab === "compose" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Form & Content (2 cols) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Title & Mode */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  {t.broadcast.campaignTitle}
                </label>
                <input
                  type="text"
                  placeholder={t.broadcast.campaignTitlePlaceholder}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#8f0d15]"
                />
              </div>

              {/* Multi-language switch */}
              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <div>
                  <span className="text-sm font-semibold text-gray-900 block">
                    {t.broadcast.multiLangVariants}
                  </span>
                  <span className="text-xs text-gray-500">
                    {t.broadcast.multiLangDesc}
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isMultiLanguage}
                    onChange={(e) => setIsMultiLanguage(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#8f0d15]"></div>
                </label>
              </div>
            </div>

            {/* Content Editor Panel */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
              {/* Header Controls: Lang Tabs + Mode Switch */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  {isMultiLanguage ? (
                    <>
                      <button
                        onClick={() => setLangTab("vi")}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg ${
                          langTab === "vi"
                            ? "bg-[#8f0d15] text-white"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                      >
                        {t.broadcast.vietnamese}
                      </button>
                      <button
                        onClick={() => setLangTab("en")}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg ${
                          langTab === "en"
                            ? "bg-[#8f0d15] text-white"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                      >
                        {t.broadcast.english}
                      </button>
                      <button
                        onClick={() => setLangTab("zh")}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg ${
                          langTab === "zh"
                            ? "bg-[#8f0d15] text-white"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                      >
                        {t.broadcast.chinese}
                      </button>
                      <button
                        onClick={() => setLangTab("ja")}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg ${
                          langTab === "ja"
                            ? "bg-[#8f0d15] text-white"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                      >
                        {t.broadcast.japanese}
                      </button>
                    </>
                  ) : (
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                      {t.broadcast.singleLangTemplate}
                    </span>
                  )}
                </div>

                {/* View Code vs Preview Toggle */}
                <div className="flex items-center bg-gray-100 p-1 rounded-lg">
                  <button
                    onClick={() => setViewMode("code")}
                    className={`px-2.5 py-1 text-xs font-semibold rounded ${
                      viewMode === "code"
                        ? "bg-white text-gray-900 shadow-sm"
                        : "text-gray-500"
                    } flex items-center gap-1`}
                  >
                    <Code className="w-3.5 h-3.5" /> {t.broadcast.htmlCode}
                  </button>
                  <button
                    onClick={() => setViewMode("preview")}
                    className={`px-2.5 py-1 text-xs font-semibold rounded ${
                      viewMode === "preview"
                        ? "bg-white text-gray-900 shadow-sm"
                        : "text-gray-500"
                    } flex items-center gap-1`}
                  >
                    <Eye className="w-3.5 h-3.5" /> {t.broadcast.visualPreview}
                  </button>
                </div>
              </div>

              {/* Variable Quick-Insert Helpers */}
              <div className="flex items-center gap-2 text-xs bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                <span className="font-semibold text-gray-600">
                  {t.broadcast.insertVariable}
                </span>
                <button
                  onClick={() => insertVariable("{{name}}")}
                  className="px-2 py-0.5 bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 rounded font-mono"
                >
                  {"{{name}}"}
                </button>
                <button
                  onClick={() => insertVariable("{{email}}")}
                  className="px-2 py-0.5 bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 rounded font-mono"
                >
                  {"{{email}}"}
                </button>
                <button
                  onClick={() => insertVariable("{{unsubscribe_url}}")}
                  className="px-2 py-0.5 bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 rounded font-mono"
                >
                  {"{{unsubscribe_url}}"}
                </button>
              </div>

              {/* EDITOR OR PREVIEW */}
              {viewMode === "code" ? (
                <>
                  {/* VIETNAMESE */}
                  {(langTab === "vi" || !isMultiLanguage) && (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                          {t.broadcast.subjectVi}
                        </label>
                        <input
                          type="text"
                          placeholder={t.broadcast.subjectViPlaceholder}
                          value={subjectVi}
                          onChange={(e) => setSubjectVi(e.target.value)}
                          className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#8f0d15]"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                          {t.broadcast.contentVi}
                        </label>
                        <BroadcastEmailEditor
                          ref={editorViRef}
                          value={contentVi}
                          onChange={setContentVi}
                          placeholder={t.broadcast.contentViPlaceholder}
                        />
                      </div>
                    </div>
                  )}

                  {/* ENGLISH */}
                  {isMultiLanguage && langTab === "en" && (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                          {t.broadcast.subjectEn}
                        </label>
                        <input
                          type="text"
                          placeholder={t.broadcast.subjectEnPlaceholder}
                          value={subjectEn}
                          onChange={(e) => setSubjectEn(e.target.value)}
                          className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#8f0d15]"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                          {t.broadcast.contentEn}
                        </label>
                        <BroadcastEmailEditor
                          ref={editorEnRef}
                          value={contentEn}
                          onChange={setContentEn}
                          placeholder={t.broadcast.contentEnPlaceholder}
                        />
                      </div>
                    </div>
                  )}

                  {/* CHINESE */}
                  {isMultiLanguage && langTab === "zh" && (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                          {t.broadcast.subjectZh}
                        </label>
                        <input
                          type="text"
                          placeholder={t.broadcast.subjectZhPlaceholder}
                          value={subjectZh}
                          onChange={(e) => setSubjectZh(e.target.value)}
                          className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#8f0d15]"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                          {t.broadcast.contentZh}
                        </label>
                        <BroadcastEmailEditor
                          ref={editorZhRef}
                          value={contentZh}
                          onChange={setContentZh}
                          placeholder={t.broadcast.contentZhPlaceholder}
                        />
                      </div>
                    </div>
                  )}

                  {/* JAPANESE */}
                  {isMultiLanguage && langTab === "ja" && (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                          {t.broadcast.subjectJa}
                        </label>
                        <input
                          type="text"
                          placeholder={t.broadcast.subjectJaPlaceholder}
                          value={subjectJa}
                          onChange={(e) => setSubjectJa(e.target.value)}
                          className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#8f0d15]"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                          {t.broadcast.contentJa}
                        </label>
                        <BroadcastEmailEditor
                          ref={editorJaRef}
                          value={contentJa}
                          onChange={setContentJa}
                          placeholder={t.broadcast.contentJaPlaceholder}
                        />
                      </div>
                    </div>
                  )}
                </>
              ) : (
                /* LIVE HTML VISUAL PREVIEW */
                <div className="border border-gray-200 rounded-xl p-6 bg-white min-h-[300px]">
                  <div
                    className="prose max-w-none text-gray-800 text-sm"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(getActiveContentHtml()) }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Right Column - Audience & Settings (1 col) */}
          <div className="space-y-6">
            {/* Target Audience */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-[#8f0d15]" />{" "}
                {t.broadcast.targetAudience}
              </h3>

              <div className="space-y-3">
                {/* 1. Tất cả người dùng */}
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isAllUsers}
                    onChange={(e) => setIsAllUsers(e.target.checked)}
                    className="w-4 h-4 text-[#8f0d15] rounded border-gray-300 focus:ring-[#8f0d15]"
                  />
                  <span className="text-sm font-semibold text-gray-800">
                    {t.broadcast.allUsers}
                  </span>
                </label>

                {/* 2. Lọc theo vai trò */}
                <div>
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isFilterRoles}
                      onChange={(e) => {
                        setIsFilterRoles(e.target.checked);
                        if (!e.target.checked) setSelectedRoles([]);
                      }}
                      className="w-4 h-4 text-[#8f0d15] rounded border-gray-300 focus:ring-[#8f0d15]"
                    />
                    <span className="text-sm font-semibold text-gray-800">
                      {t.broadcast.filterByRoles}
                    </span>
                  </label>

                  {isFilterRoles && (
                    <div className="pl-7 pt-2 space-y-1.5 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedRoles.includes(1)}
                          onChange={(e) =>
                            setSelectedRoles(
                              e.target.checked
                                ? [...selectedRoles, 1]
                                : selectedRoles.filter((r) => r !== 1),
                            )
                          }
                          className="w-3.5 h-3.5 text-[#8f0d15] rounded border-gray-300"
                        />
                        <span className="text-gray-700">{t.broadcast.roleAdmin}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedRoles.includes(2)}
                          onChange={(e) =>
                            setSelectedRoles(
                              e.target.checked
                                ? [...selectedRoles, 2]
                                : selectedRoles.filter((r) => r !== 2),
                            )
                          }
                          className="w-3.5 h-3.5 text-[#8f0d15] rounded border-gray-300"
                        />
                        <span className="text-gray-700">{t.broadcast.roleUser}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedRoles.includes(3)}
                          onChange={(e) =>
                            setSelectedRoles(
                              e.target.checked
                                ? [...selectedRoles, 3]
                                : selectedRoles.filter((r) => r !== 3),
                            )
                          }
                          className="w-3.5 h-3.5 text-[#8f0d15] rounded border-gray-300"
                        />
                        <span className="text-gray-700">{t.broadcast.roleStaff}</span>
                      </label>
                    </div>
                  )}
                </div>

                {/* 3. Lọc theo quốc gia */}
                <div>
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isFilterCountries}
                      onChange={(e) => {
                        setIsFilterCountries(e.target.checked);
                        if (!e.target.checked) setSelectedCountries([]);
                      }}
                      className="w-4 h-4 text-[#8f0d15] rounded border-gray-300 focus:ring-[#8f0d15]"
                    />
                    <span className="text-sm font-semibold text-gray-800">
                      {t.broadcast.filterByCountry}
                    </span>
                  </label>

                  {isFilterCountries && (
                    <div className="pl-7 pt-2 space-y-1.5 text-xs">
                      {[
                        "Vietnam",
                        "China",
                        "United States",
                        "Japan",
                        "Korea",
                      ].map((c) => (
                        <label key={c} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedCountries.includes(c)}
                            onChange={(e) =>
                              setSelectedCountries(
                                e.target.checked
                                  ? [...selectedCountries, c]
                                  : selectedCountries.filter(
                                      (item) => item !== c,
                                    ),
                              )
                            }
                            className="w-3.5 h-3.5 text-[#8f0d15] rounded border-gray-300"
                          />
                          <span className="text-gray-700">{c}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                {/* 4. Import Danh Sách Email (CSV / Text / DOCX) */}
                <div>
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isImportCsv}
                      onChange={(e) => setIsImportCsv(e.target.checked)}
                      className="w-4 h-4 text-[#8f0d15] rounded border-gray-300 focus:ring-[#8f0d15]"
                    />
                    <span className="text-sm font-semibold text-gray-800">
                      {t.broadcast.importEmailList}
                    </span>
                  </label>

                  {isImportCsv && (
                    <div className="pl-7 pt-2 space-y-2">
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept=".csv,.txt,.xlsx,.docx,.doc"
                        onChange={handleCsvFileUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingCsv}
                        className="w-full py-2 px-3 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-all"
                      >
                        {uploadingCsv ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        {t.broadcast.uploadCsvExcel}
                      </button>

                      <textarea
                        rows={4}
                        placeholder={t.broadcast.emailsPlaceholder}
                        value={importedEmailsStr}
                        onChange={(e) => setImportedEmailsStr(e.target.value)}
                        className="w-full text-xs p-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#8f0d15] font-mono"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Estimate Box */}
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-200/60 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-500 block">
                    {t.broadcast.estimatedRecipients}
                  </span>
                  <span className="text-xl font-extrabold text-[#8f0d15]">
                    {estimating
                      ? "..."
                      : estimatedRecipients !== null
                        ? t.broadcast.recipientsCount.replace(
                            "{count}",
                            estimatedRecipients.toLocaleString(),
                          )
                        : "N/A"}
                  </span>
                </div>
                <button
                  onClick={() => handleEstimate()}
                  disabled={estimating}
                  className="p-2 bg-white rounded-lg border border-gray-200 hover:bg-gray-100 text-gray-600"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${estimating ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
            </div>

            {/* Schedule & Trigger Actions */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#8f0d15]" />{" "}
                {t.broadcast.scheduleAndSend}
              </h3>

              <div className="space-y-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isScheduled}
                    onChange={(e) => setIsScheduled(e.target.checked)}
                    className="text-[#8f0d15] focus:ring-[#8f0d15]"
                  />
                  <span className="text-sm font-medium text-gray-800">
                    {t.broadcast.scheduleLater}
                  </span>
                </label>

                {isScheduled && (
                  <input
                    type="datetime-local"
                    value={scheduledDateTime}
                    onChange={(e) => setScheduledDateTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none"
                  />
                )}
              </div>

              <div className="pt-3 border-t border-gray-100 space-y-2">
                {/* Send Test Email Button */}
                <button
                  onClick={() => setTestModalOpen(true)}
                  className="w-full py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-all"
                >
                  <Sparkles className="w-4 h-4 text-[#8f0d15]" />{" "}
                  {t.broadcast.sendTestEmail}
                </button>

                {/* Submit Broadcast Button */}
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="w-full py-3 px-4 bg-[#8f0d15] hover:bg-[#730a11] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-all shadow-md hover:shadow-lg disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />{" "}
                      {t.broadcast.initializing}
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />{" "}
                      {isScheduled
                        ? t.broadcast.confirmScheduleSend
                        : t.broadcast.startBroadcastNow}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* History Tab */
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {t.broadcast.historyTitle}
              </h2>
              <p className="text-xs text-gray-500">{t.broadcast.historyDesc}</p>
            </div>
            <button
              onClick={fetchHistory}
              disabled={loadingHistory}
              className="px-3 py-1.5 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingHistory ? "animate-spin" : ""}`}
              />{" "}
              {t.broadcast.refresh}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600 font-semibold text-xs border-b border-gray-100">
                <tr>
                  <th className="p-4">{t.broadcast.tableId}</th>
                  <th className="p-4">{t.broadcast.tableCampaign}</th>
                  <th className="p-4">{t.broadcast.tableMode}</th>
                  <th className="p-4">{t.broadcast.tableStatus}</th>
                  <th className="p-4">{t.broadcast.tableProgress}</th>
                  <th className="p-4">{t.broadcast.tableSuccessFailed}</th>
                  <th className="p-4">{t.broadcast.tableCreatedAt}</th>
                  <th className="p-4 text-right">{t.broadcast.tableActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-800">
                {historyItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-gray-400">
                      {t.broadcast.noCampaignsFound}
                    </td>
                  </tr>
                ) : (
                  historyItems.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-gray-50/60 transition-all"
                    >
                      <td className="p-4 font-mono font-bold text-xs text-gray-500">
                        #{item.id}
                      </td>
                      <td className="p-4 font-semibold text-gray-900">
                        {item.title}
                        <span className="block text-xs font-normal text-gray-500 truncate max-w-xs">
                          {item.subjectVi}
                        </span>
                      </td>
                      <td className="p-4">
                        {item.isMultiLanguage ? (
                          <span className="px-2.5 py-0.5 text-[11px] font-bold bg-purple-100 text-purple-700 rounded-full">
                            {t.broadcast.multiLingualTag}
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 text-[11px] font-bold bg-blue-100 text-blue-700 rounded-full">
                            {t.broadcast.singleLanguageTag}
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full ${
                            item.status === 3
                              ? "bg-green-100 text-green-700"
                              : item.status === 2
                                ? "bg-yellow-100 text-yellow-800 animate-pulse"
                                : item.status === 1
                                  ? "bg-blue-100 text-blue-700"
                                  : item.status === 5
                                    ? "bg-gray-100 text-gray-700"
                                    : "bg-red-100 text-red-700"
                          }`}
                        >
                          {item.statusName}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="w-36 space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span>{item.progressPercent}%</span>
                            <span className="text-gray-400">
                              {item.sentCount}/{item.totalRecipients}
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-[#8f0d15] h-full transition-all duration-500"
                              style={{ width: `${item.progressPercent}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-xs font-medium">
                        <span className="text-green-600 font-bold">
                          {item.sentCount} OK
                        </span>{" "}
                        /{" "}
                        <span className="text-red-500 font-bold">
                          {item.failedCount} Fail
                        </span>
                      </td>
                      <td className="p-4 text-xs text-gray-500">
                        {new Date(item.createdAt).toLocaleString()}
                      </td>
                      <td className="p-4 text-right space-x-1">
                        <button
                          onClick={() => handleOpenLogs(item)}
                          className="p-1.5 text-gray-600 hover:text-[#8f0d15] hover:bg-gray-100 rounded-lg"
                          title={t.broadcast.viewLogsTooltip}
                        >
                          <FileText className="w-4 h-4" />
                        </button>

                        {(item.status === 1 || item.status === 2) && (
                          <button
                            onClick={() => handleCancelCampaign(item.id)}
                            className="p-1.5 text-amber-600 hover:text-amber-800 hover:bg-amber-50 rounded-lg"
                            title={t.broadcast.cancelCampaignTooltip}
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}

                        {item.status !== 2 && (
                          <button
                            onClick={() => handleDeleteCampaign(item.id)}
                            className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
                            title={t.broadcast.deleteCampaignTooltip}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recipient Log Inspection Modal */}
      {logModalOpen && selectedBroadcast && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-4xl w-full space-y-4 shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  {t.broadcast.logModalTitle
                    .replace("{id}", String(selectedBroadcast.id))
                    .replace("{title}", selectedBroadcast.title)}
                </h3>
                <p className="text-xs text-gray-500">
                  {t.broadcast.logModalStats
                    .replace(
                      "{total}",
                      String(selectedBroadcast.totalRecipients),
                    )
                    .replace("{sent}", String(selectedBroadcast.sentCount))
                    .replace("{failed}", String(selectedBroadcast.failedCount))}
                </p>
              </div>
              <button
                onClick={() => setLogModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                ✕
              </button>
            </div>

            {/* Filter controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-gray-600">
                  {t.broadcast.statusLabel}
                </span>
                <select
                  value={logStatusFilter}
                  onChange={(e) => {
                    setLogStatusFilter(e.target.value);
                    fetchBroadcastLogs(
                      selectedBroadcast.id,
                      1,
                      e.target.value,
                      logSearch,
                    );
                  }}
                  className="px-2.5 py-1.5 border border-gray-200 rounded-lg focus:outline-none"
                >
                  <option value="all">{t.broadcast.allStatus}</option>
                  <option value="1">{t.broadcast.sentStatus}</option>
                  <option value="2">{t.broadcast.failedStatus}</option>
                  <option value="0">{t.broadcast.pendingStatus}</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder={t.broadcast.searchEmailPlaceholder}
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter")
                      fetchBroadcastLogs(
                        selectedBroadcast.id,
                        1,
                        logStatusFilter,
                        logSearch,
                      );
                  }}
                  className="px-3 py-1.5 border border-gray-200 rounded-lg focus:outline-none w-48"
                />
                <button
                  onClick={() =>
                    fetchBroadcastLogs(
                      selectedBroadcast.id,
                      1,
                      logStatusFilter,
                      logSearch,
                    )
                  }
                  className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-semibold"
                >
                  {t.broadcast.searchBtn}
                </button>
              </div>
            </div>

            {/* Log Table */}
            <div className="flex-1 overflow-y-auto border border-gray-100 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 font-semibold sticky top-0 border-b border-gray-100">
                  <tr>
                    <th className="p-3">{t.broadcast.logEmailRecipient}</th>
                    <th className="p-3">{t.broadcast.logLanguage}</th>
                    <th className="p-3">{t.broadcast.logStatus}</th>
                    <th className="p-3">{t.broadcast.logErrorDetails}</th>
                    <th className="p-3">{t.broadcast.logSentAt}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-800">
                  {loadingLogs ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-gray-400">
                        <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />{" "}
                        {t.broadcast.loadingLogs}
                      </td>
                    </tr>
                  ) : logsList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-gray-400">
                        {t.broadcast.noLogsFound}
                      </td>
                    </tr>
                  ) : (
                    logsList.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50/60">
                        <td className="p-3 font-semibold text-gray-900">
                          {log.recipientEmail}
                        </td>
                        <td className="p-3 uppercase font-mono font-bold">
                          {log.languageUsed}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 font-bold rounded-full ${
                              log.status === 1
                                ? "bg-green-100 text-green-700"
                                : log.status === 2
                                  ? "bg-red-100 text-red-700"
                                  : "bg-gray-100 text-gray-700"
                            }`}
                          >
                            {log.statusName}
                          </span>
                        </td>
                        <td className="p-3 text-red-600 font-mono text-[11px] truncate max-w-xs">
                          {log.errorMessage || "-"}
                        </td>
                        <td className="p-3 text-gray-500">
                          {log.sentAt
                            ? new Date(log.sentAt).toLocaleString()
                            : "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination footer */}
            <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
              <span>
                {t.broadcast.logPageInfo
                  .replace("{page}", String(logPage))
                  .replace("{totalPages}", String(logTotalPages))}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={logPage <= 1}
                  onClick={() => {
                    const p = logPage - 1;
                    setLogPage(p);
                    fetchBroadcastLogs(
                      selectedBroadcast.id,
                      p,
                      logStatusFilter,
                      logSearch,
                    );
                  }}
                  className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-40 font-semibold"
                >
                  {t.broadcast.prevPage}
                </button>
                <button
                  disabled={logPage >= logTotalPages}
                  onClick={() => {
                    const p = logPage + 1;
                    setLogPage(p);
                    fetchBroadcastLogs(
                      selectedBroadcast.id,
                      p,
                      logStatusFilter,
                      logSearch,
                    );
                  }}
                  className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-40 font-semibold"
                >
                  {t.broadcast.nextPage}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Test Email Modal */}
      {testModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-gray-900">
              {t.broadcast.testModalTitle}
            </h3>
            <p className="text-xs text-gray-500">{t.broadcast.testModalDesc}</p>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                {t.broadcast.testEmailLabel}
              </label>
              <input
                type="email"
                placeholder="admin@catspeak.com.vn"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#8f0d15]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setTestModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={handleSendTestEmail}
                disabled={sendingTest}
                className="px-4 py-2 text-xs font-bold bg-[#8f0d15] hover:bg-[#730a11] text-white rounded-xl flex items-center gap-1.5"
              >
                {sendingTest ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                {t.broadcast.sendTestNow}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BroadcastMailPage;
