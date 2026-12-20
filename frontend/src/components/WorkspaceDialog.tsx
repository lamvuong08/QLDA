import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { X } from 'lucide-react';

type WorkspaceDialogProps = {
  id: string;
  open: boolean;
  title: string;
  descriptionId?: string;
  showCloseButton?: boolean;
  fallbackFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactNode;
};

// Content is mounted only while open, so each opening starts with a fresh form.
export function WorkspaceDialog({ id, open, title, descriptionId, showCloseButton = false, fallbackFocus, onClose, children }: WorkspaceDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
      const trigger = triggerRef.current;
      if (trigger?.isConnected) trigger.focus();
      else fallbackFocus.current?.focus();
    }
  }, [open, fallbackFocus]);

  return (
    <dialog id={id} ref={dialogRef} className="feature-dialog admin-dialog" aria-labelledby={`${id}-title`} aria-describedby={descriptionId}
      onCancel={event => { event.preventDefault(); onClose(); }}>
      <Stack className="dialog-content">
        <Heading level={2} id={`${id}-title`} className="small-title">{title}</Heading>
        {open && showCloseButton && (
          <Button className="admin-dialog-close" label="Đóng hộp thoại" icon={<Icon icon={X} size="sm" />} variant="ghost" isIconOnly onClick={onClose} />
        )}
        {open && children}
      </Stack>
    </dialog>
  );
}
