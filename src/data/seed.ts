import type {
  ChallengeAnswerType,
  ChallengeCategory,
  ChallengeOption,
  ChallengePayload,
  CodeLanguage,
  Difficulty,
  ExerciseKind,
  LessonBlock,
  QuestionType,
} from '@/types';

import contentExpansionJson from '../../content/content-expansion.json';

export type SeedPath = {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  icon: string;
  orderIndex: number;
};

export type SeedModule = {
  id: string;
  pathId: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  orderIndex: number;
  xpReward: number;
  difficulty: Difficulty;
};

export type SeedLesson = {
  id: string;
  moduleId: string;
  slug: string;
  title: string;
  summary: string;
  content: LessonBlock[];
  orderIndex: number;
  estimatedMinutes: number;
  xpReward: number;
};

export type SeedQuizQuestion = {
  id: string;
  quizId: string;
  type: QuestionType;
  prompt: string;
  codeSnippet?: string;
  options?: string[];
  points: number;
  correctAnswer: string | boolean;
  acceptedAnswers?: string[];
  explanation: string;
};

export type SeedQuiz = {
  id: string;
  moduleId: string | null;
  pathId: string | null;
  slug: string;
  title: string;
  description: string;
  kind: 'module' | 'path';
  timeLimitSeconds: number | null;
  passScore: number;
  xpReward: number;
};

export type SeedChallengeHint = {
  id: string;
  text: string;
  pointCost: number;
};

export type SeedChallenge = {
  id: string;
  slug: string;
  title: string;
  category: ChallengeCategory;
  difficulty: Difficulty;
  answerType: ChallengeAnswerType;
  points: number;
  prompt: string;
  payload: ChallengePayload;
  /** Identification answer, or the correct option id for choice challenges. */
  flag: string;
  options: ChallengeOption[];
  acceptedFlags?: string[];
  explanation: string;
  estimatedMinutes: number;
  hints: SeedChallengeHint[];
};

export type SeedExerciseValidator = {
  required?: string[];
  forbidden?: string[];
  minLength?: number;
  successMessage: string;
};

export type SeedExercise = {
  id: string;
  moduleId: string;
  slug: string;
  title: string;
  language: CodeLanguage;
  kind: ExerciseKind;
  prompt: string;
  starterCode: string;
  /** Static answer key for exact-answer kinds and delayed solution reveal. */
  solution: string;
  hints: string[];
  xpReward: number;
  validator: SeedExerciseValidator;
};

export type SeedBadge = {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
};

/**
 * New content is authored in content/content-expansion.json and validated by
 * scripts/validate-content.mjs. The JSON is the canonical source; the typed
 * cast keeps the rest of the app on the existing seed types.
 */
type SeedContentExpansion = {
  modules: SeedModule[];
  lessons: SeedLesson[];
  quizzes: SeedQuiz[];
  quizQuestions: SeedQuizQuestion[];
  challenges: SeedChallenge[];
  exercises: SeedExercise[];
  badges: SeedBadge[];
};

const contentExpansion = contentExpansionJson as unknown as SeedContentExpansion;

export const INTEREST_OPTIONS = [
  'Phishing & scams',
  'Passwords & accounts',
  'Safe browsing',
  'Privacy',
  'Public Wi-Fi',
  'Social engineering',
] as const;

export const seedPaths: SeedPath[] = [
  {
    id: 'path-everyday-safety',
    slug: 'everyday-safety',
    title: 'Everyday safety',
    description: 'Spot scams, lock down your accounts and browse with confidence.',
    difficulty: 'beginner',
    icon: 'shield-check',
    orderIndex: 1,
  },
  {
    id: 'path-practical-defense',
    slug: 'practical-defense',
    title: 'Practical defense',
    description: 'Hands-on habits for privacy, networks and suspicious files.',
    difficulty: 'beginner',
    icon: 'terminal',
    orderIndex: 2,
  },
  {
    id: 'path-programming',
    slug: 'programming-basics',
    title: 'Programming basics',
    description: 'Start with Java, Python, CSS and HTML using safe, pattern-checked practice.',
    difficulty: 'beginner',
    icon: 'code-xml',
    orderIndex: 3,
  },
];

export const seedModules: SeedModule[] = [
  {
    id: 'mod-phishing',
    pathId: 'path-everyday-safety',
    slug: 'phishing-defense',
    title: 'Phishing defense',
    description: 'Slow down, check the sender and look past the message.',
    icon: 'mail-warning',
    orderIndex: 1,
    xpReward: 150,
    difficulty: 'beginner',
  },
  {
    id: 'mod-passwords',
    pathId: 'path-everyday-safety',
    slug: 'strong-passwords',
    title: 'Strong passwords',
    description: 'Length, uniqueness and a second lock on every account.',
    icon: 'key-round',
    orderIndex: 2,
    xpReward: 150,
    difficulty: 'beginner',
  },
  {
    id: 'mod-browsing',
    pathId: 'path-practical-defense',
    slug: 'safe-browsing',
    title: 'Safe browsing',
    description: 'Read the address bar and avoid drive-by downloads.',
    icon: 'globe-lock',
    orderIndex: 1,
    xpReward: 150,
    difficulty: 'beginner',
  },
  {
    id: 'mod-privacy',
    pathId: 'path-practical-defense',
    slug: 'privacy-basics',
    title: 'Privacy basics',
    description: 'Share less, check permissions and use networks carefully.',
    icon: 'eye-off',
    orderIndex: 2,
    xpReward: 150,
    difficulty: 'beginner',
  },
  {
    id: 'mod-prog-java',
    pathId: 'path-programming',
    slug: 'java-basics',
    title: 'Java basics',
    description: 'Variables, conditions and your first small Java program.',
    icon: 'code',
    orderIndex: 1,
    xpReward: 40,
    difficulty: 'beginner',
  },
  {
    id: 'mod-prog-python',
    pathId: 'path-programming',
    slug: 'python-basics',
    title: 'Python basics',
    description: 'Readable syntax, loops and functions you can reason about.',
    icon: 'terminal',
    orderIndex: 2,
    xpReward: 40,
    difficulty: 'beginner',
  },
  {
    id: 'mod-prog-css',
    pathId: 'path-programming',
    slug: 'css-basics',
    title: 'CSS basics',
    description: 'Selectors, declarations and the order that makes styles work.',
    icon: 'palette',
    orderIndex: 3,
    xpReward: 40,
    difficulty: 'beginner',
  },
  {
    id: 'mod-prog-html',
    pathId: 'path-programming',
    slug: 'html-basics',
    title: 'HTML basics',
    description: 'Tags, attributes and the shape of a simple web page.',
    icon: 'file-code',
    orderIndex: 4,
    xpReward: 40,
    difficulty: 'beginner',
  },
  ...contentExpansion.modules,
];

const phishingIntro: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'Phishing is a message designed to make you act before you think. It borrows a brand you trust and adds pressure: a deadline, a locked account or a payment that “failed”.',
  },
  {
    type: 'callout',
    tone: 'info',
    title: 'The one-second rule',
    text: 'If a message makes you feel rushed, treat that feeling as a warning sign. Close it and open the service yourself.',
  },
  {
    type: 'list',
    items: [
      'Urgency or a threat of loss',
      'A login link instead of a normal action',
      'A sender address that almost matches the brand',
      'An attachment you did not expect',
    ],
  },
];

const phishingSender: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'The display name is free text. Anyone can call themselves “Your Bank”. The address after the @ is the part worth checking.',
  },
  {
    type: 'code',
    language: 'text',
    code: 'From: Your Bank <security@yourbank.com>\nReply-To: helpdesk@yourbank-support.top\nReturn-Path: bounce@mail-relay.top',
    caption: 'A real sender rarely routes replies to a different domain.',
  },
  {
    type: 'callout',
    tone: 'warning',
    title: 'Lookalikes',
    text: 'paypa1.com, micros0ft.com and yourbank-secure.top are not the real brands. Small character swaps are easy to miss on a phone.',
  },
];

