"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * Нативный <dialog>: Esc, удержание фокуса и его возврат на место делает браузер.
 * Закрывать через dialog.close(), а не размонтированием, иначе фокус потеряется.
 */
export function Modal({
  title,
  onClose,
  closeOnBackdrop = false,
  children,
}: {
  title: string;
  onClose: () => void;
  closeOnBackdrop?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  // Содержимое сменилось внутри открытого окна: объявляем новый заголовок.
  useEffect(() => {
    heading.current?.focus();
    dialog.current?.scrollTo(0, 0);
  }, [title]);

  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-labelledby={headingId}
      onClose={onClose}
      onClick={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="modal-body">
        <header className="modal-header">
          <h2 id={headingId} ref={heading} tabIndex={-1}>
            {title}
          </h2>
          <button type="button" className="button quiet" onClick={() => dialog.current?.close()}>
            Закрыть
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
