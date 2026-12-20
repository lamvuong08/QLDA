import type { RefObject } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';

type FeatureNoticeProps = { dialogRef: RefObject<HTMLDialogElement | null>; message: string };

export function FeatureNotice({ dialogRef, message }: FeatureNoticeProps) {
  return (
    <dialog ref={dialogRef} className="feature-dialog" aria-labelledby="notice-title" onClick={event => { if (event.target === event.currentTarget) dialogRef.current?.close(); }}>
      <Stack className="dialog-content">
        <Heading level={2} id="notice-title" className="small-title">An Mộc Spa</Heading>
        <Text as="p" className="body-copy">{message}</Text>
        <Button className="spa-button" label="Đóng" variant="primary" onClick={() => dialogRef.current?.close()} />
      </Stack>
    </dialog>
  );
}