const phishingBeyond: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'A message can be technically well made and still be a phish. Judge the request, not the design.',
  },
  {
    type: 'list',
    ordered: true,
    items: [
      'Pause. What is this message asking me to do?',
      'Check the full sender address and the link destination.',
      'Open the service through its official app or a bookmark.',
      'Report the message, then delete it.',
    ],
  },
  {
    type: 'callout',
    tone: 'success',
    title: 'If you already clicked',
    text: 'Change that password from a trusted device, turn on two-factor authentication and check for sessions you do not recognise.',
  },
];

const passwordLength: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'Length beats complexity. A long passphrase of ordinary words is easier to remember and harder to crack than a short password with symbols.',
  },
  {
    type: 'code',
    language: 'javascript',
    code: "const strong = (value) => value.length >= 12;\nconsole.log(strong('correct-horse')); // true\nconsole.log(strong('P@ssw0rd'));      // false",
    caption: 'Twelve characters is a floor, not a target.',
  },
  {
    type: 'callout',
    tone: 'warning',
    title: 'Do not reuse',
    text: 'One breached site should never unlock your email, bank or social accounts.',
  },
];

const passwordPassphrase: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'Build a passphrase from four unrelated words and add a personal pattern that only you know. Keep it long, keep it unique.',
  },
  {
    type: 'list',
    items: [
      'Use a different passphrase for every important account',
      'Let a password manager remember the long ones',
      'Never paste passwords into a message or a chat',
    ],
  },
  {
    type: 'callout',
    tone: 'info',
    title: 'A manager is a safety tool',
    text: 'The manager stores an encrypted vault. Your master passphrase is the one secret you memorise.',
  },
];

const passwordSecondLock: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'Two-factor authentication (2FA) asks for a second proof: an app code, a passkey or a security key. It stops most account takeovers even when a password leaks.',
  },
  {
    type: 'list',
    ordered: true,
    items: [
      'Turn on 2FA for email first — it can reset everything else',
      'Prefer passkeys or an authenticator app over SMS',
      'Store recovery codes somewhere offline and safe',
    ],
  },
  {
    type: 'callout',
    tone: 'danger',
    title: 'Never share a code',
    text: 'Support staff will never ask for a one-time code. A caller who does is attacking you.',
  },
];

const browsingAddress: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'The address bar is the most honest part of a web page. Read the domain from right to left before you type anything.',
  },
  {
    type: 'code',
    language: 'text',
    code: 'https://login.microsoft.com@evil.example/verify\nhostname: evil.example',
    caption: 'Everything before the @ can be a disguise. The host after it is where you go.',
  },
  {
    type: 'callout',
    tone: 'info',
    title: 'Find the real domain',
    text: 'For example.com the registered domain is example.com. Anything extra to the left is a subdomain the owner controls.',
  },
];

const browsingHttps: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'HTTPS encrypts the connection so others on the network cannot read it. It does not prove the site is honest.',
  },
  {
    type: 'list',
    items: [
      'A padlock means the connection is private',
      'A padlock does not mean the site is legitimate',
      'Never enter a password just because the page looks polished',
    ],
  },
  {
    type: 'callout',
    tone: 'warning',
    title: 'Mixed signals',
    text: 'A familiar logo on an unfamiliar domain is a reason to stop, not to continue.',
  },
];

const browsingDownloads: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'Most drive-by trouble arrives through downloads and fake update prompts. Install from official stores or the vendor’s own site.',
  },
  {
    type: 'list',
    ordered: true,
    items: [
      'Close pop-ups instead of clicking them',
      'Download updates through the device settings or the official app',
      'Scan anything unexpected before opening it',
    ],
  },
  {
    type: 'callout',
    tone: 'danger',
    title: 'Fake support calls',
    text: 'A page that tells you to call a number is almost always a scam. Real security software does not work that way.',
  },
];

const privacySharing: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'Personal data is fuel for scams. Every detail you share publicly can be used to guess passwords or impersonate you.',
  },
  {
    type: 'list',
    items: [
      'Birth dates, pet names and schools are common security answers',
      'Location posts reveal when your home is empty',
      'Photos can contain addresses and faces in the background',
    ],
  },
  {
    type: 'callout',
    tone: 'info',
    title: 'Share with purpose',
    text: 'Before posting, ask who can see it and whether it will still be safe to share in a year.',
  },
];

const privacyPermissions: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'Apps should only get the permissions they need to do their job. A flashlight does not need your contacts.',
  },
  {
    type: 'list',
    ordered: true,
    items: [
      'Open your device privacy settings',
      'Review location, microphone, camera and contacts',
      'Remove access from apps you no longer use',
    ],
  },
  {
    type: 'callout',
    tone: 'success',
    title: 'Least privilege',
    text: 'Start with “while using the app” and deny anything that does not make sense.',
  },
];

const privacyWifi: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'Public networks can be convenient and still be hostile. Treat every open hotspot as if someone is watching.',
  },
  {
    type: 'list',
    items: [
      'Avoid banking and password resets on public Wi-Fi',
      'Turn off automatic joining for open networks',
      'Use your mobile data or a trusted VPN for sensitive work',
    ],
  },
  {
    type: 'callout',
    tone: 'warning',
    title: 'Captive portals',
    text: 'A portal may ask for an email, but it should never ask for your account password.',
  },
];

const javaBasics: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'Java keeps code inside classes. A variable needs a type, a name and a value; the main method is where a small program starts.',
  },
  {
    type: 'code',
    language: 'java',
    code: 'public class Main {\n  public static void main(String[] args) {\n    int age = 12;\n    if (age >= 18) {\n      System.out.println("Adult");\n    }\n  }\n}',
    caption: 'int stores whole numbers; System.out.println displays a line.',
  },
  {
    type: 'list',
    items: [
      'Use int for whole numbers and String for text',
      'A condition inside if (...) must be true to run its block',
      'Compare text with .equals(...), not ==',
    ],
  },
  {
    type: 'callout',
    tone: 'info',
    title: 'Safe by design',
    text: 'In this app Java answers are compared as text. Nothing you type is compiled or run.',
  },
];

const pythonBasics: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'Python reads close to plain English. It uses indentation, not braces, to show which lines belong together.',
  },
  {
    type: 'code',
    language: 'python',
    code: 'names = ["Ada", "Lin"]\nfor name in names:\n    print("Hello", name)\n\ndef greet(name):\n    return "Hello " + name',
    caption: 'The indented lines are the body of the loop or function.',
  },
  {
    type: 'list',
    ordered: true,
    items: [
      'Assign a value with a single equals sign: age = 12',
      'Repeat with for item in collection:',
      'Return a value from a function with return',
    ],
  },
  {
    type: 'callout',
    tone: 'warning',
    title: 'Watch the colon',
    text: 'A colon ends a for, if or def line. The next indented line is the block that repeats or runs.',
  },
];

const cssBasics: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'CSS styles HTML. A selector chooses an element, and declarations inside braces set properties such as colour and spacing.',
  },
  {
    type: 'code',
    language: 'css',
    code: '.card {\n  background-color: navy;\n  color: white;\n  padding: 12px;\n}',
    caption: 'Selector, opening brace, declarations, closing brace — in that order.',
  },
  {
    type: 'list',
    items: [
      'A class selector starts with a dot: .card',
      'Each declaration ends with a semicolon',
      'Values such as 16px need a unit for font-size',
    ],
  },
  {
    type: 'callout',
    tone: 'success',
    title: 'Small fixes matter',
    text: 'A misspelled property or a missing semicolon is ignored by the browser. Read declarations one line at a time.',
  },
];

const htmlBasics: LessonBlock[] = [
  {
    type: 'paragraph',
    text: 'HTML gives a page its structure. Tags wrap content, and attributes add details such as where a link points.',
  },
  {
    type: 'code',
    language: 'html',
    code: '<html>\n  <head><title>My page</title></head>\n  <body>\n    <h1>Hello</h1>\n    <a href="https://example.com">Example</a>\n  </body>\n</html>',
    caption: 'Open a tag, add content or attributes, then close it.',
  },
  {
    type: 'list',
    items: [
      'Headings run from <h1> down to <h6>',
      'Links use href; images use src and alt',
      'The <body> tag holds what visitors see',
    ],
  },
  {
    type: 'callout',
    tone: 'info',
    title: 'Structure first',
    text: 'Good HTML describes the content. CSS and JavaScript can change how it looks and behaves later.',
  },
];

