"use client";
import { useEffect, useRef } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle, X } from "lucide-react";
import type { RunStatus } from "@/lib/types";
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? "wide" : ""}`}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) {
          const box = ref.current.getBoundingClientRect();
          if (
            e.clientX < box.left ||
            e.clientX > box.right ||
            e.clientY < box.top ||
            e.clientY > box.bottom
          )
            onClose();
        }
      }}
      aria-labelledby="modal-title"
    >
      <div className="modal-heading">
        <h2 id="modal-title">{title}</h2>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Status({ status }: { status: RunStatus }) {
  const active = status === "running" || status === "queued";
  return (
    <span className={`status ${status}`}>
      {active ? (
        <LoaderCircle size={14} className="spin" />
      ) : status === "completed" ? (
        <CheckCircle2 size={14} />
      ) : (
        <CircleAlert size={14} />
      )}
      {
        {
          queued: "Queued",
          running: "Running",
          completed: "Completed",
          partial: "Completed with errors",
          failed: "Failed",
        }[status]
      }
    </span>
  );
}
export function Empty({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
export { percent, pp } from "@/lib/format";
