import { ChevronRight, Plus } from 'lucide-react-native';
import { useState, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Input, Text } from '@/components/ui';
import {
  hasFieldErrors,
  validateBadge,
  validateChallenge,
  validateExercise,
  validateLesson,
  validateModule,
  validateQuestion,
  validateQuiz,
  type AdminFieldErrors,
} from '@admin/lib/admin-validation';
import { useTheme } from '@/theme';
import type {
  AdminChallengeInput,
  AdminContentItem,
  AdminExerciseInput,
  AdminModuleInput,
  AdminQuestion,
  AdminQuestionInput,
  AdminQuizInput,
} from '@admin/types/admin';
import type { ChallengeAnswerType, ChallengeCategory, ChallengeOption, ChallengePayload, CodeLanguage, Difficulty, LessonBlock, QuestionType } from '@/types';


import { FormSection, ListField, NumberField, Picker, TextArea } from './fields';
import { LessonBlocksEditor, PublishedSwitch } from './lesson-blocks-editor';

export const CHALLENGE_CATEGORIES = [
  { value: 'phishing', label: 'Phishing' },
  { value: 'passwords', label: 'Passwords' },
  { value: 'web', label: 'Web' },
  { value: 'network', label: 'Network' },
  { value: 'forensics', label: 'Forensics' },
  { value: 'social', label: 'Social' },
] as const;

export const DIFFICULTIES = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
] as const;

export const CODE_LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'tsx', label: 'TSX' },
  { value: 'json', label: 'JSON' },
  { value: 'sql', label: 'SQL' },
  { value: 'bash', label: 'Bash' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'css', label: 'CSS' },
  { value: 'html', label: 'HTML' },
  { value: 'text', label: 'Text' },
] as const;

const QUESTION_TYPES = [
  { value: 'multiple_choice', label: 'Multiple choice' },
  { value: 'true_false', label: 'True / false' },
  { value: 'fill_blank', label: 'Fill in the blank' },
  { value: 'code_output', label: 'Code output' },
] as const;

const PAYLOAD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'email', label: 'Email' },
  { value: 'code', label: 'Code' },
  { value: 'logs', label: 'Logs' },
] as const;