export const seedLessons: SeedLesson[] = [
  {
    id: 'les-phish-1',
    moduleId: 'mod-phishing',
    slug: 'spot-the-red-flags',
    title: 'Spot the red flags',
    summary: 'Recognise the pressure tactics that phishing depends on.',
    content: phishingIntro,
    orderIndex: 1,
    estimatedMinutes: 4,
    xpReward: 40,
  },
  {
    id: 'les-phish-2',
    moduleId: 'mod-phishing',
    slug: 'check-the-sender',
    title: 'Check the sender',
    summary: 'Display names lie. Learn which part of the address to trust.',
    content: phishingSender,
    orderIndex: 2,
    estimatedMinutes: 5,
    xpReward: 40,
  },
  {
    id: 'les-phish-3',
    moduleId: 'mod-phishing',
    slug: 'look-beyond-the-message',
    title: 'Look beyond the message',
    summary: 'Verify a request without clicking anything in it.',
    content: phishingBeyond,
    orderIndex: 3,
    estimatedMinutes: 6,
    xpReward: 50,
  },
  {
    id: 'les-pass-1',
    moduleId: 'mod-passwords',
    slug: 'why-length-wins',
    title: 'Why length wins',
    summary: 'The math behind long passwords and passphrases.',
    content: passwordLength,
    orderIndex: 1,
    estimatedMinutes: 4,
    xpReward: 40,
  },
  {
    id: 'les-pass-2',
    moduleId: 'mod-passwords',
    slug: 'passphrases-that-stick',
    title: 'Passphrases that stick',
    summary: 'Make strong passwords you can actually remember.',
    content: passwordPassphrase,
    orderIndex: 2,
    estimatedMinutes: 5,
    xpReward: 40,
  },
  {
    id: 'les-pass-3',
    moduleId: 'mod-passwords',
    slug: 'managers-and-2fa',
    title: 'Managers and 2FA',
    summary: 'Add a second lock and let a vault remember the rest.',
    content: passwordSecondLock,
    orderIndex: 3,
    estimatedMinutes: 6,
    xpReward: 50,
  },
  {
    id: 'les-browse-1',
    moduleId: 'mod-browsing',
    slug: 'read-the-address-bar',
    title: 'Read the address bar',
    summary: 'Find the real domain before you trust the page.',
    content: browsingAddress,
    orderIndex: 1,
    estimatedMinutes: 4,
    xpReward: 40,
  },
  {
    id: 'les-browse-2',
    moduleId: 'mod-browsing',
    slug: 'https-and-padlocks',
    title: 'HTTPS and padlocks',
    summary: 'What encryption does and does not prove.',
    content: browsingHttps,
    orderIndex: 2,
    estimatedMinutes: 5,
    xpReward: 40,
  },
  {
    id: 'les-browse-3',
    moduleId: 'mod-browsing',
    slug: 'downloads-and-pop-ups',
    title: 'Downloads and pop-ups',
    summary: 'Avoid fake updates, cleaners and support scams.',
    content: browsingDownloads,
    orderIndex: 3,
    estimatedMinutes: 5,
    xpReward: 50,
  },
  {
    id: 'les-priv-1',
    moduleId: 'mod-privacy',
    slug: 'what-you-share',
    title: 'What you share',
    summary: 'Small public details can become security answers.',
    content: privacySharing,
    orderIndex: 1,
    estimatedMinutes: 4,
    xpReward: 40,
  },
  {
    id: 'les-priv-2',
    moduleId: 'mod-privacy',
    slug: 'permissions-audit',
    title: 'Permissions audit',
    summary: 'Give apps the least access they need.',
    content: privacyPermissions,
    orderIndex: 2,
    estimatedMinutes: 5,
    xpReward: 40,
  },
  {
    id: 'les-priv-3',
    moduleId: 'mod-privacy',
    slug: 'public-wi-fi-habits',
    title: 'Public Wi-Fi habits',
    summary: 'Stay private on networks you do not control.',
    content: privacyWifi,
    orderIndex: 3,
    estimatedMinutes: 5,
    xpReward: 50,
  },
  {
    id: 'les-prog-java',
    moduleId: 'mod-prog-java',
    slug: 'java-basics-tutorial',
    title: 'Java in one lesson',
    summary: 'Classes, variables and conditions in plain Java.',
    content: javaBasics,
    orderIndex: 1,
    estimatedMinutes: 6,
    xpReward: 40,
  },
  {
    id: 'les-prog-python',
    moduleId: 'mod-prog-python',
    slug: 'python-basics-tutorial',
    title: 'Python in one lesson',
    summary: 'Indentation, loops and functions without the noise.',
    content: pythonBasics,
    orderIndex: 1,
    estimatedMinutes: 6,
    xpReward: 40,
  },
  {
    id: 'les-prog-css',
    moduleId: 'mod-prog-css',
    slug: 'css-basics-tutorial',
    title: 'CSS in one lesson',
    summary: 'Selectors, declarations and why order matters.',
    content: cssBasics,
    orderIndex: 1,
    estimatedMinutes: 6,
    xpReward: 40,
  },
  {
    id: 'les-prog-html',
    moduleId: 'mod-prog-html',
    slug: 'html-basics-tutorial',
    title: 'HTML in one lesson',
    summary: 'Tags, attributes and the skeleton of a page.',
    content: htmlBasics,
    orderIndex: 1,
    estimatedMinutes: 6,
    xpReward: 40,
  },
  ...contentExpansion.lessons,
];

export const seedQuizzes: SeedQuiz[] = [
  {
    id: 'quiz-phishing',
    moduleId: 'mod-phishing',
    pathId: null,
    slug: 'phishing-check',
    title: 'Can you spot the phish?',
    description: 'Ten quick decisions about suspicious messages.',
    kind: 'module',
    timeLimitSeconds: null,
    passScore: 70,
    xpReward: 100,
  },
  {
    id: 'quiz-passwords',
    moduleId: 'mod-passwords',
    pathId: null,
    slug: 'password-check',
    title: 'Password health check',
    description: 'Test the habits behind strong, unique credentials.',
    kind: 'module',
    timeLimitSeconds: null,
    passScore: 70,
    xpReward: 100,
  },
  {
    id: 'quiz-everyday',
    moduleId: null,
    pathId: 'path-everyday-safety',
    slug: 'everyday-safety-final',
    title: 'Everyday safety final',
    description: 'A timed mix of everything in the first path.',
    kind: 'path',
    timeLimitSeconds: 300,
    passScore: 70,
    xpReward: 150,
  },
  ...contentExpansion.quizzes,
];

