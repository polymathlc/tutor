'use strict';

const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getAppCheck } = require('firebase-admin/app-check');
const { getFirestore } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');
const { onRequest } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineSecret } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const WebSocket = require('ws');
const { createLiveService } = require('./live-service');
const { createRepository } = require('./live-repository');
const { createProvider } = require('./live-provider');
const { createGameService } = require('./gamification-service');
const { createGameRepository } = require('./gamification-repository');
const { createGameProvider } = require('./gamification-provider');
const { createTeachService } = require('./fast-tutor-service');
const { createTeachRepository } = require('./fast-tutor-repository');
const { createTeachProvider } = require('./fast-tutor-provider');
const { createCentreService } = require('./centre-admin-service');
const { createCentreRepository } = require('./centre-admin-repository');
const { createSampleRepository, createSampleService, BUCKET } = require('./sample-materials-service');
const { createSampleQuestionService } = require('./sample-questions');
const { createConsultService, createConsultRepository } = require('./consult-service');
const { createPaperService } = require('./paper-fetch-service');
const { createAskService, createAskRepository, createAskProvider } = require('./ask-service');
const { createSummaryService, createSummaryRepository } = require('./lesson-summary-service');
const Taught = require('./taught.cjs');
const { createCleanService, createCleanRepository, createCleanProvider } = require('./mistake-clean-service');
const { createPlanGuard, createPlanRepository } = require('./papers-plan-guard');

initializeApp();
// 💳 Polymath Papers: an account that needs a plan and has none is told so here, before any
// service answers it. Everybody else, and all of Study Buddy, goes through as before.
const plan = createPlanGuard({ auth: getAuth(), repository: createPlanRepository(getFirestore()), report: code => logger.warn(code) });
const openaiKey = defineSecret('OPENAI_API_KEY');
const geminiKey = defineSecret('GEMINI_API_KEY');
const kimiKey = defineSecret('MOONSHOT_API_KEY');
// 🧠 What Mr Chung taught ChungGPT on /trainer: read on the server, at most once a minute, and
// never sent to a page (taught.cjs, the same file as in polymathlc/cer trainer-function).
const taught = Taught.createTaught({ read: async path => { const s = await getFirestore().doc(path).get(); return s.exists ? s.data() : null; } });
const textProviderOptions = { apiKey: () => openaiKey.value(), geminiApiKey: () => geminiKey.value(), kimiApiKey: () => kimiKey.value() };
const service = createLiveService({
  auth: plan.auth, appCheck: getAppCheck(), repository: createRepository(getFirestore()),
  provider: createProvider({ apiKey: () => openaiKey.value(), connect: (url, options) => new WebSocket(url, options) }),
  report: code => logger.warn(code)
});

exports.studyBuddyLive = onRequest({
  region: 'us-central1', secrets: [openaiKey], timeoutSeconds: 60,
  maxInstances: 5, concurrency: 20, memory: '256MiB', invoker: 'public'
}, plan.guard(service.handler));

// Browser timers are for the UI only. This separate server sweep also ends
// abandoned calls, with up to a scheduler interval of normal timing slack.
// Both functions must be deployed together. A failed close is retried.
exports.studyBuddyLiveCleanup = onSchedule({
  region: 'us-central1', secrets: [openaiKey], schedule: 'every 1 minutes',
  timeZone: 'Asia/Singapore', timeoutSeconds: 180, maxInstances: 1,
  memory: '256MiB', retryCount: 3, minBackoffSeconds: 10, maxBackoffSeconds: 60
}, service.sweep);

const gameService = createGameService({
  auth: plan.auth, appCheck: getAppCheck(), repository: createGameRepository(getFirestore()),
  provider: createGameProvider(textProviderOptions),
  report: code => logger.warn(code)
});
exports.studyBuddyGame = onRequest({
  region: 'us-central1', secrets: [openaiKey, geminiKey, kimiKey], timeoutSeconds: 60,
  maxInstances: 5, concurrency: 20, memory: '256MiB', invoker: 'public'
}, plan.guard(gameService.handler));

const teachService = createTeachService({
  auth: plan.auth, appCheck: getAppCheck(), repository: createTeachRepository(getFirestore()),
  provider: createTeachProvider(textProviderOptions), taught,
  report: code => logger.warn(code)
});
exports.studyBuddyTeach = onRequest({
  region: 'us-central1', secrets: [openaiKey, geminiKey, kimiKey], timeoutSeconds: 180,
  minInstances: 1, maxInstances: 5, concurrency: 20, memory: '512MiB', invoker: 'public'
}, plan.guard(teachService.handler));

// ⚡ The marking, hints and chat, answered as they are written. The same ChatGPT
// call and the same daily allowance as `askOpenAi` in polymathlc/math, which is
// still there and still answers whenever this one cannot.
const askService = createAskService({
  auth: plan.auth, appCheck: getAppCheck(), repository: createAskRepository(getFirestore()),
  provider: createAskProvider({ apiKey: () => openaiKey.value() }), taught, report: code => logger.warn(code)
});
exports.studyBuddyAsk = onRequest({
  region: 'us-central1', secrets: [openaiKey], timeoutSeconds: 240,
  maxInstances: 5, concurrency: 40, memory: '512MiB', invoker: 'public'
}, plan.guard(askService.handler));

