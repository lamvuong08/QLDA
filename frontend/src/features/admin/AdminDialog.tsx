import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';

type AdminDialogProps = { id: string; open: boolean; title: string; onClose: () => void; children: ReactNode };

// Content is mounted only while open, so each opening starts with a fresh form.
export function AdminDialog({ id, open, title, onClose, children }: AdminDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={dialogRef} className="feature-dialog admin-dialog" aria-labelledby={`${id}-title`} onClose={onClose}>
      <Stack className="dialog-content">
        <Heading level={2} id={`${id}-title`} className="small-title">{title}</Heading>
        {open && children}
      </Stack>
    </dialog>
  );
}