export const seedQuizQuestions: SeedQuizQuestion[] = [
  // Phishing
  {
    id: 'q-phish-1',
    quizId: 'quiz-phishing',
    type: 'multiple_choice',
    prompt: 'Which detail most strongly suggests an email is phishing?',
    options: [
      'A familiar company logo',
      'An urgent deadline and a login link',
      'A polite greeting',
      'Your name in the body',
    ],
    points: 10,
    correctAnswer: 'An urgent deadline and a login link',
    explanation: 'Pressure plus a credential request is the core phishing pattern.',
  },
  {
    id: 'q-phish-2',
    quizId: 'quiz-phishing',
    type: 'true_false',
    prompt: "A sender's display name proves who sent the email.",
    points: 10,
    correctAnswer: false,
    explanation: 'Display names are free text. Check the address after the @ instead.',
  },
  {
    id: 'q-phish-3',
    quizId: 'quiz-phishing',
    type: 'multiple_choice',
    prompt: 'A text says a parcel is held and asks you to pay a small fee through a link. What is the best first step?',
    options: [
      'Tap the link to see what happens',
      'Reply STOP to opt out',
      "Open the courier's official app or website yourself",
      'Forward it to friends as a warning',
    ],
    points: 10,
    correctAnswer: "Open the courier's official app or website yourself",
    explanation: 'Verify through a channel you choose, never through the message link.',
  },
  {
    id: 'q-phish-4',
    quizId: 'quiz-phishing',
    type: 'fill_blank',
    prompt: 'Before clicking a link, hover or long-press it to inspect the ___.',
    points: 10,
    correctAnswer: 'url',
    acceptedAnswers: ['url', 'address', 'link address', 'destination'],
    explanation: 'The destination address reveals where the link really goes.',
  },
  {
    id: 'q-phish-5',
    quizId: 'quiz-phishing',
    type: 'multiple_choice',
    prompt: 'Which URL is most likely a lookalike?',
    options: [
      'https://www.paypal.com',
      'https://paypa1.com',
      'https://www.microsoft.com',
      'https://github.com',
    ],
    points: 10,
    correctAnswer: 'https://paypa1.com',
    explanation: 'The digit 1 replaces the letter l in “paypal”.',
  },
  {
    id: 'q-phish-6',
    quizId: 'quiz-phishing',
    type: 'true_false',
    prompt: 'Legitimate companies often ask for your password by email.',
    points: 10,
    correctAnswer: false,
    explanation: 'No legitimate service needs your password in an email.',
  },
  {
    id: 'q-phish-7',
    quizId: 'quiz-phishing',
    type: 'code_output',
    prompt: 'What does this print?',
    codeSnippet:
      "const host = new URL('https://login.paypa1.com/verify').hostname;\nconsole.log(host);",
    options: ['paypa1.com', 'login.paypa1.com', 'https://login.paypa1.com', 'verify'],
    points: 10,
    correctAnswer: 'login.paypa1.com',
    explanation: 'hostname includes subdomains but not the protocol or path.',
  },
  {
    id: 'q-phish-8',
    quizId: 'quiz-phishing',
    type: 'multiple_choice',
    prompt: 'You clicked a suspicious link and entered a password. What should you do first?',
    options: [
      'Wait to see if anything happens',
      'Change that password and turn on two-factor authentication',
      'Delete the email',
      'Restart your phone',
    ],
    points: 10,
    correctAnswer: 'Change that password and turn on two-factor authentication',
    explanation: 'Contain the damage before cleaning up the message.',
  },
  {
    id: 'q-phish-9',
    quizId: 'quiz-phishing',
    type: 'fill_blank',
    prompt: 'Unexpected attachments ending in .exe or .zip should be treated as ___.',
    points: 10,
    correctAnswer: 'suspicious',
    acceptedAnswers: ['suspicious', 'dangerous', 'risky', 'unsafe'],
    explanation: 'Unexpected executables and archives are a common malware delivery route.',
  },
  {
    id: 'q-phish-10',
    quizId: 'quiz-phishing',
    type: 'true_false',
    prompt: 'Checking the full sender address, not just the display name, is a useful habit.',
    points: 10,
    correctAnswer: true,
    explanation: 'The address is harder to fake than the display name.',
  },

  // Passwords
  {
    id: 'q-pass-1',
    quizId: 'quiz-passwords',
    type: 'multiple_choice',
    prompt: 'Which password is strongest?',
    options: ['Summer2026!', 'correct-horse-battery-staple', 'P@ssw0rd', 'maya1234'],
    points: 10,
    correctAnswer: 'correct-horse-battery-staple',
    explanation: 'Length and unpredictability matter more than a single symbol.',
  },
  {
    id: 'q-pass-2',
    quizId: 'quiz-passwords',
    type: 'true_false',
    prompt: 'Reusing one strong password across sites is safe if it is long.',
    points: 10,
    correctAnswer: false,
    explanation: 'One breach would then unlock every account that shares it.',
  },
  {
    id: 'q-pass-3',
    quizId: 'quiz-passwords',
    type: 'fill_blank',
    prompt: 'A password manager helps because it can create and remember ___ passwords.',
    points: 10,
    correctAnswer: 'unique',
    acceptedAnswers: ['unique', 'strong', 'long', 'different'],
    explanation: 'Uniqueness stops one breach from spreading.',
  },
  {
    id: 'q-pass-4',
    quizId: 'quiz-passwords',
    type: 'multiple_choice',
    prompt: 'What does two-factor authentication add?',
    options: [
      'A longer password',
      'A second proof such as a code or passkey',
      'A backup email address',
      'A stronger Wi-Fi signal',
    ],
    points: 10,
    correctAnswer: 'A second proof such as a code or passkey',
    explanation: 'A stolen password alone is no longer enough.',
  },
  {
    id: 'q-pass-5',
    quizId: 'quiz-passwords',
    type: 'true_false',
    prompt: 'Short passwords become safe if you add a symbol at the end.',
    points: 10,
    correctAnswer: false,
    explanation: 'Predictable substitutions do little against modern cracking.',
  },
  {
    id: 'q-pass-6',
    quizId: 'quiz-passwords',
    type: 'multiple_choice',
    prompt: 'Where should recovery codes be stored?',
    options: [
      'A screenshot in your photo gallery',
      'A password manager or a printed copy in a safe place',
      'An email draft to yourself',
      'A sticky note on your monitor',
    ],
    points: 10,
    correctAnswer: 'A password manager or a printed copy in a safe place',
    explanation: 'Keep recovery codes out of easily accessed accounts and public view.',
  },
  {
    id: 'q-pass-7',
    quizId: 'quiz-passwords',
    type: 'code_output',
    prompt: 'What does this print?',
    codeSnippet:
      "const score = (value) => (value.length >= 12 ? 'strong' : 'weak');\nconsole.log(score('correct-horse'));",
    options: ['strong', 'weak', 'undefined', 'error'],
    points: 10,
    correctAnswer: 'strong',
    explanation: '“correct-horse” is 13 characters, so it clears the threshold.',
  },
  {
    id: 'q-pass-8',
    quizId: 'quiz-passwords',
    type: 'fill_blank',
    prompt: 'Text-message codes can be phished; app-based codes or ___ are stronger.',
    points: 10,
    correctAnswer: 'passkeys',
    acceptedAnswers: ['passkeys', 'security keys', 'authenticator apps'],
    explanation: 'Passkeys and hardware keys resist code-phishing attacks.',
  },
  {
    id: 'q-pass-9',
    quizId: 'quiz-passwords',
    type: 'multiple_choice',
    prompt: 'A site emails you a one-time code you did not request. What does it mean?',
    options: [
      'Nothing at all',
      'Someone may have your password and is trying to sign in',
      'The site is broken',
      'You won a prize',
    ],
    points: 10,
    correctAnswer: 'Someone may have your password and is trying to sign in',
    explanation: 'Change the password and review active sessions immediately.',
  },
  {
    id: 'q-pass-10',
    quizId: 'quiz-passwords',
    type: 'true_false',
    prompt: 'It is fine to share a one-time code with support staff who call you.',
    points: 10,
    correctAnswer: false,
    explanation: 'No legitimate support agent asks for a one-time code.',
  },

  // Everyday safety final
  {
    id: 'q-every-1',
    quizId: 'quiz-everyday',
    type: 'multiple_choice',
    prompt: 'The padlock in the address bar means:',
    options: [
      'The site is honest',
      'The connection is encrypted, not that the site is trustworthy',
      'The site cannot track you',
      'The site is government approved',
    ],
    points: 10,
    correctAnswer: 'The connection is encrypted, not that the site is trustworthy',
    explanation: 'Encryption protects the trip, not the destination.',
  },
  {
    id: 'q-every-2',
    quizId: 'quiz-everyday',
    type: 'true_false',
    prompt: 'https://example.com and https://examp1e.com are the same site.',
    points: 10,
    correctAnswer: false,
    explanation: 'A digit 1 in place of the letter l is a different domain.',
  },
  {
    id: 'q-every-3',
    quizId: 'quiz-everyday',
    type: 'multiple_choice',
    prompt: 'A pop-up says your device is infected and asks you to call a number. Best action?',
    options: [
      'Call the number',
      "Close the tab and run your device's own security check",
      'Download the offered cleaner',
      'Enter your card details',
    ],
    points: 10,
    correctAnswer: "Close the tab and run your device's own security check",
    explanation: 'Fake support pages create urgency to steal money and access.',
  },
  {
    id: 'q-every-4',
    quizId: 'quiz-everyday',
    type: 'fill_blank',
    prompt: "Before entering personal data, check the site's ___ in the address bar.",
    points: 10,
    correctAnswer: 'domain',
    acceptedAnswers: ['domain', 'address', 'url'],
    explanation: 'The registered domain tells you who controls the page.',
  },
  {
    id: 'q-every-5',
    quizId: 'quiz-everyday',
    type: 'multiple_choice',
    prompt: 'Which is the safest download source?',
    options: [
      'A random advertisement',
      'The official app store or vendor site',
      'An unexpected email attachment',
      'A pop-up offering a free cleaner',
    ],
    points: 10,
    correctAnswer: 'The official app store or vendor site',
    explanation: 'Official channels reduce the chance of bundled malware.',
  },
  {
    id: 'q-every-6',
    quizId: 'quiz-everyday',
    type: 'true_false',
    prompt: 'Public Wi-Fi is always safe if it asks for a password.',
    points: 10,
    correctAnswer: false,
    explanation: 'A shared password does not make the network trustworthy.',
  },
  {
    id: 'q-every-7',
    quizId: 'quiz-everyday',
    type: 'code_output',
    prompt: 'What does this print?',
    codeSnippet: "console.log(new URL('http://bank.example.com').protocol);",
    options: ['https:', 'http:', 'bank.example.com', '//'],
    points: 10,
    correctAnswer: 'http:',
    explanation: 'The protocol is http:, so the connection is not encrypted.',
  },
  {
    id: 'q-every-8',
    quizId: 'quiz-everyday',
    type: 'multiple_choice',
    prompt: 'A flashlight app asks for access to your contacts. What should you do?',
    options: [
      'Allow everything',
      'Deny the permission and consider a simpler app',
      'Share your contacts',
      'Ignore the prompt forever',
    ],
    points: 10,
    correctAnswer: 'Deny the permission and consider a simpler app',
    explanation: 'A flashlight has no legitimate need for contacts.',
  },
  {
    id: 'q-every-9',
    quizId: 'quiz-everyday',
    type: 'fill_blank',
    prompt: 'Only install apps from official ___ or trusted vendor sites.',
    points: 10,
    correctAnswer: 'stores',
    acceptedAnswers: ['stores', 'app stores', 'sources', 'marketplaces'],
    explanation: 'Official stores review apps and make removal easier.',
  },
  {
    id: 'q-every-10',
    quizId: 'quiz-everyday',
    type: 'true_false',
    prompt: 'Logging out of a shared computer is an important habit.',
    points: 10,
    correctAnswer: true,
    explanation: 'An open session can expose your account to the next person.',
  },
  ...contentExpansion.quizQuestions,
];