const ID_PREFIX: Record<string, string> = {
  module: 'mod',
  lesson: 'les',
  quiz: 'quiz',
  exercise: 'ex',
  challenge: 'chal',
  badge: 'badge',
  question: 'q',
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function autoId(entity: string, slug: string): string {
  const prefix = ID_PREFIX[entity] ?? entity;
  const suffix = slugify(slug);
  return suffix ? `${prefix}-${suffix}` : '';
}

function str(data: Record<string, unknown> | null, key: string, fallback = ''): string {
  const value = data?.[key];
  return typeof value === 'string' ? value : fallback;
}

function num(data: Record<string, unknown> | null, key: string, fallback = 0): number {
  const value = data?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function bool(data: Record<string, unknown> | null, key: string, fallback = false): boolean {
  const value = data?.[key];
  return typeof value === 'boolean' ? value : fallback;
}

function strList(data: Record<string, unknown> | null, key: string): string[] {
  const value = data?.[key];
  return Array.isArray(value) ? value.map((entry) => String(entry)) : [];
}

function toInt(value: string): number {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export type ContentEditorProps = {
  entity: string;
  initial: Record<string, unknown> | null;
  isNew: boolean;
  saving: boolean;
  error: string | null;
  paths: { id: string; title: string }[];
  modules: AdminContentItem[];
  siblings: AdminContentItem[];
  questions: AdminQuestion[];
  onSave: (input: unknown) => void;
  onAddQuestion: () => void;
  onEditQuestion: (questionId: string) => void;
};

type FormProps = ContentEditorProps & {
  onSave: (input: unknown) => void;
};

function FormFooter({
  saving,
  error,
  onPress,
  label,
}: {
  saving: boolean;
  error: string | null;
  onPress: () => void;
  label: string;
}) {
  return (
    <View style={styles.footer}>
      {error ? (
        <Text variant="bodySmall" color="danger">
          {error}
        </Text>
      ) : null}
      <Button title={label} onPress={onPress} loading={saving} />
    </View>
  );
}

function parentOptions(items: AdminContentItem[]) {
  return items.map((item) => ({ value: item.contentId, label: item.title }));
}

function ModuleForm({ initial, isNew, saving, error, paths, siblings, onSave }: FormProps) {
  const [id, setId] = useState(str(initial, 'id'));
  const [idTouched, setIdTouched] = useState(!isNew);
  const [pathId, setPathId] = useState(str(initial, 'pathId'));
  const [slug, setSlug] = useState(str(initial, 'slug'));
  const [title, setTitle] = useState(str(initial, 'title'));
  const [description, setDescription] = useState(str(initial, 'description'));
  const [icon, setIcon] = useState(str(initial, 'icon', 'book-open'));
  const [order, setOrder] = useState(String(num(initial, 'orderIndex', 1)));
  const [xp, setXp] = useState(String(num(initial, 'xpReward', 100)));
  const [published, setPublished] = useState(bool(initial, 'isPublished'));
  const [errors, setErrors] = useState<AdminFieldErrors>({});

  const submit = () => {
    const input: AdminModuleInput = {
      id,
      pathId,
      slug,
      title,
      description,
      icon,
      orderIndex: toInt(order),
      xpReward: toInt(xp),
      published,
    };
    const next = validateModule(input, siblings);
    setErrors(next);
    if (!hasFieldErrors(next)) onSave(input);
  };

  return (
    <View style={styles.form}>
      <FormSection title="Basics">
        <Input
          label="Content ID"
          value={id}
          editable={isNew}
          autoCapitalize="none"
          onChangeText={(value) => {
            setIdTouched(true);
            setId(value);
          }}
          hint={isNew ? 'Unique, cannot change later.' : 'IDs are fixed once created.'}
          error={errors.id}
        />
        <Picker
          label="Path"
          value={pathId || null}
          options={paths.map((path) => ({ value: path.id, label: path.title }))}
          onChange={setPathId}
          error={errors.pathId}
        />
        <Input
          label="Title"
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            if (isNew && !idTouched) setId(autoId('module', value));
          }}
          error={errors.title}
        />
        <Input
          label="Slug"
          value={slug}
          autoCapitalize="none"
          onChangeText={(value) => {
            setSlug(value);
            if (isNew && !idTouched) setId(autoId('module', value));
          }}
          error={errors.slug}
        />
        <TextArea
          label="Description"
          value={description}
          onChangeText={setDescription}
          minHeight={90}
        />
        <Input label="Icon" value={icon} autoCapitalize="none" onChangeText={setIcon} />
      </FormSection>

      <FormSection title="Ordering and rewards">
        <NumberField
          label="Order in path"
          value={order}
          onChangeText={setOrder}
          error={errors.orderIndex}
          hint="Must be unique inside the path."
        />
        <NumberField label="XP reward" value={xp} onChangeText={setXp} error={errors.xpReward} />
      </FormSection>

      <PublishedSwitch value={published} onChange={setPublished} />
      <FormFooter saving={saving} error={error} onPress={submit} label="Save module" />
    </View>
  );
}

function LessonForm({ initial, isNew, saving, error, modules, siblings, onSave }: FormProps) {
  const [id, setId] = useState(str(initial, 'id'));
  const [idTouched, setIdTouched] = useState(!isNew);
  const [moduleId, setModuleId] = useState(str(initial, 'moduleId'));
  const [slug, setSlug] = useState(str(initial, 'slug'));
  const [title, setTitle] = useState(str(initial, 'title'));
  const [summary, setSummary] = useState(str(initial, 'summary'));
  const [order, setOrder] = useState(String(num(initial, 'orderIndex', 1)));
  const [minutes, setMinutes] = useState(String(num(initial, 'estimatedMinutes', 5)));
  const [xp, setXp] = useState(String(num(initial, 'xpReward', 40)));
  const [blocks, setBlocks] = useState<LessonBlock[]>(
    Array.isArray(initial?.content) ? (initial.content as LessonBlock[]) : [],
  );
  const [published, setPublished] = useState(bool(initial, 'isPublished'));
  const [errors, setErrors] = useState<AdminFieldErrors>({});

  const submit = () => {
    const input = {
      id,
      moduleId,
      slug,
      title,
      summary,
      content: blocks,
      orderIndex: toInt(order),
      estimatedMinutes: toInt(minutes),
      xpReward: toInt(xp),
      published,
    };
    const next = validateLesson(input, siblings);
    setErrors(next);
    if (!hasFieldErrors(next)) onSave(input);
  };

  return (
    <View style={styles.form}>
      <FormSection title="Basics">
        <Input
          label="Content ID"
          value={id}
          editable={isNew}
          autoCapitalize="none"
          onChangeText={(value) => {
            setIdTouched(true);
            setId(value);
          }}
          error={errors.id}
        />
        <Picker
          label="Module"
          value={moduleId || null}
          options={parentOptions(modules)}
          onChange={setModuleId}
          error={errors.moduleId}
        />
        <Input
          label="Title"
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            if (isNew && !idTouched) setId(autoId('lesson', value));
          }}
          error={errors.title}
        />
        <Input
          label="Slug"
          value={slug}
          autoCapitalize="none"
          onChangeText={(value) => {
            setSlug(value);
            if (isNew && !idTouched) setId(autoId('lesson', value));
          }}
          error={errors.slug}
        />
        <TextArea
          label="Summary"
          value={summary}
          onChangeText={setSummary}
          minHeight={70}
          hint="One or two lines shown in the lesson list."
        />
      </FormSection>

      <FormSection
        title="Lesson content"
        description="Blocks render top to bottom. Existing learner progress is untouched by edits.">
        <LessonBlocksEditor blocks={blocks} onChange={setBlocks} />
      </FormSection>

      <FormSection title="Ordering and rewards">
        <NumberField
          label="Order in module"
          value={order}
          onChangeText={setOrder}
          error={errors.orderIndex}
          hint="Must be unique inside the module."
        />
        <NumberField
          label="Estimated minutes"
          value={minutes}
          onChangeText={setMinutes}
          error={errors.estimatedMinutes}
        />
        <NumberField label="XP reward" value={xp} onChangeText={setXp} error={errors.xpReward} />
      </FormSection>

      <PublishedSwitch value={published} onChange={setPublished} />
      <FormFooter saving={saving} error={error} onPress={submit} label="Save lesson" />
    </View>
  );
}

