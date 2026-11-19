import { Plus, Trash2 } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Input, Text } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme';
import type { LessonBlock } from '@/types';

import { ListField, Picker, SwitchField, TextArea } from './fields';

const BLOCK_TYPES = [
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'heading', label: 'Heading' },
  { value: 'code', label: 'Code' },
  { value: 'callout', label: 'Callout' },
  { value: 'list', label: 'List' },
] as const;

type BlockType = (typeof BLOCK_TYPES)[number]['value'];

const LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'tsx', label: 'TSX' },
  { value: 'json', label: 'JSON' },
  { value: 'sql', label: 'SQL' },
  { value: 'bash', label: 'Bash' },
  { value: 'python', label: 'Python' },
  { value: 'text', label: 'Text' },
] as const;

const TONES = [
  { value: 'info', label: 'Info' },
  { value: 'success', label: 'Success' },
  { value: 'warning', label: 'Warning' },
  { value: 'danger', label: 'Danger' },
] as const;

function blankBlock(type: BlockType): LessonBlock {
  switch (type) {
    case 'heading':
      return { type: 'heading', text: '' };
    case 'code':
      return { type: 'code', language: 'javascript', code: '', caption: '' };
    case 'callout':
      return { type: 'callout', tone: 'info', title: '', text: '' };
    case 'list':
      return { type: 'list', ordered: false, items: [''] };
    default:
      return { type: 'paragraph', text: '' };
  }
}

function typeLabel(block: LessonBlock): string {
  return BLOCK_TYPES.find((option) => option.value === block.type)?.label ?? 'Block';
}

/** Minimal block editor: add, remove and edit text; block order is list order. */
export function LessonBlocksEditor({
  blocks,
  onChange,
}: {
  blocks: LessonBlock[];
  onChange: (blocks: LessonBlock[]) => void;
}) {
  const { colors } = useTheme();

  const update = (index: number, block: LessonBlock) => {
    onChange(blocks.map((entry, position) => (position === index ? block : entry)));
  };

  return (
    <View style={styles.blocks}>
      {blocks.map((block, index) => (
        <Card key={index} style={styles.blockCard}>
          <View style={styles.blockHead}>
            <Text variant="captionMedium" color="textSecondary">
              Block {index + 1} · {typeLabel(block)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove block ${index + 1}`}
              onPress={() => onChange(blocks.filter((_, position) => position !== index))}
              hitSlop={8}>
              <Trash2 size={18} color={colors.danger} strokeWidth={1.8} />
            </Pressable>
          </View>

          <Picker
            label="Type"
            value={block.type}
            options={BLOCK_TYPES.map((option) => ({ ...option }))}
            onChange={(type) => update(index, blankBlock(type as BlockType))}
          />

          {block.type === 'heading' || block.type === 'paragraph' ? (
            <TextArea
              label={block.type === 'heading' ? 'Heading text' : 'Paragraph text'}
              value={block.text}
              onChangeText={(text) => update(index, { ...block, text })}
              minHeight={block.type === 'heading' ? 70 : 110}
            />
          ) : null}

          {block.type === 'code' ? (
            <>
              <Picker
                label="Language"
                value={block.language}
                options={LANGUAGES.map((option) => ({ ...option }))}
                onChange={(language) => update(index, { ...block, language })}
              />
              <TextArea
                label="Code"
                value={block.code}
                onChangeText={(code) => update(index, { ...block, code })}
                monospace
                autoCapitalize="none"
                minHeight={120}
              />
              <Input
                label="Caption (optional)"
                value={block.caption ?? ''}
                onChangeText={(caption) => update(index, { ...block, caption })}
              />
            </>
          ) : null}

          {block.type === 'callout' ? (
            <>
              <Picker
                label="Tone"
                value={block.tone}
                options={TONES.map((option) => ({ ...option }))}
                onChange={(tone) => update(index, { ...block, tone })}
              />
              <Input
                label="Title"
                value={block.title}
                onChangeText={(title) => update(index, { ...block, title })}
              />
              <TextArea
                label="Text"
                value={block.text}
                onChangeText={(text) => update(index, { ...block, text })}
              />
            </>
          ) : null}

          {block.type === 'list' ? (
            <>
              <SwitchField
                label="Numbered list"
                description="Show numbers instead of bullets."
                value={Boolean(block.ordered)}
                onValueChange={(ordered) => update(index, { ...block, ordered })}
              />
              <ListField
                label="Items"
                values={block.items}
                onChange={(items) => update(index, { ...block, items })}
                addLabel="Add item"
                placeholder="List item"
              />
            </>
          ) : null}
        </Card>
      ))}

      <Button
        title="Add block"
        variant="outline"
        size="md"
        icon={<Plus size={18} color={colors.textPrimary} strokeWidth={2} />}
        iconPosition="left"
        onPress={() => onChange([...blocks, blankBlock('paragraph')])}
      />
    </View>
  );
}

/** Confirms before taking content away from learners. */
export function PublishedSwitch({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <SwitchField
      label="Published"
      description="Published content is visible to learners. Unpublishing keeps their progress."
      value={value}
      onValueChange={(next) => {
        if (next) {
          onChange(true);
          return;
        }
        confirmAction({
          title: 'Unpublish this content?',
          message:
            'Learners will stop seeing it, but existing progress and XP are kept. You can publish it again later.',
          confirmLabel: 'Unpublish',
          destructive: true,
          onConfirm: () => onChange(false),
        });
      }}
    />
  );
}

const styles = StyleSheet.create({
  blocks: { gap: 12 },
  blockCard: { gap: 14 },
  blockHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
});