export const seedChallenges: SeedChallenge[] = [
  {
    id: 'chal-phish-invoice',
    slug: 'urgent-invoice',
    title: 'The urgent invoice',
    category: 'phishing',
    difficulty: 'beginner',
    answerType: 'identification',
    options: [],
    points: 100,
    prompt: 'Which domain is this message really sending you to? Enter it exactly.',
    payload: {
      type: 'email',
      from: 'Billing <billing@acme-invoices.co>',
      subject: 'FINAL NOTICE: invoice #4471',
      body: 'Your payment failed and your account will be suspended today.\n\nReview and pay now: https://acme-invoices.co/pay/4471\n\nAccounts Team',
    },
    flag: 'acme-invoices.co',
    acceptedFlags: ['acme-invoices.co', 'https://acme-invoices.co'],
    explanation: 'The domain acme-invoices.co is not your supplier. Urgency plus a payment link is the tell.',
    estimatedMinutes: 3,
    hints: [
      { id: 'hint-invoice-1', text: 'Read the link from the message body, not the display name.', pointCost: 10 },
      { id: 'hint-invoice-2', text: 'The domain is the part between https:// and the next slash.', pointCost: 20 },
    ],
  },
  {
    id: 'chal-phish-lookalike',
    slug: 'lookalike-login',
    title: 'The lookalike login',
    category: 'phishing',
    difficulty: 'beginner',
    answerType: 'multiple_choice',
    options: [
      { id: 'opt-a', label: 'secure-paypal.com' },
      { id: 'opt-b', label: 'secure-paypa1.com' },
      { id: 'opt-c', label: 'secure-paypall.com' },
      { id: 'opt-d', label: 'paypal-secure.com' },
    ],
    points: 120,
    prompt: 'Which hostname is the link really sending you to?',
    payload: {
      type: 'text',
      content: 'A message asks you to confirm a payment:\n\nhttps://secure-paypa1.com/login?next=verify',
    },
    flag: 'opt-b',
    explanation: 'The hostname is secure-paypa1.com. The digit 1 replaces the letter l in “paypal”.',
    estimatedMinutes: 3,
    hints: [
      { id: 'hint-lookalike-1', text: 'The hostname comes right after the protocol.', pointCost: 10 },
      { id: 'hint-lookalike-2', text: 'Stop at the first slash after the domain.', pointCost: 20 },
    ],
  },
  {
    id: 'chal-pass-reuse',
    slug: 'one-password-everywhere',
    title: 'One password everywhere',
    category: 'passwords',
    difficulty: 'beginner',
    answerType: 'multiple_choice',
    options: [
      { id: 'opt-a', label: 'Using the same password on several sites' },
      { id: 'opt-b', label: 'Choosing a password with symbols' },
      { id: 'opt-c', label: 'Writing the password down' },
      { id: 'opt-d', label: 'Changing the password every decade' },
    ],
    points: 100,
    prompt: 'What habit let one breach turn into several account takeovers?',
    payload: {
      type: 'logs',
      lines: [
        '2026-03-02 09:14 breach-notice  maya@example.com  Summer2026!',
        '2026-03-02 09:15 credential-stuff  mail.example.com  accepted',
        '2026-03-02 09:16 credential-stuff  shop.example.com  accepted',
        '2026-03-02 09:17 credential-stuff  bank.example.com  blocked (2FA)',
      ],
    },
    flag: 'opt-a',
    explanation: 'The same password was tried across sites. Unique passwords and 2FA break the chain.',
    estimatedMinutes: 4,
    hints: [
      { id: 'hint-reuse-1', text: 'Look at what the attacker reused between sites.', pointCost: 10 },
      { id: 'hint-reuse-2', text: 'Two words: the password was not unique.', pointCost: 20 },
    ],
  },
  {
    id: 'chal-pass-length',
    slug: 'rate-the-passphrase',
    title: 'Rate the passphrase',
    category: 'passwords',
    difficulty: 'beginner',
    answerType: 'multiple_choice',
    options: [
      { id: 'opt-a', label: 'Summer2026!' },
      { id: 'opt-b', label: 'P@ssw0rd' },
      { id: 'opt-c', label: 'correct-horse-battery-staple' },
      { id: 'opt-d', label: 'maya1234' },
    ],
    points: 80,
    prompt: 'Which option is the strongest passphrase?',
    payload: {
      type: 'text',
      content: 'A. Summer2026!\nB. P@ssw0rd\nC. correct-horse-battery-staple\nD. maya1234',
    },
    flag: 'opt-c',
    explanation: 'Four unrelated words give length and unpredictability that a short symbol swap cannot match.',
    estimatedMinutes: 2,
    hints: [
      { id: 'hint-length-1', text: 'Count characters before you look at symbols.', pointCost: 10 },
      { id: 'hint-length-2', text: 'The longest option is also the least predictable.', pointCost: 20 },
    ],
  },
  {
    id: 'chal-web-url',
    slug: 'decode-the-url',
    title: 'Decode the URL',
    category: 'web',
    difficulty: 'intermediate',
    answerType: 'identification',
    options: [],
    points: 100,
    prompt: 'Which domain will the browser actually visit? Enter the hostname.',
    payload: {
      type: 'code',
      language: 'text',
      code: 'https://login.microsoft.com@evil.example/verify',
    },
    flag: 'evil.example',
    explanation: 'Everything before the @ is user information. The real host is evil.example.',
    estimatedMinutes: 4,
    hints: [
      { id: 'hint-url-1', text: 'The @ symbol separates credentials from the host.', pointCost: 10 },
      { id: 'hint-url-2', text: 'Read the part after the @, up to the next slash.', pointCost: 20 },
    ],
  },
  {
    id: 'chal-web-padlock',
    slug: 'padlock-or-trap',
    title: 'Padlock or trap',
    category: 'web',
    difficulty: 'beginner',
    answerType: 'true_false',
    options: [
      { id: 'tf-true', label: 'True' },
      { id: 'tf-false', label: 'False' },
    ],
    points: 90,
    prompt: 'A page shows a padlock. Does that prove the site is legitimate?',
    payload: {
      type: 'text',
      content: 'The address bar shows a closed padlock and the page looks exactly like your bank.',
    },
    flag: 'tf-false',
    explanation: 'A padlock proves encryption, not honesty. Check the domain itself.',
    estimatedMinutes: 2,
    hints: [
      { id: 'hint-padlock-1', text: 'Think about what HTTPS protects.', pointCost: 10 },
      { id: 'hint-padlock-2', text: 'Encryption does not verify the owner’s intentions.', pointCost: 20 },
    ],
  },
  {
    id: 'chal-net-hotspot',
    slug: 'free-hotspot',
    title: 'The free hotspot',
    category: 'network',
    difficulty: 'beginner',
    answerType: 'identification',
    options: [],
    points: 110,
    prompt: 'The airport portal asks for your email password to “activate” the Wi-Fi. What should you never enter? One word.',
    payload: {
      type: 'text',
      content: 'AirportWiFi_Free\n\nTo continue, sign in with your email address and password.\n[ Email ] [ Password ] [ Connect ]',
    },
    flag: 'password',
    acceptedFlags: ['password', 'passphrase', 'credentials'],
    explanation: 'A captive portal may need an email, but never your account password.',
    estimatedMinutes: 2,
    hints: [
      { id: 'hint-hotspot-1', text: 'A network portal is not your email provider.', pointCost: 10 },
      { id: 'hint-hotspot-2', text: 'The field that should stay empty is the secret one.', pointCost: 20 },
    ],
  },
  {
    id: 'chal-net-dns',
    slug: 'follow-the-lookup',
    title: 'Follow the lookup',
    category: 'network',
    difficulty: 'intermediate',
    answerType: 'identification',
    options: [],
    points: 130,
    prompt: 'Which queried domain is a lookalike? Enter it exactly.',
    payload: {
      type: 'logs',
      lines: [
        'query  updates.microsoft.com',
        'query  cdn.microsoft.com',
        'query  updates.micros0ft.com',
        'query  login.microsoft.com',
      ],
    },
    flag: 'updates.micros0ft.com',
    explanation: 'micros0ft uses a zero instead of the letter o. The other queries match the real domain.',
    estimatedMinutes: 4,
    hints: [
      { id: 'hint-dns-1', text: 'Compare the domains character by character.', pointCost: 10 },
      { id: 'hint-dns-2', text: 'One letter has been replaced by a digit.', pointCost: 20 },
    ],
  },
  {
    id: 'chal-forensics-header',
    slug: 'email-header-detective',
    title: 'Email header detective',
    category: 'forensics',
    difficulty: 'intermediate',
    answerType: 'multiple_choice',
    options: [
      { id: 'opt-a', label: 'Reply-To' },
      { id: 'opt-b', label: 'From' },
      { id: 'opt-c', label: 'Return-Path' },
      { id: 'opt-d', label: 'Subject' },
    ],
    points: 140,
    prompt: 'Which header is most trustworthy for tracing the real sender?',
    payload: {
      type: 'email',
      from: 'Security <security@yourbank.com>',
      subject: 'Unusual sign-in',
      body: 'From: Security <security@yourbank.com>\nReply-To: helpdesk@yourbank-support.top\nReturn-Path: bounce@mail-relay.top',
    },
    flag: 'opt-c',
    explanation: 'Reply-To and From can be set by the sender. Return-Path reflects the envelope used for delivery.',
    estimatedMinutes: 4,
    hints: [
      { id: 'hint-header-1', text: 'One header is added by the mail system, not the author.', pointCost: 10 },
      { id: 'hint-header-2', text: 'It starts with the word “Return”.', pointCost: 20 },
    ],
  },
  {
    id: 'chal-social-otp',
    slug: 'verification-code-call',
    title: 'The verification code call',
    category: 'social',
    difficulty: 'beginner',
    answerType: 'true_false',
    options: [
      { id: 'tf-true', label: 'True' },
      { id: 'tf-false', label: 'False' },
    ],
    points: 120,
    prompt: 'A caller says they are from IT support and asks you to read out the code you just received. Should you read it?',
    payload: {
      type: 'text',
      content: 'Caller: “Hi, this is IT. We are testing your account. You should have received a six-digit code. Please read it to me.”',
    },
    flag: 'tf-false',
    explanation: 'A one-time code is the second lock on your account. No real support agent needs it.',
    estimatedMinutes: 2,
    hints: [
      { id: 'hint-otp-1', text: 'Ask why someone else would need your second factor.', pointCost: 10 },
      { id: 'hint-otp-2', text: 'The code proves it is you, not them.', pointCost: 20 },
    ],
  },
  ...contentExpansion.challenges,
];

