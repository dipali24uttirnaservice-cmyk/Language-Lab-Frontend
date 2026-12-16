"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, MoreVertical, Pencil, Trash2 } from "lucide-react";

export default function ActionIconButton({
  onView,
  onEdit,
  onDelete,
  additionalActions = [],
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const actions = [
    { handler: onView, label: "View", Icon: Eye, color: "bg-sky-500 hover:bg-sky-600" },
    { handler: onEdit, label: "Edit", Icon: Pencil, color: "bg-orange-500 hover:bg-orange-600" },
    { handler: onDelete, label: "Delete", Icon: Trash2, color: "bg-red-500 hover:bg-red-600" },
    ...additionalActions.map(({ onClick, ...action }) => ({
      ...action,
      handler: onClick,
    })),
  ].filter((action) => action.handler);

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
      return;
    }

    const rect = buttonRef.current.getBoundingClientRect();
    const menuWidth = 232;
    const menuHeight = actions.length * 48 + Math.max(0, actions.length - 1) * 8 + 20;
    const top =
      window.innerHeight - rect.bottom < menuHeight + 8
        ? Math.max(8, rect.top - menuHeight - 4)
        : rect.bottom + 4;
    const left = Math.max(
      8,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8),
    );

    setPos({ top, left });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return undefined;

    const closeOnOutsideClick = (event) => {
      if (
        !buttonRef.current?.contains(event.target) &&
        !menuRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const closeOnKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    const closeOnScroll = () => setOpen(false);

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnKeyDown);
    window.addEventListener("scroll", closeOnScroll, true);

    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnKeyDown);
      window.removeEventListener("scroll", closeOnScroll, true);
    };
  }, [open]);

  const menu =
    open &&
    createPortal(
      <div
        ref={menuRef}
        role="menu"
        style={{ top: pos.top, left: pos.left }}
        className="fixed z-[9999] flex w-[232px] flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl"
      >
        {actions.map(({ handler, label, Icon, color }) => (
          <button
            key={label}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              handler();
            }}
            title={label}
            aria-label={label}
            className={`flex h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-base font-semibold leading-tight text-white transition-colors ${color}`}
          >
            <Icon size={18} strokeWidth={2.5} />
            <span className="max-w-[125px]">{label}</span>
          </button>
        ))}
      </div>,
      document.body,
    );

  return (
    <div className="relative inline-flex">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleMenu}
        title="Actions"
        aria-label="Actions"
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200"
      >
        <MoreVertical size={15} strokeWidth={2.5} />
      </button>
      {menu}
    </div>
  );
}
