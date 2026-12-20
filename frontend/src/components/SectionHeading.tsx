import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';

type SectionHeadingProps = { label: string; title: string; description: string; id: string };

export function SectionHeading({ label, title, description, id }: SectionHeadingProps) {
  return (
    <Stack className="section-heading">
      <Text as="p" className="eyebrow">{label}</Text>
      <Heading level={2} id={id} className="section-title">{title}</Heading>
      <Text as="p" className="body-copy">{description}</Text>
    </Stack>
  );
}