export const seedExercises: SeedExercise[] = [
  {
    id: 'ex-url-safety',
    moduleId: 'mod-browsing',
    slug: 'https-only',
    title: 'Only trust encrypted URLs',
    language: 'javascript',
    kind: 'code',
    prompt:
      'Complete isSafeUrl(url) so it returns true only when the URL starts with https://. This exercise is checked by pattern, not executed.',
    starterCode:
      "function isSafeUrl(url) {\n  // Return true only for https URLs\n}\n\nconsole.log(isSafeUrl('https://example.com'));",
    solution: "function isSafeUrl(url) {\n  return url.startsWith('https://');\n}",
    hints: [
      'Use the startsWith method on the string.',
      'Return the comparison directly: return url.startsWith("https://");',
    ],
    xpReward: 60,
    validator: {
      required: ['https://', 'return', 'function isSafeUrl'],
      forbidden: ['http://'],
      minLength: 40,
      successMessage: 'Correct — your check accepts HTTPS and rejects plain HTTP.',
    },
  },
  {
    id: 'ex-pass-length',
    moduleId: 'mod-passwords',
    slug: 'twelve-characters',
    title: 'Enforce a length floor',
    language: 'javascript',
    kind: 'code',
    prompt:
      'Complete isStrongPassword(value) so it returns true only when the password is at least 12 characters. This exercise is checked by pattern, not executed.',
    starterCode:
      'function isStrongPassword(value) {\n  // Return true when value has at least 12 characters\n}\n\nconsole.log(isStrongPassword("correct-horse"));',
    solution: 'function isStrongPassword(value) {\n  return value.length >= 12;\n}',
    hints: [
      'Read the length property of the string.',
      'Return value.length >= 12;',
    ],
    xpReward: 60,
    validator: {
      required: ['length', '12', 'return', 'function isStrongPassword'],
      forbidden: ['eval('],
      minLength: 40,
      successMessage: 'Correct — twelve characters is your minimum.',
    },
  },
  {
    id: 'ex-sender-domain',
    moduleId: 'mod-phishing',
    slug: 'sender-domain',
    title: 'Extract the sender domain',
    language: 'javascript',
    kind: 'code',
    prompt:
      'Complete senderDomain(address) so it returns the part of the address after the @. This exercise is checked by pattern, not executed.',
    starterCode:
      'function senderDomain(address) {\n  // Return the text after the @\n}\n\nconsole.log(senderDomain("security@yourbank.com"));',
    solution: 'function senderDomain(address) {\n  return address.split("@")[1];\n}',
    hints: [
      'Split the address on the @ symbol.',
      'Return the second part after the split: index 1.',
    ],
    xpReward: 60,
    validator: {
      required: ['split', 'return', 'function senderDomain'],
      forbidden: ['eval('],
      minLength: 40,
      successMessage: 'Correct — the domain after the @ is the part that matters.',
    },
  },
  {
    id: 'ex-redact-email',
    moduleId: 'mod-privacy',
    slug: 'redact-email',
    title: 'Redact before sharing',
    language: 'javascript',
    kind: 'code',
    prompt:
      'Complete redactEmail(value) so it replaces the personal part of the address with “hidden”, keeping the domain. This exercise is checked by pattern, not executed.',
    starterCode:
      'function redactEmail(value) {\n  // Replace the local part with "hidden"\n}\n\nconsole.log(redactEmail("maya@example.com"));',
    solution: 'function redactEmail(value) {\n  return "hidden@" + value.split("@")[1];\n}',
    hints: [
      'Split the address and keep the part after the @.',
      'Return the domain with hidden prefixed to it.',
    ],
    xpReward: 60,
    validator: {
      required: ['hidden', 'return', 'function redactEmail'],
      forbidden: ['eval('],
      minLength: 40,
      successMessage: 'Correct — the domain stays useful, the identity stays private.',
    },
  },
  {
    id: 'ex-prog-java-fill',
    moduleId: 'mod-prog-java',
    slug: 'java-variable-type',
    title: 'Declare a Java variable',
    language: 'java',
    kind: 'fill-in-the-blank',
    prompt: 'Fill the blank with the Java type for a whole number: ____ age = 12;',
    starterCode: `public class Main {
  public static void main(String[] args) {
    ____ age = 12;
  }
}`,
    solution: 'int',
    hints: [
      'Whole numbers use a primitive Java type.',
      'The missing word is int.',
    ],
    xpReward: 60,
    validator: {
      minLength: 3,
      successMessage: 'Correct — int declares a whole number in Java.',
    },
  },
  {
    id: 'ex-prog-java-fix-condition',
    moduleId: 'mod-prog-java',
    slug: 'java-fix-condition',
    title: 'Fix the Java condition',
    language: 'java',
    kind: 'fix-the-bug',
    prompt: 'A score of exactly 50 should earn the bonus. Fix the comparison so it reads “at least 50”.',
    starterCode: `public class Main {
  public static void main(String[] args) {
    int score = 50;
    if (score < 50) {
      System.out.println("Bonus earned");
    }
  }
}`,
    solution: `public class Main {
  public static void main(String[] args) {
    int score = 50;
    if (score >= 50) {
      System.out.println("Bonus earned");
    }
  }
}`,
    hints: [
      '“At least” includes the number itself.',
      'Replace < with the greater-than-or-equal operator >=.',
    ],
    xpReward: 60,
    validator: {
      required: ['score >= 50'],
      forbidden: ['score < 50'],
      minLength: 40,
      successMessage: 'Fixed — 50 now earns the bonus.',
    },
  },
  {
    id: 'ex-prog-java-arrange',
    moduleId: 'mod-prog-java',
    slug: 'java-arrange-program',
    title: 'Arrange the Java program',
    language: 'java',
    kind: 'arrange-code',
    prompt: 'Tap these lines in the order a Java program needs. Do not type anything.',
    starterCode: `  }
    System.out.println("Hello Java");
}
public class Main {
  public static void main(String[] args) {`,
    solution: `public class Main {
  public static void main(String[] args) {
    System.out.println("Hello Java");
  }
}`,
    hints: [
      'A Java file opens with a class declaration.',
      'The main method comes next, then its print statement, then the closing braces.',
    ],
    xpReward: 60,
    validator: {
      minLength: 1,
      successMessage: 'Correct order — the class wraps main, and main wraps the print.',
    },
  },
  {
    id: 'ex-prog-java-fix-string',
    moduleId: 'mod-prog-java',
    slug: 'java-fix-string',
    title: 'Fix the Java string check',
    language: 'java',
    kind: 'fix-the-bug',
    prompt: 'Fix the text comparison so the greeting is printed. Compare the value, not object identity.',
    starterCode: `public class Main {
  public static void main(String[] args) {
    String name = "Bro";
    if (name == "Bro") {
      System.out.println("Hello");
    }
  }
}`,
    solution: `public class Main {
  public static void main(String[] args) {
    String name = "Bro";
    if (name.equals("Bro")) {
      System.out.println("Hello");
    }
  }
}`,
    hints: [
      'Java text is compared with a method.',
      'Use name.equals("Bro") inside the condition.',
    ],
    xpReward: 60,
    validator: {
      required: ['name.equals("Bro")'],
      forbidden: ['name == "Bro"'],
      minLength: 40,
      successMessage: 'Fixed — .equals compares the text value.',
    },
  },
  {
    id: 'ex-prog-python-fill',
    moduleId: 'mod-prog-python',
    slug: 'python-loop-count',
    title: 'Complete the Python loop',
    language: 'python',
    kind: 'fill-in-the-blank',
    prompt: 'Fill the blank so the loop runs three times: for i in range(____):',
    starterCode: `for i in range(____):
    print(i)`,
    solution: '3',
    hints: [
      'range(n) counts from 0 up to but not including n.',
      'Use the number 3.',
    ],
    xpReward: 60,
    validator: {
      minLength: 1,
      successMessage: 'Correct — range(3) prints three numbers.',
    },
  },
  {
    id: 'ex-prog-python-fix-condition',
    moduleId: 'mod-prog-python',
    slug: 'python-fix-condition',
    title: 'Fix the Python condition',
    language: 'python',
    kind: 'fix-the-bug',
    prompt: 'A score of 18 or more should pass. Fix the condition without changing the assignment.',
    starterCode: `score = 18
if score = 18:
    print("Pass")`,
    solution: `score = 18
if score >= 18:
    print("Pass")`,
    hints: [
      'A single equals sign assigns; a condition needs a comparison.',
      'Use the greater-than-or-equal operator >=.',
    ],
    xpReward: 60,
    validator: {
      required: ['score >= 18'],
      forbidden: ['if score = 18:'],
      minLength: 15,
      successMessage: 'Fixed — the condition now allows any score of 18 or more.',
    },
  },
  {
    id: 'ex-prog-python-arrange',
    moduleId: 'mod-prog-python',
    slug: 'python-arrange-loop',
    title: 'Arrange the Python loop',
    language: 'python',
    kind: 'arrange-code',
    prompt: 'Tap these lines into a working Python program. Keep the indentation.',
    starterCode: `for name in names:
names = ["Ada", "Lin"]
    print(name)`,
    solution: `names = ["Ada", "Lin"]
for name in names:
    print(name)`,
    hints: [
      'Create the list before you loop over it.',
      'The indented print line belongs inside the for loop.',
    ],
    xpReward: 60,
    validator: {
      minLength: 1,
      successMessage: 'Correct order — define the list, loop, then print each name.',
    },
  },
  {
    id: 'ex-prog-python-fix-indent',
    moduleId: 'mod-prog-python',
    slug: 'python-fix-indent',
    title: 'Fix the Python indentation',
    language: 'python',
    kind: 'fix-the-bug',
    prompt: 'The return line must belong to greet(). Indent it with four spaces.',
    starterCode: `def greet(name):
return "Hello " + name

print(greet("Bro"))`,
    solution: `def greet(name):
    return "Hello " + name

print(greet("Bro"))`,
    hints: [
      'Python uses indentation instead of braces.',
      'Put four spaces before return.',
    ],
    xpReward: 60,
    validator: {
      required: ['    return "Hello " + name'],
      minLength: 25,
      successMessage: 'Fixed — the return is now inside the function.',
    },
  },
  {
    id: 'ex-prog-css-fill',
    moduleId: 'mod-prog-css',
    slug: 'css-fill-color',
    title: 'Fill the CSS colour',
    language: 'css',
    kind: 'fill-in-the-blank',
    prompt: 'Fill the blank with a CSS colour keyword: h1 { color: ____; }',
    starterCode: `h1 {
  color: ____;
}`,
    solution: 'blue',
    hints: [
      'CSS accepts named colours such as red, green and blue.',
      'The missing word is blue.',
    ],
    xpReward: 60,
    validator: {
      minLength: 3,
      successMessage: 'Correct — blue is a valid CSS colour keyword.',
    },
  },
  {
    id: 'ex-prog-css-fix-property',
    moduleId: 'mod-prog-css',
    slug: 'css-fix-property',
    title: 'Fix the CSS property',
    language: 'css',
    kind: 'fix-the-bug',
    prompt: 'The background colour is misspelled, so the browser ignores it. Fix the property name.',
    starterCode: `.box {
  backgroud-color: red;
  padding: 8px;
}`,
    solution: `.box {
  background-color: red;
  padding: 8px;
}`,
    hints: [
      'The property name has two words: background and colour.',
      'Spell it background-color.',
    ],
    xpReward: 60,
    validator: {
      required: ['background-color: red;'],
      forbidden: ['backgroud-color'],
      minLength: 15,
      successMessage: 'Fixed — the browser will now paint the background red.',
    },
  },
  {
    id: 'ex-prog-css-arrange',
    moduleId: 'mod-prog-css',
    slug: 'css-arrange-rule',
    title: 'Arrange the CSS rule',
    language: 'css',
    kind: 'arrange-code',
    prompt: 'Tap these lines into a valid CSS rule.',
    starterCode: `  color: white;
}
.card {
  padding: 12px;
  background-color: navy;`,
    solution: `.card {
  background-color: navy;
  color: white;
  padding: 12px;
}`,
    hints: [
      'A CSS rule starts with a selector and an opening brace.',
      'Declarations go inside the braces, and the closing brace comes last.',
    ],
    xpReward: 60,
    validator: {
      minLength: 1,
      successMessage: 'Correct order — selector, declarations, then closing brace.',
    },
  },
  {
    id: 'ex-prog-css-fix-size',
    moduleId: 'mod-prog-css',
    slug: 'css-fix-font-size',
    title: 'Fix the CSS font size',
    language: 'css',
    kind: 'fix-the-bug',
    prompt: 'font-size needs a unit. Fix the value so paragraphs render at 16 pixels.',
    starterCode: `p {
  font-size: 16;
}`,
    solution: `p {
  font-size: 16px;
}`,
    hints: [
      'CSS lengths such as this one use px.',
      'Write 16px, not 16.',
    ],
    xpReward: 60,
    validator: {
      required: ['font-size: 16px;'],
      forbidden: ['font-size: 16;'],
      minLength: 10,
      successMessage: 'Fixed — 16px is a complete CSS length.',
    },
  },
  {
    id: 'ex-prog-html-fill',
    moduleId: 'mod-prog-html',
    slug: 'html-fill-heading',
    title: 'Fill the HTML heading',
    language: 'html',
    kind: 'fill-in-the-blank',
    prompt: 'Fill the blank with the heading level so this is the main heading: <h_>Title</h_>',
    starterCode: '<h_>Title</h_>',
    solution: '1',
    hints: [
      'Headings run from h1 (largest) to h6 (smallest).',
      'The main heading uses level 1.',
    ],
    xpReward: 60,
    validator: {
      minLength: 1,
      successMessage: 'Correct — h1 is the main heading.',
    },
  },
  {
    id: 'ex-prog-html-fix-link',
    moduleId: 'mod-prog-html',
    slug: 'html-fix-link',
    title: 'Fix the HTML link',
    language: 'html',
    kind: 'fix-the-bug',
    prompt: 'The link attribute is misspelled. Fix it so the anchor points to the URL.',
    starterCode: '<a herf="https://example.com">Example</a>',
    solution: '<a href="https://example.com">Example</a>',
    hints: [
      'Links use an attribute named h-r-e-f.',
      'Spell it href.',
    ],
    xpReward: 60,
    validator: {
      required: ['href="https://example.com"'],
      forbidden: ['herf='],
      minLength: 10,
      successMessage: 'Fixed — the anchor now uses href.',
    },
  },
  {
    id: 'ex-prog-html-arrange',
    moduleId: 'mod-prog-html',
    slug: 'html-arrange-page',
    title: 'Arrange the HTML page',
    language: 'html',
    kind: 'arrange-code',
    prompt: 'Tap these tags into the order a simple web page needs.',
    starterCode: `    <p>Hello HTML</p>
</html>
<html>
  <head><title>My page</title></head>
  </body>
  <body>`,
    solution: `<html>
  <head><title>My page</title></head>
  <body>
    <p>Hello HTML</p>
  </body>
</html>`,
    hints: [
      'The html element wraps the head and the body.',
      'The paragraph belongs inside body, and html closes last.',
    ],
    xpReward: 60,
    validator: {
      minLength: 1,
      successMessage: 'Correct order — a complete, well-shaped HTML page.',
    },
  },
  {
    id: 'ex-prog-html-fix-image',
    moduleId: 'mod-prog-html',
    slug: 'html-fix-image',
    title: 'Fix the HTML image',
    language: 'html',
    kind: 'fix-the-bug',
    prompt: 'The image source attribute is misspelled. Fix it so the picture can load.',
    starterCode: '<img scr="cat.png" alt="Cat">',
    solution: '<img src="cat.png" alt="Cat">',
    hints: [
      'Images use a source attribute.',
      'Spell it src.',
    ],
    xpReward: 60,
    validator: {
      required: ['src="cat.png"'],
      forbidden: ['scr='],
      minLength: 10,
      successMessage: 'Fixed — the image now uses src.',
    },
  },
  ...contentExpansion.exercises,
];