// ✨ Every mistake through Rapid add Plus's steps: the page read on GPT-6.3 Astra
// (Gemini, then Kimi, behind it), the crop looked at again, the redraw checked
// against the paper. The prompts, the models and the allowance are the server's.
const cleanService = createCleanService({
  auth: plan.auth, appCheck: getAppCheck(), repository: createCleanRepository(getFirestore()),
  run: createCleanProvider({ openaiKey: () => openaiKey.value(), geminiKey: () => geminiKey.value(), kimiKey: () => kimiKey.value(), report: code => logger.warn(code) }),
  report: code => logger.warn(code)
});
exports.studyBuddyMistake = onRequest({
  region: 'us-central1', secrets: [openaiKey, geminiKey, kimiKey], timeoutSeconds: 240,
  maxInstances: 5, concurrency: 20, memory: '512MiB', invoker: 'public'
}, plan.guard(cleanService.handler));

const centreService = createCentreService({
  auth: getAuth(), appCheck: getAppCheck(), repository: createCentreRepository(getFirestore(), getAuth()),
  report: code => logger.warn(code)
});
exports.studyBuddyCentre = onRequest({
  region: 'us-central1', timeoutSeconds: 60,
  maxInstances: 3, concurrency: 10, memory: '256MiB', invoker: 'public'
}, centreService.handler);

// 🙋 Consult: queues ONE email to the teacher for a consult the caller owns.
// No secret: delivery is the Trigger Email extension's, reading a server-only
// collection, and the recipient is a constant in consult-service.js.
const consultService = createConsultService({
  auth: plan.auth, appCheck: getAppCheck(), repository: createConsultRepository(getFirestore()),
  report: code => logger.warn(code)
});
exports.studyBuddyConsult = onRequest({
  region: 'us-central1', timeoutSeconds: 30,
  maxInstances: 3, concurrency: 20, memory: '256MiB', invoker: 'public'
}, plan.guard(consultService.handler, { studentsOnly: true }));

// 📝 Summary: emails every question's video solution, in words, with a link to
// each video. The words are read off the worksheet's own documents; the
// browser sends the worksheet's id and the addresses. Same mail queue as the
// consult email, because the Trigger Email extension watches one collection.
const summaryService = createSummaryService({
  auth: getAuth(), appCheck: getAppCheck(), repository: createSummaryRepository(getFirestore()),
  report: code => logger.warn(code)
});
exports.studyBuddySummary = onRequest({
  region: 'us-central1', timeoutSeconds: 30,
  maxInstances: 3, concurrency: 20, memory: '256MiB', invoker: 'public'
}, summaryService.handler);

// Public trials have their own short-lived sessions and finite budget. The
// existing signed-in worksheet services retain their authentication policies.
const sampleService = createSampleService({
  auth: getAuth(), repository: createSampleRepository(getFirestore()),
  liveProvider: createProvider({ apiKey: () => openaiKey.value(), connect: (url, options) => new WebSocket(url, options) }),
  teachProvider: createTeachProvider(textProviderOptions),
  questionService: createSampleQuestionService({ db: getFirestore(), providerOptions: textProviderOptions }),
  bucket: getStorage().bucket(BUCKET), report: code => logger.warn(code)
});
exports.studyBuddySample = onRequest({
  region: 'us-central1', secrets: [openaiKey, geminiKey, kimiKey], timeoutSeconds: 120,
  maxInstances: 3, concurrency: 10, memory: '512MiB', invoker: 'public'
}, sampleService.handler);
exports.sampleMaterialsAdmin = onRequest({
  region: 'us-central1', timeoutSeconds: 120, maxInstances: 2,
  concurrency: 10, memory: '512MiB', invoker: 'public'
}, sampleService.adminHandler);
exports.studyBuddySampleCleanup = onSchedule({
  region: 'us-central1', secrets: [openaiKey], schedule: 'every 1 minutes',
  timeZone: 'Asia/Singapore', timeoutSeconds: 180, maxInstances: 1,
  memory: '256MiB', retryCount: 3, minBackoffSeconds: 10, maxBackoffSeconds: 60
}, sampleService.sweep);

// 🔎 Find an exam paper: fetches ONE paper the signed-in person pasted the
// link of (an SG Exam paper page or a Google Drive / Docs link), checks it is
// a PDF and hands it back, so it can be uploaded without a download first.
// No secret. The hosts it may reach are a fixed list in paper-fetch-service.js.
const paperService = createPaperService({
  auth: plan.auth, appCheck: getAppCheck(), report: code => logger.warn(code)
});
exports.studyBuddyPaper = onRequest({
  region: 'us-central1', timeoutSeconds: 60,
  maxInstances: 3, concurrency: 10, memory: '512MiB', invoker: 'public'
}, plan.guard(paperService.handler));
