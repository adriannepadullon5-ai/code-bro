#!/usr/bin/env node
/**
 * Validate the content expansion before it is imported into src/data/seed.ts.
 *
 *   node scripts/validate-content.mjs
 *
 * The script is intentionally dependency-free. It checks structure, counts,
 * cross-references, grading data and safety rules (no real-brand impersonation
 * and no non-example URLs). It never prints secret values and never touches
 * the network.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const contentPath = new URL('../content/content-expansion.json', import.meta.url);
const seedPath = new URL('../src/data/seed.ts', import.meta.url);

const CHALLENGE_CATEGORIES = ['phishing', 'passwords', 'web', 'network', 'forensics', 'social'];
const ANSWER_TYPES = ['multiple_choice', 'true_false', 'identification'];
const QUESTION_TYPES = ['multiple_choice', 'true_false', 'fill_blank', 'code_output'];
const EXERCISE_KINDS = ['code', 'fill-in-the-blank', 'fix-the-bug', 'arrange-code'];
const REAL_BRANDS = [
  'paypal',
  'microsoft',
  'google',
  'apple',
  'amazon',
  'facebook',
  'instagram',
  'whatsapp',
  'netflix',
  'chase',
  'wells fargo',
  'bank of america',
];
const PLACEHOLDERS = ['lorem ipsum', 'todo', 'tbd', 'fixme', 'placeholder'];

function loadJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function idsFromSeed(text, key) {
  const matches = text.matchAll(new RegExp(`${key}:\\s*'([^']+)'`, 'g'));
  return new Set(Array.from(matches, (match) => match[1]));
}

function duplicates(values) {
  const seen = new Set();
  const found = new Set();
  for (const value of values) {
    if (seen.has(value)) found.add(value);
    seen.add(value);
  }
  return [...found];
}

function textOf(value) {
  return JSON.stringify(value).toLowerCase();
}

export function validateContent(content, seedText = '') {
  const errors = [];
  const fail = (message) => errors.push(message);

  if (!content || typeof content !== 'object') {
    return ['Content must be a JSON object.'];
  }

  const requiredKeys = [
    'modules',
    'lessons',
    'quizzes',
    'quizQuestions',
    'challenges',
    'exercises',
    'badges',
  ];
  for (const key of requiredKeys) {
    if (!Array.isArray(content[key])) fail(`Missing array: ${key}`);
  }
  if (errors.length > 0) return errors;

  const existingIds = idsFromSeed(seedText, 'id');
  const existingSlugs = idsFromSeed(seedText, 'slug');
  const allIds = new Set(existingIds);

  const claimId = (id, kind) => {
    if (typeof id !== 'string' || id.trim() === '') {
      fail(`${kind} has an empty id.`);
      return false;
    }
    if (allIds.has(id)) {
      fail(`Duplicate id across existing/new content: ${id}`);
      return false;
    }
    allIds.add(id);
    return true;
  };

  const claimSlug = (slug, kind) => {
    if (typeof slug !== 'string' || slug.trim() === '') {
      fail(`${kind} has an empty slug.`);
      return;
    }
    if (existingSlugs.has(slug)) fail(`Duplicate slug across existing/new content: ${slug}`);
    existingSlugs.add(slug);
  };

  const checkText = (label, value, min = 1) => {
    if (typeof value !== 'string' || value.trim().length < min) {
      fail(`${label} must be a non-empty string.`);
    }
  };

  // -------------------------------------------------------------------------
  // Modules
  // -------------------------------------------------------------------------
  const newModuleIds = new Set();
  const moduleOrders = new Map();
  for (const module of content.modules) {
    if (!claimId(module.id, 'Module')) continue;
    newModuleIds.add(module.id);
    claimSlug(module.slug, `Module ${module.id}`);
    for (const field of ['pathId', 'title', 'description', 'icon']) {
      checkText(`Module ${module.id}.${field}`, module[field]);
    }
    if (!['beginner', 'intermediate', 'advanced'].includes(module.difficulty)) {
      fail(`Module ${module.id} has an invalid difficulty.`);
    }
    if (!Number.isInteger(module.xpReward) || module.xpReward < 0) {
      fail(`Module ${module.id} has an invalid xpReward.`);
    }
    if (!Number.isInteger(module.orderIndex) || module.orderIndex < 1) {
      fail(`Module ${module.id} has an invalid orderIndex.`);
    }
    const key = `${module.pathId}:${module.orderIndex}`;
    if (moduleOrders.has(key)) {
      fail(`Module order collision in ${module.pathId}: ${module.orderIndex}`);
    }
    moduleOrders.set(key, module.id);
  }

  if (content.modules.length !== 4) fail(`Expected 4 new modules, found ${content.modules.length}.`);

  // -------------------------------------------------------------------------
  // Lessons
  // -------------------------------------------------------------------------
  const newModuleLessonCounts = new Map();
  const lessonIds = new Set();
  for (const lesson of content.lessons) {
    if (!claimId(lesson.id, 'Lesson')) continue;
    lessonIds.add(lesson.id);
    claimSlug(lesson.slug, `Lesson ${lesson.id}`);
    for (const field of ['title', 'summary']) checkText(`Lesson ${lesson.id}.${field}`, lesson[field]);
    if (!newModuleIds.has(lesson.moduleId)) {
      fail(`Lesson ${lesson.id} references an unknown new module: ${lesson.moduleId}`);
    }
    if (![40, 50].includes(lesson.xpReward)) {
      fail(`Lesson ${lesson.id} should award 40 or 50 XP.`);
    }
    if (!Number.isInteger(lesson.estimatedMinutes) || lesson.estimatedMinutes < 1) {
      fail(`Lesson ${lesson.id} has invalid estimatedMinutes.`);
    }
    if (!Array.isArray(lesson.content) || lesson.content.length < 3) {
      fail(`Lesson ${lesson.id} needs at least three content blocks.`);
    }
    for (const [index, block] of (lesson.content ?? []).entries()) {
      if (!['heading', 'paragraph', 'code', 'callout', 'list'].includes(block?.type)) {
        fail(`Lesson ${lesson.id} block ${index + 1} has an invalid type.`);
        continue;
      }
      if (block.type === 'list') {
        if (!Array.isArray(block.items) || block.items.length < 2) {
          fail(`Lesson ${lesson.id} block ${index + 1} needs at least two list items.`);
        }
      } else if (block.type === 'callout') {
        if (!['info', 'success', 'warning', 'danger'].includes(block.tone)) {
          fail(`Lesson ${lesson.id} block ${index + 1} has an invalid callout tone.`);
        }
        checkText(`Lesson ${lesson.id} callout title`, block.title);
        checkText(`Lesson ${lesson.id} callout text`, block.text);
      } else if (block.type === 'code') {
        checkText(`Lesson ${lesson.id} code`, block.code, 5);
      } else {
        checkText(`Lesson ${lesson.id} ${block.type}`, block.text, 5);
      }
    }
    const key = lesson.moduleId;
    newModuleLessonCounts.set(key, (newModuleLessonCounts.get(key) ?? 0) + 1);
    if (!Number.isInteger(lesson.orderIndex) || lesson.orderIndex < 1) {
      fail(`Lesson ${lesson.id} has an invalid orderIndex.`);
    }
  }

  if (content.lessons.length !== 12) fail(`Expected 12 new lessons, found ${content.lessons.length}.`);
  for (const moduleId of newModuleIds) {
    if (newModuleLessonCounts.get(moduleId) !== 3) {
      fail(`Module ${moduleId} should have exactly 3 new lessons.`);
    }
  }
  for (const moduleId of newModuleIds) {
    const orders = content.lessons
      .filter((lesson) => lesson.moduleId === moduleId)
      .map((lesson) => lesson.orderIndex)
      .sort();
    if (JSON.stringify(orders) !== JSON.stringify([1, 2, 3])) {
      fail(`Module ${moduleId} lesson orderIndex values must be 1, 2, 3.`);
    }
  }

  // -------------------------------------------------------------------------
  // Quizzes and questions
  // -------------------------------------------------------------------------
  const newQuizIds = new Set();
  for (const quiz of content.quizzes) {
    if (!claimId(quiz.id, 'Quiz')) continue;
    newQuizIds.add(quiz.id);
    claimSlug(quiz.slug, `Quiz ${quiz.id}`);
    checkText(`Quiz ${quiz.id}.title`, quiz.title);
    checkText(`Quiz ${quiz.id}.description`, quiz.description);
    if (!newModuleIds.has(quiz.moduleId)) {
      fail(`Quiz ${quiz.id} should belong to a new module.`);
    }
    if (quiz.pathId !== null) fail(`Quiz ${quiz.id} should not belong to a path.`);
    if (quiz.kind !== 'module') fail(`Quiz ${quiz.id} should be a module quiz.`);
    if (quiz.timeLimitSeconds !== null) fail(`Quiz ${quiz.id} should not have a timer.`);
    if (quiz.passScore !== 70) fail(`Quiz ${quiz.id} passScore should be 70.`);
    if (quiz.xpReward !== 100) fail(`Quiz ${quiz.id} xpReward should be 100.`);
  }
  if (content.quizzes.length !== 4) fail(`Expected 4 new quizzes, found ${content.quizzes.length}.`);

  const questionCounts = new Map();
  for (const question of content.quizQuestions) {
    if (!claimId(question.id, 'Question')) continue;
    if (!newQuizIds.has(question.quizId)) {
      fail(`Question ${question.id} references an unknown new quiz: ${question.quizId}`);
    }
    if (!QUESTION_TYPES.includes(question.type)) {
      fail(`Question ${question.id} has an invalid type.`);
    }
    checkText(`Question ${question.id}.prompt`, question.prompt);
    checkText(`Question ${question.id}.explanation`, question.explanation);
    if (question.points !== 10) fail(`Question ${question.id} points should be 10.`);

    if (question.type === 'multiple_choice' || question.type === 'code_output') {
      if (!Array.isArray(question.options) || question.options.length < 2) {
        fail(`Question ${question.id} needs at least two options.`);
      } else {
        if (new Set(question.options).size !== question.options.length) {
          fail(`Question ${question.id} has duplicate options.`);
        }
        if (!question.options.includes(question.correctAnswer)) {
          fail(`Question ${question.id} correctAnswer is not one of its options.`);
        }
      }
    }
    if (question.type === 'true_false' && typeof question.correctAnswer !== 'boolean') {
      fail(`Question ${question.id} should have a boolean correctAnswer.`);
    }
    if (question.type === 'fill_blank') {
      if (typeof question.correctAnswer !== 'string' || question.correctAnswer.trim() === '') {
        fail(`Question ${question.id} needs a text correctAnswer.`);
      }
      if (!Array.isArray(question.acceptedAnswers) || question.acceptedAnswers.length < 1) {
        fail(`Question ${question.id} needs acceptedAnswers.`);
      }
    }
    questionCounts.set(question.quizId, (questionCounts.get(question.quizId) ?? 0) + 1);
  }
  if (content.quizQuestions.length !== 32) {
    fail(`Expected 32 new questions, found ${content.quizQuestions.length}.`);
  }
  for (const quizId of newQuizIds) {
    if (questionCounts.get(quizId) !== 8) {
      fail(`Quiz ${quizId} should have exactly 8 questions.`);
    }
  }

  // -------------------------------------------------------------------------
  // Challenges
  // -------------------------------------------------------------------------
  const challengeIds = new Set();
  const challengeTypes = new Set();
  let challengeXp = 0;
  for (const challenge of content.challenges) {
    if (!claimId(challenge.id, 'Challenge')) continue;
    challengeIds.add(challenge.id);
    challengeTypes.add(challenge.answerType);
    claimSlug(challenge.slug, `Challenge ${challenge.id}`);
    for (const field of ['title', 'prompt', 'explanation']) {
      checkText(`Challenge ${challenge.id}.${field}`, challenge[field]);
    }
    if (!CHALLENGE_CATEGORIES.includes(challenge.category)) {
      fail(`Challenge ${challenge.id} has an invalid category.`);
    }
    if (!ANSWER_TYPES.includes(challenge.answerType)) {
      fail(`Challenge ${challenge.id} has an invalid answerType.`);
    }
    if (!['beginner', 'intermediate', 'advanced'].includes(challenge.difficulty)) {
      fail(`Challenge ${challenge.id} has an invalid difficulty.`);
    }
    if (!Number.isInteger(challenge.points) || challenge.points < 50) {
      fail(`Challenge ${challenge.id} has invalid points.`);
    } else {
      challengeXp += challenge.points;
    }
    if (!Number.isInteger(challenge.estimatedMinutes) || challenge.estimatedMinutes < 1) {
      fail(`Challenge ${challenge.id} has invalid estimatedMinutes.`);
    }
    if (!challenge.payload || !['text', 'email', 'code', 'logs'].includes(challenge.payload.type)) {
      fail(`Challenge ${challenge.id} has an invalid payload.`);
    }

    if (challenge.answerType === 'identification') {
      if (!Array.isArray(challenge.options) || challenge.options.length !== 0) {
        fail(`Challenge ${challenge.id} identification answers must not have options.`);
      }
      checkText(`Challenge ${challenge.id}.flag`, challenge.flag);
      if (!Array.isArray(challenge.acceptedFlags)) {
        fail(`Challenge ${challenge.id} needs acceptedFlags.`);
      }
    } else {
      if (!Array.isArray(challenge.options) || challenge.options.length < 2) {
        fail(`Challenge ${challenge.id} needs at least two options.`);
      } else {
        const optionIds = challenge.options.map((option) => option.id);
        if (new Set(optionIds).size !== optionIds.length) {
          fail(`Challenge ${challenge.id} has duplicate option ids.`);
        }
        if (!optionIds.includes(challenge.flag)) {
          fail(`Challenge ${challenge.id} correct option id is not in its options.`);
        }
        for (const option of challenge.options) {
          if (Object.keys(option).sort().join(',') !== 'id,label') {
            fail(`Challenge ${challenge.id} options must only contain id and label.`);
          }
          checkText(`Challenge ${challenge.id} option label`, option.label);
        }
      }
    }

    if (!Array.isArray(challenge.hints) || challenge.hints.length !== 2) {
      fail(`Challenge ${challenge.id} must have exactly two hints.`);
    } else {
      const costs = challenge.hints.map((hint) => hint.pointCost);
      if (JSON.stringify(costs) !== JSON.stringify([10, 20])) {
        fail(`Challenge ${challenge.id} hint costs must be 10 and 20.`);
      }
      for (const hint of challenge.hints) {
        if (!claimId(hint.id, 'Challenge hint')) continue;
        checkText(`Challenge ${challenge.id} hint text`, hint.text);
      }
    }
  }
  if (content.challenges.length !== 12) {
    fail(`Expected 12 new challenges, found ${content.challenges.length}.`);
  }
  if (challengeTypes.size !== 3) {
    fail('New challenges must use all three answer types.');
  }
  if (challengeXp !== 1260) {
    fail(`New challenge XP should be 1260, found ${challengeXp}.`);
  }

  // -------------------------------------------------------------------------
  // Exercises
  // -------------------------------------------------------------------------
  for (const exercise of content.exercises) {
    if (!claimId(exercise.id, 'Exercise')) continue;
    claimSlug(exercise.slug, `Exercise ${exercise.id}`);
    if (exercise.id.startsWith('ex-prog-')) {
      fail(`Exercise ${exercise.id} must not use the programming id prefix.`);
    }
    if (!newModuleIds.has(exercise.moduleId)) {
      fail(`Exercise ${exercise.id} references an unknown new module.`);
    }
    if (exercise.language !== 'javascript') {
      fail(`Exercise ${exercise.id} should use JavaScript for pattern checks.`);
    }
    if (!EXERCISE_KINDS.includes(exercise.kind)) {
      fail(`Exercise ${exercise.id} has an invalid kind.`);
    }
    checkText(`Exercise ${exercise.id}.prompt`, exercise.prompt);
    checkText(`Exercise ${exercise.id}.starterCode`, exercise.starterCode, 10);
    checkText(`Exercise ${exercise.id}.solution`, exercise.solution, 10);
    if (exercise.xpReward !== 60) fail(`Exercise ${exercise.id} xpReward should be 60.`);
    if (!Array.isArray(exercise.hints) || exercise.hints.length !== 2) {
      fail(`Exercise ${exercise.id} must have exactly two hints.`);
    }
    if (!exercise.validator || typeof exercise.validator !== 'object') {
      fail(`Exercise ${exercise.id} needs a validator.`);
    } else {
      if (!Array.isArray(exercise.validator.required) || exercise.validator.required.length < 2) {
        fail(`Exercise ${exercise.id} needs at least two required patterns.`);
      }
      for (const pattern of exercise.validator.required ?? []) {
        if (pattern.startsWith('function ')) continue;
        if (exercise.starterCode.includes(pattern)) {
          fail(`Exercise ${exercise.id} starterCode must not already contain required pattern "${pattern}".`);
        }
      }
      if (!exercise.validator.successMessage) {
        fail(`Exercise ${exercise.id} needs a successMessage.`);
      }
    }
  }
  if (content.exercises.length !== 4) {
    fail(`Expected 4 new exercises, found ${content.exercises.length}.`);
  }

  // -------------------------------------------------------------------------
  // Badges
  // -------------------------------------------------------------------------
  for (const badge of content.badges) {
    if (!claimId(badge.id, 'Badge')) continue;
    claimSlug(badge.slug, `Badge ${badge.id}`);
    for (const field of ['title', 'description', 'icon']) {
      checkText(`Badge ${badge.id}.${field}`, badge[field]);
    }
  }
  if (content.badges.length !== 3) fail(`Expected 3 new badges, found ${content.badges.length}.`);

  // -------------------------------------------------------------------------
  // Safety and copy checks
  // -------------------------------------------------------------------------
  const contentText = textOf({
    modules: content.modules,
    lessons: content.lessons,
    quizzes: content.quizzes,
    quizQuestions: content.quizQuestions,
    challenges: content.challenges,
    exercises: content.exercises,
    badges: content.badges,
  });

  for (const brand of REAL_BRANDS) {
    if (contentText.includes(brand)) fail(`Content mentions a real brand: ${brand}`);
  }
  for (const placeholder of PLACEHOLDERS) {
    const pattern = new RegExp(`\\b${placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (pattern.test(contentText)) fail(`Content contains a placeholder: ${placeholder}`);
  }

  const urlPattern = /https?:\/\/[^\s"'<>]+/gi;
  for (const match of contentText.matchAll(urlPattern)) {
    let host = '';
    try {
      host = new URL(match[0]).hostname.toLowerCase();
    } catch {
      fail(`Invalid URL in content: ${match[0]}`);
      continue;
    }
    const allowed =
      host === 'example.com' ||
      host.endsWith('.example.com') ||
      host.endsWith('.example') ||
      host.endsWith('.example.co') ||
      host.endsWith('.example-supplier.co') ||
      host.endsWith('.example-docs.co') ||
      host.endsWith('.example-mail.co') ||
      host.endsWith('.example-billing.co') ||
      host.endsWith('.example-corp.co');
    if (!allowed) fail(`URL host is not a reserved example domain: ${host}`);
  }

  return errors;
}

function main() {
  let content;
  try {
    content = loadJson(contentPath);
  } catch (error) {
    console.error(`✗ Could not read content JSON: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const seedText = readFileSync(seedPath, 'utf8');
  const errors = validateContent(content, seedText);

  if (errors.length > 0) {
    console.error(`✗ Content validation failed with ${errors.length} issue(s):`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exitCode = 1;
    return;
  }

  console.log('✓ Content expansion is valid.');
  console.log(`  modules: ${content.modules.length}`);
  console.log(`  lessons: ${content.lessons.length}`);
  console.log(`  quizzes: ${content.quizzes.length} (${content.quizQuestions.length} questions)`);
  console.log(
    `  challenges: ${content.challenges.length} (${content.challenges.reduce(
      (total, challenge) => total + challenge.hints.length,
      0,
    )} hints, ${content.challenges.reduce((total, challenge) => total + challenge.points, 0)} XP)`,
  );
  console.log(`  exercises: ${content.exercises.length}`);
  console.log(`  badges: ${content.badges.length}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main();
}