export const seedBadges: SeedBadge[] = [
  {
    id: 'badge-first-lesson',
    slug: 'first-step',
    title: 'First step',
    description: 'Complete your first lesson.',
    icon: 'footprints',
  },
  {
    id: 'badge-phish-spotter',
    slug: 'phish-spotter',
    title: 'Phish spotter',
    description: 'Pass the phishing quiz.',
    icon: 'mail-check',
  },
  {
    id: 'badge-streak-7',
    slug: 'seven-day-streak',
    title: 'Seven-day streak',
    description: 'Learn seven days in a row.',
    icon: 'flame',
  },
  {
    id: 'badge-quiz-ace',
    slug: 'quiz-ace',
    title: 'Quiz ace',
    description: 'Score 100% on any quiz.',
    icon: 'award',
  },
  {
    id: 'badge-module-master',
    slug: 'module-master',
    title: 'Module master',
    description: 'Complete every lesson in a module.',
    icon: 'layers',
  },
  {
    id: 'badge-first-catch',
    slug: 'first-catch',
    title: 'First catch',
    description: 'Solve your first challenge.',
    icon: 'crosshair',
  },
  {
    id: 'badge-code-starter',
    slug: 'code-starter',
    title: 'Code starter',
    description: 'Solve your first programming problem.',
    icon: 'code-xml',
  },
  {
    id: 'badge-bug-squasher',
    slug: 'bug-squasher',
    title: 'Bug squasher',
    description: 'Solve five fix-the-bug programming problems.',
    icon: 'bug',
  },
  ...contentExpansion.badges,
];

