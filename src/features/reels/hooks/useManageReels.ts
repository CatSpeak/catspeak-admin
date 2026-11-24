import { useCallback, useState } from "react";
import { uploadReel, type UploadReelApiPayload } from "../api/uploadReel";
import { deleteReel } from "../api/deleteReel";
import { updateReelStatus } from "../api/updateReelStatus";
import type {
  ReelDto,
  ReelPrivacy,
  UploadReelPayload,
  UpdateReelMetadataPayload,
} from "../types";
import { useToastStore } from "../../../stores/toastStore";
import { getApiErrorMessage } from "../../../lib/axios";
import { useSubmitLock } from "../../../lib/useSubmitLock";
import { useReels } from "./useReels";

export function useManageReels(reelsHook: ReturnType<typeof useReels>) {
  const addToast = useToastStore((s) => s.addToast);
  const { rawReels, setReels, clearSelection, refetch } = reelsHook;
  const { runLocked } = useSubmitLock();

  // Upload States
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Deletion States
  const [deleteTarget, setDeleteTarget] = useState<ReelDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Status/Edit state variables
  const [isUpdating, setIsUpdating] = useState(false);

  // ── Single Publish / Unpublish Toggle (Optimistic) ──
  const togglePublishStatus = useCallback(
    async (reel: ReelDto) => {
      await runLocked(async () => {
        const isCurrentlyPublished =
          reel.privacy === "Public" || reel.status === "Public";
        const nextPrivacy: ReelPrivacy = isCurrentlyPublished
          ? "Private"
          : "Public";
        const nextBackendStatus = nextPrivacy; // Matches backend WarnOrBlockReelDto status
        const prevPrivacy = reel.privacy;
        const prevStatus = reel.status;

        // Optimistically update target reel cleanly via functional updater
        setReels((prev: ReelDto[]) =>
          prev.map((r: ReelDto) =>
            r.reelId === reel.reelId
              ? {
                  ...r,
                  privacy: nextPrivacy,
                  status: nextBackendStatus,
                }
              : r,
          ),
        );

        addToast(
          "info",
          `Optimistically ${isCurrentlyPublished ? "unpublishing" : "publishing"} "${reel.title || "Reel"}"...`,
        );

        try {
          await updateReelStatus(reel.reelId, {
            status: nextBackendStatus,
            blockReason: null,
          });
          addToast(
            "success",
            `Successfully ${isCurrentlyPublished ? "unpublished" : "published"} "${reel.title || "Reel"}".`,
          );
        } catch (err) {
          // Targeted rollback for this reel only
          setReels((prev: ReelDto[]) =>
            prev.map((r: ReelDto) =>
              r.reelId === reel.reelId
                ? {
                    ...r,
                    privacy: prevPrivacy,
                    status: prevStatus,
                  }
                : r,
            ),
          );
          addToast(
            "error",
            getApiErrorMessage(
              err,
              `Failed to update status for "${reel.title || "Reel"}". Rolled back changes.`,
            ),
          );
        }
      });
    },
    [runLocked, setReels, addToast],
  );

  // ── Metadata Edit (Drawer - Optimistic) ──
  const updateReelMetadata = useCallback(
    async (reelId: number, payload: UpdateReelMetadataPayload) => {
      await runLocked(async () => {
        setIsUpdating(true);
        let originalItem: ReelDto | null = null;

        // Optimistically update details locally via functional updater
        setReels((prev: ReelDto[]) =>
          prev.map((r: ReelDto) => {
            if (r.reelId !== reelId) return r;
            originalItem = r;
            return {
              ...r,
              title: payload.title !== undefined ? payload.title : r.title,
              description:
                payload.description !== undefined
                  ? payload.description
                  : r.description,
              privacy:
                payload.privacy !== undefined ? payload.privacy : r.privacy,
              status:
                payload.privacy !== undefined ? payload.privacy : r.status,
              hashtags:
                payload.tags !== undefined ? payload.tags : r.hashtags,
              coverUrl:
                payload.coverUrl !== undefined
                  ? payload.coverUrl
                  : r.coverUrl,
              scheduledAt:
                payload.scheduledAt !== undefined
                  ? payload.scheduledAt
                  : r.scheduledAt,
            };
          }),
        );

        try {
          if (payload.privacy) {
            await updateReelStatus(reelId, {
              status: payload.privacy as
                | "Public"
                | "Private"
                | "Blocked"
                | "Warned",
              blockReason: null,
            });
          }

          addToast("success", "Reel metadata updated successfully.");
        } catch (err) {
          if (originalItem) {
            const restored = originalItem;
            setReels((prev: ReelDto[]) =>
              prev.map((r: ReelDto) => (r.reelId === reelId ? restored : r)),
            );
          } else {
            await refetch();
          }
          addToast(
            "error",
            getApiErrorMessage(
              err,
              "Failed to update metadata. Changes rolled back.",
            ),
          );
        } finally {
          setIsUpdating(false);
        }
      });
    },
    [runLocked, setReels, addToast, refetch],
  );

  // ── Single Delete ──
  const openDeleteModal = useCallback((reel: ReelDto) => {
    setDeleteTarget(reel);
  }, []);

  const closeDeleteModal = useCallback(() => {
    setDeleteTarget(null);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return;

    await runLocked(async () => {
      const target = deleteTarget;
      setIsDeleting(true);

      // Optimistic UI delete via functional updater
      setReels((prev: ReelDto[]) =>
        prev.filter((r: ReelDto) => r.reelId !== target.reelId),
      );
      addToast("info", `Deleting "${target.title || "Reel"}"...`);

      try {
        await deleteReel(target.reelId);
        addToast(
          "success",
          `Deleted "${target.title || "Reel"}" successfully.`,
        );
        setDeleteTarget(null);
      } catch (err) {
        setReels((prev: ReelDto[]) =>
          prev.some((r) => r.reelId === target.reelId) ? prev : [target, ...prev],
        );
        addToast(
          "error",
          getApiErrorMessage(
            err,
            `Failed to delete "${target.title || "Reel"}". Rolled back deletion.`,
          ),
        );
      } finally {
        setIsDeleting(false);
      }
    });
  }, [deleteTarget, runLocked, setReels, addToast]);

  // ── Upload Administrative Reel ──
  const handleUploadReel = useCallback(
    async (payload: UploadReelPayload) => {
      return runLocked(async () => {
        setIsUploading(true);
        setUploadProgress(0);
        setUploadError(null);

        const apiPayload: UploadReelApiPayload = {
          Title: payload.Title,
          Description: payload.Description,
          Privacy: payload.Privacy,
          LanguageCommunity: payload.LanguageCommunity,
          VideoFile: payload.VideoFile,
          CoverFile: payload.CoverFile,
          Tags: payload.Tags,
        };

        try {
          const response = await uploadReel(apiPayload, (event) => {
            if (event.total) {
              const percent = Math.round((event.loaded * 100) / event.total);
              setUploadProgress(percent);
            }
          });

          setUploadProgress(100);

          const newReel = response.data;
          if (newReel) {
            setReels((prev: ReelDto[]) => [newReel, ...prev]);
          }
          addToast("success", `Reel "${payload.Title}" uploaded successfully.`);
          refetch(); // Trigger background sync
        } catch (err) {
          const errMsg = getApiErrorMessage(err, "Failed to upload reel.");
          setUploadError(errMsg);
          addToast("error", errMsg);
          throw err;
        } finally {
          setIsUploading(false);
        }
      });
    },
    [runLocked, setReels, addToast, refetch],
  );

  // ── Bulk Actions (Publish, Unpublish, Delete) ──
  const performBulkAction = useCallback(
    async (
      action: "publish" | "unpublish" | "delete",
      selectedIds: number[],
    ) => {
      if (selectedIds.length === 0) return;

      await runLocked(async () => {
        const targetTitles = rawReels
          .filter((r) => selectedIds.includes(r.reelId))
          .map((r) => r.title || `ID ${r.reelId}`)
          .join(", ");

        addToast(
          "info",
          `Executing bulk ${action} on ${selectedIds.length} reels...`,
        );

        if (action === "publish" || action === "unpublish") {
          const nextPrivacy: ReelPrivacy =
            action === "publish" ? "Public" : "Private";

          // Optimistically update list
          setReels((prev: ReelDto[]) =>
            prev.map((r: ReelDto) =>
              selectedIds.includes(r.reelId)
                ? { ...r, privacy: nextPrivacy, status: nextPrivacy }
                : r,
            ),
          );

          try {
            const results = await Promise.allSettled(
              selectedIds.map((id) =>
                updateReelStatus(id, {
                  status: nextPrivacy as
                    | "Public"
                    | "Private"
                    | "Blocked"
                    | "Warned",
                  blockReason: null,
                }),
              ),
            );
            const failedCount = results.filter(
              (result) => result.status === "rejected",
            ).length;
            if (failedCount > 0) {
              await refetch();
              addToast(
                "error",
                `Bulk ${action} completed with ${failedCount} failed ${failedCount === 1 ? "item" : "items"}. Synced the list with the server.`,
              );
            } else {
              addToast(
                "success",
                `Bulk ${action} completed successfully for: ${targetTitles}.`,
              );
            }
            clearSelection();
          } catch (err) {
            await refetch();
            addToast(
              "error",
              getApiErrorMessage(
                err,
                `Bulk ${action} failed. Synced the list with the server.`,
              ),
            );
          }
        } else if (action === "delete") {
          // Optimistically delete selected
          setReels((prev: ReelDto[]) =>
            prev.filter((r: ReelDto) => !selectedIds.includes(r.reelId)),
          );

          try {
            const results = await Promise.allSettled(
              selectedIds.map((id) => deleteReel(id)),
            );
            const failedCount = results.filter(
              (result) => result.status === "rejected",
            ).length;
            if (failedCount > 0) {
              await refetch();
              addToast(
                "error",
                `Bulk delete completed with ${failedCount} failed ${failedCount === 1 ? "item" : "items"}. Synced the list with the server.`,
              );
            } else {
              addToast(
                "success",
                `Bulk delete of ${selectedIds.length} reels completed successfully.`,
              );
            }
            clearSelection();
          } catch (err) {
            await refetch();
            addToast(
              "error",
              getApiErrorMessage(
                err,
                "Bulk delete failed. Synced the list with the server.",
              ),
            );
          }
        }
      });
    },
    [rawReels, runLocked, setReels, addToast, clearSelection, refetch],
  );

  return {
    isUploading,
    uploadProgress,
    uploadError,
    handleUploadReel,

    // Single delete
    deleteTarget,
    isDeleting,
    openDeleteModal,
    closeDeleteModal,
    confirmDelete,

    // Status/Metadata
    isUpdating,
    togglePublishStatus,
    updateReelMetadata,

    // Bulk actions
    performBulkAction,
  };
}
