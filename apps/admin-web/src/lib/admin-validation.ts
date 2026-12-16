import type {
  AdminChallengeInput,
  AdminContentItem,
  AdminExerciseInput,
  AdminModuleInput,
  AdminQuestionInput,
  AdminQuizInput,
} from '@admin/types/admin';


/**
 * Client-side validation for the admin editors.
 *
 * The server (SQL RPC) is the source of truth and re-checks all of this; these
 * helpers only give the editor fast, field-level messages so an admin does not
 * need a round trip to learn that a title is empty or an order slot is taken.
 */
export type AdminFieldErrors = Record<string, string>;

export function hasFieldErrors(errors: AdminFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

function required(value: string | null | undefined): boolean {
  return Boolean(value && value.trim());
}

function positiveInt(value: number): boolean {
  return Number.isInteger(value) && value >= 1;
}

/**
 * `order_index` must be unique inside its parent (lessons in a module, modules
 * in a path). The content model has no prerequisite graph, so this is the only
 * ordering rule to enforce.
 */
function orderError(
  orderIndex: number,
  parentKey: 'moduleId' | 'pathId',
  parentId: string,
  id: string,
  siblings: AdminContentItem[],
): string | undefined {
  if (!positiveInt(orderIndex)) return 'Order must be a positive whole number.';
  const clash = siblings.some((item) => {
    if (item.contentId === id) return false;
    const data = item.jsonbData;
    return (
      String(data[parentKey] ?? '') === parentId && Number(data.orderIndex ?? 0) === orderIndex
    );
  });
  return clash ? `Another item already uses order ${orderIndex} here.` : undefined;
}

export function validateModule(
  input: AdminModuleInput,
  siblings: AdminContentItem[] = [],
): AdminFieldErrors {
  const errors: AdminFieldErrors = {};
  if (!required(input.id)) errors.id = 'Module id is required.';
  if (!required(input.pathId)) errors.pathId = 'Choose a path.';
  if (!required(input.slug)) errors.slug = 'Slug is required.';
  if (!required(input.title)) errors.title = 'Title is required.';
  if (input.xpReward < 0) errors.xpReward = 'XP reward cannot be negative.';
  const order = orderError(input.orderIndex, 'pathId', input.pathId, input.id, siblings);
  if (order) errors.orderIndex = order;
  return errors;
}

export function validateLesson(
  input: { id: string; moduleId: string; slug: string; title: string; orderIndex: number; estimatedMinutes: number; xpReward: number },
  siblings: AdminContentItem[] = [],
): AdminFieldErrors {
  const errors: AdminFieldErrors = {};
  if (!required(input.id)) errors.id = 'Lesson id is required.';
  if (!required(input.moduleId)) errors.moduleId = 'Choose a module.';
  if (!required(input.slug)) errors.slug = 'Slug is required.';
  if (!required(input.title)) errors.title = 'Title is required.';
  if (!positiveInt(input.estimatedMinutes)) {
    errors.estimatedMinutes = 'Estimated minutes must be at least 1.';
  }
  if (input.xpReward < 0) errors.xpReward = 'XP reward cannot be negative.';
  const order = orderError(input.orderIndex, 'moduleId', input.moduleId, input.id, siblings);
  if (order) errors.orderIndex = order;
  return errors;
}

export function validateQuiz(
  input: AdminQuizInput,
  questionCount: number,
): AdminFieldErrors {
  const errors: AdminFieldErrors = {};
  if (!required(input.id)) errors.id = 'Quiz id is required.';
  if (!required(input.slug)) errors.slug = 'Slug is required.';
  if (!required(input.title)) errors.title = 'Title is required.';
  if (input.kind === 'module' && !required(input.moduleId)) errors.moduleId = 'Choose a module.';
  if (input.kind === 'path' && !required(input.pathId)) errors.pathId = 'Choose a path.';
  if (input.timeLimitSeconds !== null && !positiveInt(input.timeLimitSeconds)) {
    errors.timeLimitSeconds = 'Time limit must be a positive number of seconds.';
  }
  if (input.passScore < 0 || input.passScore > 100) {
    errors.passScore = 'Pass score must be between 0 and 100.';
  }
  if (input.xpReward < 0) errors.xpReward = 'XP reward cannot be negative.';
  if (input.published && questionCount < 1) {
    errors.published = 'Add at least one question before publishing.';
  }
  return errors;
}

/** Mirrors the server answer rules so a bad answer never reaches the database. */
export function validateQuestion(input: AdminQuestionInput): AdminFieldErrors {
  const errors: AdminFieldErrors = {};
  if (!required(input.id)) errors.id = 'Question id is required.';
  if (!required(input.quizId)) errors.quizId = 'Question quiz is required.';
  if (!required(input.prompt)) errors.prompt = 'Question prompt is required.';
  if (!positiveInt(input.points)) errors.points = 'Points must be at least 1.';

  const options = (input.options ?? []).map((option) => option.trim());
  if (input.type === 'multiple_choice') {
    if (options.filter(Boolean).length < 2) {
      errors.options = 'Add at least two options.';
    } else if (options.some((option) => !option)) {
      errors.options = 'Options cannot be blank.';
    } else if (typeof input.correctAnswer !== 'string' || !options.includes(input.correctAnswer)) {
      errors.correctAnswer = 'Choose one of the options as the correct answer.';
    }
  } else if (input.type === 'true_false') {
    if (typeof input.correctAnswer !== 'boolean') {
      errors.correctAnswer = 'Choose True or False.';
    }
  } else {
    const accepted = (input.acceptedAnswers ?? []).map((answer) => answer.trim()).filter(Boolean);
    if (!required(typeof input.correctAnswer === 'string' ? input.correctAnswer : '') && accepted.length === 0) {
      errors.correctAnswer = 'Add a correct answer or at least one accepted answer.';
    }
  }
  return errors;
}

export function validateExercise(input: AdminExerciseInput): AdminFieldErrors {
  const errors: AdminFieldErrors = {};
  if (!required(input.id)) errors.id = 'Exercise id is required.';
  if (!required(input.moduleId)) errors.moduleId = 'Choose a module.';
  if (!required(input.slug)) errors.slug = 'Slug is required.';
  if (!required(input.title)) errors.title = 'Title is required.';
  if (!required(input.prompt)) errors.prompt = 'Exercise prompt is required.';
  if (input.xpReward < 0) errors.xpReward = 'XP reward cannot be negative.';
  return errors;
}

export function validateChallenge(
  input: AdminChallengeInput,
  isNew: boolean,
): AdminFieldErrors {
  const errors: AdminFieldErrors = {};
  if (!required(input.id)) errors.id = 'Challenge id is required.';
  if (!required(input.slug)) errors.slug = 'Slug is required.';
  if (!required(input.title)) errors.title = 'Title is required.';
  if (!required(input.prompt)) errors.prompt = 'Challenge prompt is required.';
  if (!positiveInt(input.estimatedMinutes)) {
    errors.estimatedMinutes = 'Estimated minutes must be at least 1.';
  }
  if (input.points < 0) errors.points = 'Challenge points cannot be negative.';

  const answerType = input.answerType ?? 'identification';
  const options = input.options ?? [];
  const correctOptionId = (input.correctOptionId ?? '').trim();
  const ids = options.map((option) => option.id.trim());

  if (answerType === 'identification') {
    // A new challenge needs a typed answer. On edit a blank field means "keep
    // the existing hash", which the server also honours.
    if (isNew && !required(input.flag)) {
      errors.flag = 'Add at least one accepted flag.';
    }
    return errors;
  }

  if (options.length < 2) {
    errors.options = 'Add at least two options.';
  } else if (new Set(ids).size !== ids.length || ids.some((id) => !id)) {
    errors.options = 'Every option needs a unique id.';
  } else if (options.some((option) => !required(option.label))) {
    errors.options = 'Every option needs a label.';
  }

  if (answerType === 'true_false') {
    const validPair = ids.length === 2 && ids.includes('tf-true') && ids.includes('tf-false');
    if (!validPair) errors.options = 'Use tf-true and tf-false option ids.';
  }

  if (!ids.includes(correctOptionId)) {
    errors.correctOptionId = 'Choose one of the listed option ids.';
  }
  return errors;
}

export function validateBadge(input: {
  id: string;
  slug: string;
  title: string;
}): AdminFieldErrors {
  const errors: AdminFieldErrors = {};
  if (!required(input.id)) errors.id = 'Badge id is required.';
  if (!required(input.slug)) errors.slug = 'Slug is required.';
  if (!required(input.title)) errors.title = 'Title is required.';
  return errors;
}