function QuizForm({
  initial,
  isNew,
  saving,
  error,
  paths,
  modules,
  questions,
  onSave,
  onAddQuestion,
  onEditQuestion,
}: FormProps) {
  const { colors } = useTheme();
  const [id, setId] = useState(str(initial, 'id'));
  const [idTouched, setIdTouched] = useState(!isNew);
  const [kind, setKind] = useState<'module' | 'path'>(str(initial, 'kind') === 'path' ? 'path' : 'module');
  const [moduleId, setModuleId] = useState(str(initial, 'moduleId'));
  const [pathId, setPathId] = useState(str(initial, 'pathId'));
  const [slug, setSlug] = useState(str(initial, 'slug'));
  const [title, setTitle] = useState(str(initial, 'title'));
  const [description, setDescription] = useState(str(initial, 'description'));
  const [timeLimit, setTimeLimit] = useState(
    initial?.timeLimitSeconds === null || initial?.timeLimitSeconds === undefined
      ? ''
      : String(num(initial, 'timeLimitSeconds')),
  );
  const [passScore, setPassScore] = useState(String(num(initial, 'passScore', 70)));
  const [xp, setXp] = useState(String(num(initial, 'xpReward', 100)));
  const [published, setPublished] = useState(bool(initial, 'isPublished'));
  const [errors, setErrors] = useState<AdminFieldErrors>({});

  const submit = () => {
    const input: AdminQuizInput = {
      id,
      moduleId: kind === 'module' ? moduleId : null,
      pathId: kind === 'path' ? pathId : null,
      slug,
      title,
      description,
      kind,
      timeLimitSeconds: timeLimit.trim() ? toInt(timeLimit) : null,
      passScore: toInt(passScore),
      xpReward: toInt(xp),
      published,
    };
    const next = validateQuiz(input, questions.length);
    setErrors(next);
    if (!hasFieldErrors(next)) onSave(input);
  };

  return (
    <View style={styles.form}>
      <FormSection title="Basics">
        <Input
          label="Content ID"
          value={id}
          editable={isNew}
          autoCapitalize="none"
          onChangeText={(value) => {
            setIdTouched(true);
            setId(value);
          }}
          error={errors.id}
        />
        <Picker
          label="Quiz type"
          value={kind}
          options={[
            { value: 'module', label: 'Module quiz' },
            { value: 'path', label: 'Path quiz' },
          ]}
          onChange={setKind}
        />
        {kind === 'module' ? (
          <Picker
            label="Module"
            value={moduleId || null}
            options={parentOptions(modules)}
            onChange={setModuleId}
            error={errors.moduleId}
          />
        ) : (
          <Picker
            label="Path"
            value={pathId || null}
            options={paths.map((path) => ({ value: path.id, label: path.title }))}
            onChange={setPathId}
            error={errors.pathId}
          />
        )}
        <Input
          label="Title"
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            if (isNew && !idTouched) setId(autoId('quiz', value));
          }}
          error={errors.title}
        />
        <Input
          label="Slug"
          value={slug}
          autoCapitalize="none"
          onChangeText={(value) => {
            setSlug(value);
            if (isNew && !idTouched) setId(autoId('quiz', value));
          }}
          error={errors.slug}
        />
        <TextArea
          label="Description"
          value={description}
          onChangeText={setDescription}
          minHeight={80}
        />
      </FormSection>

      <FormSection title="Rules">
        <NumberField
          label="Time limit (seconds)"
          value={timeLimit}
          onChangeText={setTimeLimit}
          placeholder="No limit"
          hint="Leave blank for an untimed quiz."
          error={errors.timeLimitSeconds}
        />
        <NumberField
          label="Pass score (%)"
          value={passScore}
          onChangeText={setPassScore}
          error={errors.passScore}
        />
        <NumberField label="XP reward" value={xp} onChangeText={setXp} error={errors.xpReward} />
      </FormSection>

      <FormSection
        title={`Questions (${questions.length})`}
        description={
          isNew
            ? 'Save the quiz first, then add questions.'
            : 'Answers are only visible here, never to learners.'
        }>
        {questions.length > 0 ? (
          <Card padded={false} style={styles.list}>
            {questions.map((question, index) => (
              <View key={question.id}>
                {index > 0 ? (
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit question: ${question.prompt}`}
                  onPress={() => onEditQuestion(question.id)}
                  style={styles.questionRow}>
                  <View style={styles.questionCopy}>
                    <Text variant="bodySmallMedium" numberOfLines={2}>
                      {question.prompt}
                    </Text>
                    <Text variant="caption" color="textTertiary">
                      {question.type.replace('_', ' ')} · {question.points} pts
                    </Text>
                  </View>
                  <ChevronRight size={18} color={colors.textTertiary} strokeWidth={1.8} />
                </Pressable>
              </View>
            ))}
          </Card>
        ) : null}
        <Button
          title="Add question"
          variant="outline"
          size="md"
          disabled={isNew}
          icon={<Plus size={18} color={colors.textPrimary} strokeWidth={2} />}
          iconPosition="left"
          onPress={onAddQuestion}
        />
        {errors.published ? (
          <Text variant="caption" color="danger">
            {errors.published}
          </Text>
        ) : null}
      </FormSection>

      <PublishedSwitch value={published} onChange={setPublished} />
      <FormFooter saving={saving} error={error} onPress={submit} label="Save quiz" />
    </View>
  );
}

function ExerciseForm({ initial, isNew, saving, error, modules, onSave }: FormProps) {
  const [id, setId] = useState(str(initial, 'id'));
  const [idTouched, setIdTouched] = useState(!isNew);
  const [moduleId, setModuleId] = useState(str(initial, 'moduleId'));
  const [slug, setSlug] = useState(str(initial, 'slug'));
  const [title, setTitle] = useState(str(initial, 'title'));
  const [language, setLanguage] = useState<CodeLanguage>(
    (str(initial, 'language', 'javascript') as CodeLanguage) || 'javascript',
  );
  const [prompt, setPrompt] = useState(str(initial, 'prompt'));
  const [starterCode, setStarterCode] = useState(str(initial, 'starterCode'));
  const [hints, setHints] = useState<string[]>(strList(initial, 'hints'));
  const [xp, setXp] = useState(String(num(initial, 'xpReward', 60)));
  const [published, setPublished] = useState(bool(initial, 'isPublished'));
  const [errors, setErrors] = useState<AdminFieldErrors>({});

  const submit = () => {
    const input: AdminExerciseInput = {
      id,
      moduleId,
      slug,
      title,
      language,
      prompt,
      starterCode,
      hints: hints.map((hint) => hint.trim()).filter(Boolean),
      xpReward: toInt(xp),
      published,
    };
    const next = validateExercise(input);
    setErrors(next);
    if (!hasFieldErrors(next)) onSave(input);
  };

  return (
    <View style={styles.form}>
      <FormSection title="Basics">
        <Input
          label="Content ID"
          value={id}
          editable={isNew}
          autoCapitalize="none"
          onChangeText={(value) => {
            setIdTouched(true);
            setId(value);
          }}
          error={errors.id}
        />
        <Picker
          label="Module"
          value={moduleId || null}
          options={parentOptions(modules)}
          onChange={setModuleId}
          error={errors.moduleId}
        />
        <Input
          label="Title"
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            if (isNew && !idTouched) setId(autoId('exercise', value));
          }}
          error={errors.title}
        />
        <Input
          label="Slug"
          value={slug}
          autoCapitalize="none"
          onChangeText={(value) => {
            setSlug(value);
            if (isNew && !idTouched) setId(autoId('exercise', value));
          }}
          error={errors.slug}
        />
        <Picker
          label="Language"
          value={language}
          options={CODE_LANGUAGES.map((option) => ({ ...option }))}
          onChange={setLanguage}
        />
        <TextArea
          label="Prompt"
          value={prompt}
          onChangeText={setPrompt}
          minHeight={110}
          error={errors.prompt}
        />
        <TextArea
          label="Starter code"
          value={starterCode}
          onChangeText={setStarterCode}
          monospace
          autoCapitalize="none"
          minHeight={120}
        />
      </FormSection>

      <FormSection
        title="Hints"
        description="Shown one at a time on the exercise screen.">
        <ListField
          label="Hint list"
          values={hints}
          onChange={setHints}
          addLabel="Add hint"
          placeholder="Try checking the sender domain."
        />
      </FormSection>

      <FormSection title="Reward">
        <NumberField label="XP reward" value={xp} onChangeText={setXp} error={errors.xpReward} />
        <Text variant="caption" color="textSecondary">
          Exercise checks are preserved from the existing exercise; new exercises accept any
          non-empty solution until a validator is added.
        </Text>
      </FormSection>

      <PublishedSwitch value={published} onChange={setPublished} />
      <FormFooter saving={saving} error={error} onPress={submit} label="Save exercise" />
    </View>
  );
}

function blankPayload(type: 'text' | 'email' | 'code' | 'logs'): ChallengePayload {
  switch (type) {
    case 'email':
      return { type: 'email', from: '', subject: '', body: '' };
    case 'code':
      return { type: 'code', language: 'javascript', code: '' };
    case 'logs':
      return { type: 'logs', lines: [''] };
    default:
      return { type: 'text', content: '' };
  }
}

const CHALLENGE_ANSWER_TYPES = [
  { value: 'multiple_choice', label: 'Multiple choice' },
  { value: 'true_false', label: 'True / false' },
  { value: 'identification', label: 'Identification' },
] as const;

function initialOptions(initial: Record<string, unknown> | undefined): ChallengeOption[] {
  const value = initial?.options;
  if (!Array.isArray(value)) return [];
  return value
    .filter((option): option is Record<string, unknown> => Boolean(option && typeof option === 'object'))
    .map((option) => ({
      id: String(option.id ?? ''),
      label: String(option.label ?? ''),
    }));
}

function ChallengeForm({ initial, isNew, saving, error, onSave }: FormProps) {
  const [id, setId] = useState(str(initial, 'id'));
  const [idTouched, setIdTouched] = useState(!isNew);
  const [slug, setSlug] = useState(str(initial, 'slug'));
  const [title, setTitle] = useState(str(initial, 'title'));
  const [category, setCategory] = useState<ChallengeCategory>(
    (str(initial, 'category', 'phishing') as ChallengeCategory) || 'phishing',
  );
  const [difficulty, setDifficulty] = useState<Difficulty>(
    (str(initial, 'difficulty', 'beginner') as Difficulty) || 'beginner',
  );
  const [points, setPoints] = useState(String(num(initial, 'points', 100)));
  const [prompt, setPrompt] = useState(str(initial, 'prompt'));
  const [payload, setPayload] = useState<ChallengePayload>(() => {
    const value = initial?.payload as ChallengePayload | undefined;
    return value && typeof value === 'object' ? value : blankPayload('text');
  });
  const [answerType, setAnswerType] = useState<ChallengeAnswerType>(
    (str(initial, 'answerType', 'identification') as ChallengeAnswerType) || 'identification',
  );
  const [options, setOptions] = useState<ChallengeOption[]>(() => initialOptions(initial ?? undefined));
  const [correctOptionId, setCorrectOptionId] = useState(str(initial, 'correctOptionId'));
  const [flag, setFlag] = useState('');
  const [acceptedFlags, setAcceptedFlags] = useState<string[]>(
    strList(initial, 'acceptedFlags'),
  );
  const [explanation, setExplanation] = useState(str(initial, 'explanation'));
  const [minutes, setMinutes] = useState(String(num(initial, 'estimatedMinutes', 3)));
  const [published, setPublished] = useState(bool(initial, 'isPublished'));
  const [errors, setErrors] = useState<AdminFieldErrors>({});

  const cleanText = (value: string) => value.trim();

  function cleanId(value: string): string {
    return value.trim().replace(/[^a-z0-9-_]/g, '').toLowerCase();
  }

  function suggestIdFromTitle(title: string): string {
    return cleanId(title);
  }

  // Auto-suggest a clean ID from the title (new records only)
  useEffect(() => {
    if (isNew && !idTouched) {
      const suggested = suggestIdFromTitle(title);
      if (suggested && suggested !== id) setId(suggested);
    }
  }, [title, isNew, idTouched]);

  const submit = () => {
    const input: AdminChallengeInput = {
      id: cleanText(id),
      slug: cleanText(slug),
      title: cleanText(title),
      category,
      difficulty,
      points: toInt(points),
      prompt: cleanText(prompt),
      payload,
      answerType,
      options: options.map((option) => ({
        id: cleanText(option.id),
        label: cleanText(option.label),
      })),
      correctOptionId: cleanText(correctOptionId),
      flag: cleanText(flag),
      acceptedFlags: acceptedFlags.map((entry) => cleanText(entry)).filter(Boolean),
      explanation: cleanText(explanation),
      estimatedMinutes: toInt(minutes),
      published,
    };
    // Reject IDs/slugs with whitespace or characters outside [a-z0-9-_]
    const idPattern = /^[a-z0-9-_]+$/;
    if (!idPattern.test(input.id)) {
      setErrors({ id: 'ID must contain only lowercase letters, numbers, hyphens, or underscores, with no leading/trailing spaces.' });
      return;
    }
    if (input.slug && !idPattern.test(input.slug)) {
      setErrors({ slug: 'Slug must contain only lowercase letters, numbers, hyphens, or underscores.' });
      return;
    }
    const next = validateChallenge(input, isNew);
    setErrors(next);
    if (!hasFieldErrors(next)) onSave(input);
  };

  return (
    <View style={styles.form}>
      <FormSection title="Basics">
        <Input
          label="Content ID"
          value={id}
          editable={isNew}
          autoCapitalize="none"
          onChangeText={(value) => {
            setIdTouched(true);
            setId(value);
          }}
          error={errors.id}
        />
        <Input
          label="Title"
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            if (isNew && !idTouched) setId(autoId('challenge', value));
          }}
          error={errors.title}
        />
        <Input
          label="Slug"
          value={slug}
          autoCapitalize="none"
          onChangeText={(value) => {
            setSlug(value);
            if (isNew && !idTouched) setId(autoId('challenge', value));
          }}
          error={errors.slug}
        />
        <Picker
          label="Category"
          value={category}
          options={CHALLENGE_CATEGORIES.map((option) => ({ ...option }))}
          onChange={setCategory}
        />
        <Picker
          label="Difficulty"
          value={difficulty}
          options={DIFFICULTIES.map((option) => ({ ...option }))}
          onChange={setDifficulty}
        />
        <NumberField label="Points" value={points} onChangeText={setPoints} error={errors.points} />
        <NumberField
          label="Estimated minutes"
          value={minutes}
          onChangeText={setMinutes}
          error={errors.estimatedMinutes}
        />
        <TextArea
          label="Prompt"
          value={prompt}
          onChangeText={setPrompt}
          minHeight={90}
          error={errors.prompt}
        />
      </FormSection>

      <FormSection title="Evidence payload">
        <Picker
          label="Payload type"
          value={payload.type}
          options={PAYLOAD_TYPES.map((option) => ({ ...option }))}
          onChange={(type) => setPayload(blankPayload(type as typeof payload.type))}
        />
        {payload.type === 'text' ? (
          <TextArea
            label="Text"
            value={payload.content}
            onChangeText={(content) => setPayload({ type: 'text', content })}
            minHeight={110}
          />
        ) : null}
        {payload.type === 'email' ? (
          <>
            <Input
              label="From"
              value={payload.from}
              autoCapitalize="none"
              onChangeText={(from) => setPayload({ ...payload, from })}
            />
            <Input
              label="Subject"
              value={payload.subject}
              onChangeText={(subject) => setPayload({ ...payload, subject })}
            />
            <TextArea
              label="Body"
              value={payload.body}
              onChangeText={(body) => setPayload({ ...payload, body })}
              minHeight={130}
            />
          </>
        ) : null}
        {payload.type === 'code' ? (
          <>
            <Picker
              label="Language"
              value={payload.language}
              options={CODE_LANGUAGES.map((option) => ({ ...option }))}
              onChange={(language) => setPayload({ ...payload, language })}
            />
            <TextArea
              label="Code"
              value={payload.code}
              onChangeText={(code) => setPayload({ ...payload, code })}
              monospace
              autoCapitalize="none"
              minHeight={130}
            />
          </>
        ) : null}
        {payload.type === 'logs' ? (
          <ListField
            label="Log lines"
            values={payload.lines}
            onChange={(lines) => setPayload({ type: 'logs', lines })}
            addLabel="Add line"
            placeholder="2026-01-01 09:14:22 GET /login 200"
            monospace
          />
        ) : null}
      </FormSection>

      <FormSection
        title="Answer"
        description="The correct option id stays server-side; learners only see public option labels.">
        <Picker
          label="Answer type"
          value={answerType}
          options={CHALLENGE_ANSWER_TYPES.map((option) => ({ ...option }))}
          onChange={(type) => {
            setAnswerType(type);
            setCorrectOptionId('');
            setOptions(
              type === 'true_false'
                ? [
                    { id: 'tf-true', label: 'True' },
                    { id: 'tf-false', label: 'False' },
                  ]
                : type === 'identification'
                  ? []
                  : options,
            );
          }}
        />

        {answerType === 'identification' ? (
          <>
            <Input
              label={isNew ? 'Flag' : 'New flag (optional)'}
              accessibilityLabel={isNew ? 'Flag' : 'New flag (optional)'}
              value={flag}
              autoCapitalize="none"
              onChangeText={setFlag}
              placeholder={isNew ? 'e.g. acme-invoices.co' : 'Leave blank to keep the current flag'}
              error={errors.flag}
            />
            <ListField
              label="Accepted flag variants"
              values={acceptedFlags}
              onChange={setAcceptedFlags}
              addLabel="Add variant"
              placeholder="e.g. https://acme-invoices.co"
              hint="Each variant is hashed separately. Case and extra spaces are ignored."
            />
          </>
        ) : (
          <>
            {options.map((option, index) => (
              <View key={index} style={styles.optionEditorRow}>
                <Input
                  label={`Option ${index + 1} id`}
                  accessibilityLabel={`Option ${index + 1} id`}
                  value={option.id}
                  autoCapitalize="none"
                  onChangeText={(value) =>
                    setOptions((current) =>
                      current.map((entry, position) =>
                        position === index ? { ...entry, id: value } : entry,
                      ),
                    )
                  }
                />
                <Input
                  label={`Option ${index + 1} label`}
                  accessibilityLabel={`Option ${index + 1} label`}
                  value={option.label}
                  onChangeText={(value) =>
                    setOptions((current) =>
                      current.map((entry, position) =>
                        position === index ? { ...entry, label: value } : entry,
                      ),
                    )
                  }
                />
                <Button
                  title="Remove"
                  variant="ghost"
                  size="sm"
                  fullWidth={false}
                  onPress={() => setOptions((current) => current.filter((_, position) => position !== index))}
                />
              </View>
            ))}
            {answerType === 'multiple_choice' ? (
              <Button
                title="Add option"
                variant="outline"
                size="md"
                fullWidth={false}
                onPress={() => setOptions((current) => [...current, { id: '', label: '' }])}
              />
            ) : null}
            {errors.options ? (
              <Text variant="caption" color="danger">
                {errors.options}
              </Text>
            ) : null}
            <Picker
              label="Correct option"
              value={correctOptionId || null}
              options={options
                .filter((option) => option.id.trim())
                .map((option) => ({
                  value: option.id.trim(),
                  label: `${option.id.trim()} — ${option.label.trim() || 'Unlabelled'}`,
                }))}
              onChange={setCorrectOptionId}
              error={errors.correctOptionId}
              hint="This id is used only by the server when grading."
            />
          </>
        )}

        <TextArea
          label="Explanation"
          value={explanation}
          onChangeText={setExplanation}
          minHeight={90}
          hint="Only shown after a learner solves the challenge."
        />
      </FormSection>

      <PublishedSwitch value={published} onChange={setPublished} />
      <FormFooter saving={saving} error={error} onPress={submit} label="Save challenge" />
    </View>
  );
}

function BadgeForm({ initial, isNew, saving, error, onSave }: FormProps) {
  const [id, setId] = useState(str(initial, 'id'));
  const [idTouched, setIdTouched] = useState(!isNew);
  const [slug, setSlug] = useState(str(initial, 'slug'));
  const [title, setTitle] = useState(str(initial, 'title'));
  const [description, setDescription] = useState(str(initial, 'description'));
  const [icon, setIcon] = useState(str(initial, 'icon', 'award'));
  const [published, setPublished] = useState(bool(initial, 'isPublished'));
  const [errors, setErrors] = useState<AdminFieldErrors>({});

  const submit = () => {
    const input = { id, slug, title, description, icon, published };
    const next = validateBadge(input);
    setErrors(next);
    if (!hasFieldErrors(next)) onSave(input);
  };

  return (
    <View style={styles.form}>
      <FormSection title="Basics">
        <Input
          label="Content ID"
          value={id}
          editable={isNew}
          autoCapitalize="none"
          onChangeText={(value) => {
            setIdTouched(true);
            setId(value);
          }}
          error={errors.id}
        />
        <Input
          label="Title"
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            if (isNew && !idTouched) setId(autoId('badge', value));
          }}
          error={errors.title}
        />
        <Input
          label="Slug"
          value={slug}
          autoCapitalize="none"
          onChangeText={(value) => {
            setSlug(value);
            if (isNew && !idTouched) setId(autoId('badge', value));
          }}
          error={errors.slug}
        />
        <TextArea
          label="Description"
          value={description}
          onChangeText={setDescription}
          minHeight={80}
        />
        <Input label="Icon" value={icon} autoCapitalize="none" onChangeText={setIcon} />
      </FormSection>

      <PublishedSwitch value={published} onChange={setPublished} />
      <FormFooter saving={saving} error={error} onPress={submit} label="Save badge" />
    </View>
  );
}

export function ContentEditor(props: ContentEditorProps) {
  switch (props.entity) {
    case 'module':
      return <ModuleForm {...props} />;
    case 'lesson':
      return <LessonForm {...props} />;
    case 'quiz':
      return <QuizForm {...props} />;
    case 'exercise':
      return <ExerciseForm {...props} />;
    case 'challenge':
      return <ChallengeForm {...props} />;
    case 'badge':
      return <BadgeForm {...props} />;
    default:
      return (
        <Text variant="body" color="textSecondary">
          Unknown content type.
        </Text>
      );
  }
}

export function QuestionEditor({
  quizId,
  initial,
  isNew,
  saving,
  error,
  onSave,
}: {
  quizId: string;
  initial: AdminQuestion | null;
  isNew: boolean;
  saving: boolean;
  error: string | null;
  onSave: (input: AdminQuestionInput) => void;
}) {
  const [id, setId] = useState(initial?.id ?? '');
  const [idTouched, setIdTouched] = useState(!isNew);
  const [type, setType] = useState<QuestionType>(initial?.type ?? 'multiple_choice');
  const [prompt, setPrompt] = useState(initial?.prompt ?? '');
  const [codeSnippet, setCodeSnippet] = useState(initial?.codeSnippet ?? '');
  const [options, setOptions] = useState<string[]>(initial?.options ?? ['', '']);
  const [points, setPoints] = useState(String(initial?.points ?? 10));
  const [correctAnswer, setCorrectAnswer] = useState(
    typeof initial?.correctAnswer === 'string' ? initial.correctAnswer : '',
  );
  const [trueFalse, setTrueFalse] = useState<'true' | 'false'>(
    initial?.correctAnswer === true ? 'true' : 'false',
  );
  const [acceptedAnswers, setAcceptedAnswers] = useState<string[]>(
    initial?.acceptedAnswers ?? [],
  );
  const [explanation, setExplanation] = useState(initial?.explanation ?? '');
  const [errors, setErrors] = useState<AdminFieldErrors>({});

  const submit = () => {
    const input: AdminQuestionInput = {
      id,
      quizId,
      type,
      prompt,
      codeSnippet: codeSnippet.trim() ? codeSnippet : null,
      options:
        type === 'multiple_choice' ? options.map((option) => option.trim()).filter(Boolean) : null,
      points: toInt(points),
      correctAnswer:
        type === 'true_false'
          ? trueFalse === 'true'
          : type === 'multiple_choice'
            ? correctAnswer
            : correctAnswer.trim() || null,
      acceptedAnswers:
        type === 'multiple_choice' || type === 'true_false'
          ? null
          : acceptedAnswers.map((answer) => answer.trim()).filter(Boolean),
      explanation,
    };
    const next = validateQuestion(input);
    setErrors(next);
    if (!hasFieldErrors(next)) onSave(input);
  };

  return (
    <View style={styles.form}>
      <FormSection title="Question">
        <Input
          label="Question ID"
          value={id}
          editable={isNew}
          autoCapitalize="none"
          onChangeText={(value) => {
            setIdTouched(true);
            setId(value);
          }}
          error={errors.id}
        />
        <Picker
          label="Type"
          value={type}
          options={QUESTION_TYPES.map((option) => ({ ...option }))}
          onChange={(next) => {
            setType(next);
            setErrors({});
          }}
        />
        <TextArea
          label="Prompt"
          value={prompt}
          onChangeText={(value) => {
            setPrompt(value);
            if (isNew && !idTouched) setId(autoId('question', value));
          }}
          minHeight={90}
          error={errors.prompt}
        />
        <TextArea
          label="Code snippet (optional)"
          value={codeSnippet}
          onChangeText={setCodeSnippet}
          monospace
          autoCapitalize="none"
          minHeight={90}
        />
        <NumberField label="Points" value={points} onChangeText={setPoints} error={errors.points} />
      </FormSection>

      <FormSection title="Answer">
        {type === 'multiple_choice' ? (
          <>
            <ListField
              label="Options"
              values={options}
              onChange={setOptions}
              addLabel="Add option"
              placeholder="Option text"
              error={errors.options}
            />
            <Picker
              label="Correct option"
              value={correctAnswer || null}
              options={options
                .map((option) => option.trim())
                .filter(Boolean)
                .map((option) => ({ value: option, label: option }))}
              onChange={setCorrectAnswer}
              error={errors.correctAnswer}
            />
          </>
        ) : null}

        {type === 'true_false' ? (
          <Picker
            label="Correct answer"
            value={trueFalse}
            options={[
              { value: 'true', label: 'True' },
              { value: 'false', label: 'False' },
            ]}
            onChange={setTrueFalse}
            error={errors.correctAnswer}
          />
        ) : null}

        {type === 'fill_blank' || type === 'code_output' ? (
          <>
            <Input
              label="Correct answer"
              value={correctAnswer}
              autoCapitalize="none"
              onChangeText={setCorrectAnswer}
              error={errors.correctAnswer}
            />
            <ListField
              label="Accepted answers"
              values={acceptedAnswers}
              onChange={setAcceptedAnswers}
              addLabel="Add accepted answer"
              placeholder="Alternate wording"
            />
          </>
        ) : null}

        <TextArea
          label="Explanation"
          value={explanation}
          onChangeText={setExplanation}
          minHeight={80}
          hint="Shown after the quiz is scored."
        />
      </FormSection>

      <FormFooter saving={saving} error={error} onPress={submit} label="Save question" />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 20 },
  optionEditorRow: { gap: 8, paddingVertical: 8 },
  footer: { gap: 12 },
  list: { overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  questionCopy: { flex: 1, gap: 2 },
});