/**
 * Demo peers have a lifetime total and a separate weekly total so the two
 * leaderboard tabs show different (but plausible) numbers. Real backends
 * derive both from xp_events.
 */
export const demoCompetitors = [
  { userId: 'demo-lina', displayName: 'Lina Park', initials: 'LP', xp: 1980, weeklyXp: 320 },
  { userId: 'demo-omar', displayName: 'Omar Haddad', initials: 'OH', xp: 1740, weeklyXp: 280 },
  { userId: 'demo-sofia', displayName: 'Sofia Reyes', initials: 'SR', xp: 1610, weeklyXp: 240 },
  { userId: 'demo-noah', displayName: 'Noah Kim', initials: 'NK', xp: 1420, weeklyXp: 210 },
  { userId: 'demo-ada', displayName: 'Ada Mensah', initials: 'AM', xp: 1180, weeklyXp: 180 },
  { userId: 'demo-liam', displayName: 'Liam Novak', initials: 'LN', xp: 990, weeklyXp: 140 },
  { userId: 'demo-zara', displayName: 'Zara Ali', initials: 'ZA', xp: 860, weeklyXp: 90 },
  { userId: 'demo-eli', displayName: 'Eli Costa', initials: 'EC', xp: 720, weeklyXp: 60 },
] as const;
