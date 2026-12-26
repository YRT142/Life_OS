import {
  findActiveLicenseForUser,
  getAuthenticatedUser,
  getSupabaseAdmin,
} from './_lib/supabaseAdmin.js';
import {
  normalizeBlueprintObject,
  type CopilotContextPayload,
  type CopilotHistoryTurn,
  type CopilotRequestBody,
  type CopilotResponse,
  type CopilotTask,
  type CopilotTimeBlock,
} from './_lib/blueprint.js';

declare const process: {
  env: Record<string, string | undefined>;
};

// Minimal Vercel Serverless Request/Response interfaces (zero extra npm deps)
interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
}

interface VercelRes {
  status: (code: number) => VercelRes;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
}

// Lightweight per-IP sliding-window rate limiter (20 requests / 60s)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, number[]>();

// Lightweight daily per-user usage counter to protect Gemini API quota
// (Client-side JSON Blueprint Imports run locally and never count toward this limit)
const dailyUsage = new Map<string, { day: string; count: number }>();

function checkDailyQuota(userId: string): { allowed: boolean; limit: number } {
  const rawLimit = Number(process.env.DAILY_AI_LIMIT ?? '30');
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.round(rawLimit) : 30;
  const todayUtc = new Date().toISOString().slice(0, 10);

  if (dailyUsage.size > 1000) {
    for (const [k, v] of dailyUsage.entries()) {
      if (v.day !== todayUtc) dailyUsage.delete(k);
    }
  }

  const cur = dailyUsage.get(userId);
  if (!cur || cur.day !== todayUtc) {
    dailyUsage.set(userId, { day: todayUtc, count: 1 });
    return { allowed: true, limit };
  }
  if (cur.count >= limit) {
    return { allowed: false, limit };
  }
  cur.count += 1;
  return { allowed: true, limit };
}

function isRateLimited(key: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const prev = rateBuckets.get(key) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_WINDOW_MS);

  // Prune stale buckets occasionally
  if (rateBuckets.size > 500) {
    for (const [k, list] of rateBuckets.entries()) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) {
        rateBuckets.delete(k);
      }
    }
  }

  if (recent.length >= RATE_MAX_REQUESTS) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000));
    rateBuckets.set(key, recent);
    return { limited: true, retryAfterSec };
  }

  recent.push(now);
  rateBuckets.set(key, recent);
  return { limited: false, retryAfterSec: 0 };
}

function getClientIp(req: VercelReq): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  if (Array.isArray(fwd) && fwd[0]) {
    return fwd[0].split(',')[0].trim();
  }
  return req.socket?.remoteAddress ?? 'unknown';
}

const TIME_BLOCK_SCHEMA = {
  type: 'OBJECT',
  required: ['title', 'startTime', 'durationMin', 'category'],
  properties: {
    title: { type: 'STRING' },
    startTime: { type: 'STRING', description: '24-hour HH:MM format, e.g. 14:30' },
    durationMin: { type: 'INTEGER' },
    category: { type: 'STRING', enum: ['deep', 'health', 'personal', 'admin'] },
    notes: { type: 'STRING' },
  },
};

const TASK_SCHEMA = {
  type: 'OBJECT',
  required: ['title', 'category', 'priority', 'subtasks'],
  properties: {
    title: { type: 'STRING' },
    project: { type: 'STRING' },
    category: { type: 'STRING', enum: ['deep', 'health', 'personal', 'admin'] },
    priority: {
      type: 'STRING',
      enum: ['urgent-important', 'important', 'urgent', 'normal'],
    },
    estimateMin: { type: 'INTEGER' },
    subtasks: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
  },
};

const COPILOT_JSON_SCHEMA = {
  type: 'OBJECT',
  required: ['reply', 'analysis', 'proposedChanges', 'suggestions'],
  properties: {
    reply: { type: 'STRING' },
    analysis: {
      type: 'OBJECT',
      required: [
        'totalPlannedMinutes',
        'estimatedBedtime',
        'estimatedSleepHours',
        'overloadWarning',
      ],
      properties: {
        totalPlannedMinutes: { type: 'INTEGER' },
        estimatedBedtime: { type: 'STRING', description: '24-hour HH:MM format, e.g. 23:30' },
        estimatedSleepHours: { type: 'NUMBER' },
        overloadWarning: { type: 'STRING', nullable: true },
      },
    },
    proposedChanges: {
      type: 'OBJECT',
      required: ['timeBlocks', 'tasks'],
      properties: {
        timeBlocks: { type: 'ARRAY', items: TIME_BLOCK_SCHEMA },
        tasks: { type: 'ARRAY', items: TASK_SCHEMA },
        topThree: {
          type: 'ARRAY',
          items: { type: 'STRING' },
        },
        habitsOrTargets: {
          type: 'OBJECT',
          properties: {
            moveTargetMin: { type: 'INTEGER' },
            sleepTargetHrs: { type: 'NUMBER' },
            waterTargetMl: { type: 'INTEGER' },
          },
        },
      },
    },
    suggestions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['type', 'title', 'detail'],
        properties: {
          type: { type: 'STRING', enum: ['warning', 'optimization', 'energy'] },
          title: { type: 'STRING' },
          detail: { type: 'STRING' },
        },
      },
    },
    optimizedAlternative: {
      type: 'OBJECT',
      required: ['reason', 'timeBlocks', 'tasks'],
      properties: {
        reason: { type: 'STRING' },
        timeBlocks: { type: 'ARRAY', items: TIME_BLOCK_SCHEMA },
        tasks: { type: 'ARRAY', items: TASK_SCHEMA },
      },
    },
  },
};

const BLUEPRINT_DAY_BLOCK_ARRAY = {
  type: 'ARRAY',
  items: TIME_BLOCK_SCHEMA,
};

const BLUEPRINT_MINDMAP_LEAF = {
  type: 'OBJECT',
  required: ['title', 'children'],
  properties: {
    title: { type: 'STRING' },
    color: { type: 'STRING' },
    children: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['title', 'children'],
        properties: {
          title: { type: 'STRING' },
          children: { type: 'ARRAY', items: { type: 'OBJECT', properties: { title: { type: 'STRING' } } } },
        },
      },
    },
  },
};

const BLUEPRINT_JSON_SCHEMA = {
  type: 'OBJECT',
  required: [
    'schemaVersion',
    'summary',
    'year2027',
    'weeklyTemplate',
    'tasksAndProjects',
    'topThreeToday',
    'habits',
    'avoidanceStreaks',
    'targets',
    'mindMap',
  ],
  properties: {
    schemaVersion: { type: 'STRING', enum: ['LIFEOS_BLUEPRINT_V1'] },
    summary: {
      type: 'OBJECT',
      required: ['headline', 'coachingNotes', 'overloadWarnings'],
      properties: {
        headline: { type: 'STRING' },
        coachingNotes: { type: 'ARRAY', items: { type: 'STRING' } },
        overloadWarnings: { type: 'ARRAY', items: { type: 'STRING' } },
      },
    },
    year2027: {
      type: 'OBJECT',
      required: ['anchorWord', 'northStar', 'lifeWheel', 'yearlyGoals'],
      properties: {
        anchorWord: { type: 'STRING' },
        northStar: { type: 'STRING' },
        lifeWheel: {
          type: 'OBJECT',
          required: ['mind', 'money', 'family', 'growth', 'body', 'work', 'love'],
          properties: {
            mind: { type: 'INTEGER' },
            money: { type: 'INTEGER' },
            family: { type: 'INTEGER' },
            growth: { type: 'INTEGER' },
            body: { type: 'INTEGER' },
            work: { type: 'INTEGER' },
            love: { type: 'INTEGER' },
          },
        },
        yearlyGoals: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            required: ['title', 'pillar', 'targetMetric', 'quarters'],
            properties: {
              title: { type: 'STRING' },
              pillar: { type: 'STRING' },
              targetMetric: { type: 'STRING' },
              quarters: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  required: ['quarter', 'milestone', 'monthlyTargets'],
                  properties: {
                    quarter: { type: 'STRING', enum: ['Q1', 'Q2', 'Q3', 'Q4'] },
                    milestone: { type: 'STRING' },
                    monthlyTargets: { type: 'ARRAY', items: { type: 'STRING' } },
                  },
                },
              },
            },
          },
        },
      },
    },
    weeklyTemplate: {
      type: 'OBJECT',
      required: ['days'],
      properties: {
        days: {
          type: 'OBJECT',
          required: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
          properties: {
            mon: BLUEPRINT_DAY_BLOCK_ARRAY,
            tue: BLUEPRINT_DAY_BLOCK_ARRAY,
            wed: BLUEPRINT_DAY_BLOCK_ARRAY,
            thu: BLUEPRINT_DAY_BLOCK_ARRAY,
            fri: BLUEPRINT_DAY_BLOCK_ARRAY,
            sat: BLUEPRINT_DAY_BLOCK_ARRAY,
            sun: BLUEPRINT_DAY_BLOCK_ARRAY,
          },
        },
      },
    },
    tasksAndProjects: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['title', 'category', 'priority', 'estimateMin', 'subtasks'],
        properties: {
          title: { type: 'STRING' },
          project: { type: 'STRING' },
          category: { type: 'STRING', enum: ['deep', 'health', 'personal', 'admin'] },
          priority: {
            type: 'STRING',
            enum: ['urgent-important', 'important', 'urgent', 'normal'],
          },
          deadline: { type: 'STRING' },
          estimateMin: { type: 'INTEGER' },
          linkedGoalTitle: { type: 'STRING' },
          subtasks: { type: 'ARRAY', items: { type: 'STRING' } },
          recurring: { type: 'STRING', enum: ['daily', 'weekly', 'none'] },
        },
      },
    },
    topThreeToday: { type: 'ARRAY', items: { type: 'STRING' } },
    habits: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['name', 'frequency', 'category'],
        properties: {
          name: { type: 'STRING' },
          frequency: { type: 'STRING', enum: ['daily', 'weekdays', 'weekends'] },
          category: { type: 'STRING', enum: ['deep', 'health', 'personal', 'admin'] },
        },
      },
    },
    avoidanceStreaks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['name', 'targetDays'],
        properties: {
          name: { type: 'STRING' },
          targetDays: { type: 'INTEGER' },
        },
      },
    },
    targets: {
      type: 'OBJECT',
      required: [
        'waterTargetMl',
        'glassSizeMl',
        'sleepTargetHrs',
        'moveTargetMin',
        'readingBookTitle',
        'readingDailyPages',
      ],
      properties: {
        waterTargetMl: { type: 'INTEGER' },
        glassSizeMl: { type: 'INTEGER' },
        sleepTargetHrs: { type: 'NUMBER' },
        moveTargetMin: { type: 'INTEGER' },
        readingBookTitle: { type: 'STRING' },
        readingDailyPages: { type: 'INTEGER' },
      },
    },
    mindMap: {
      type: 'OBJECT',
      required: ['title', 'children'],
      properties: {
        title: { type: 'STRING' },
        color: { type: 'STRING' },
        children: { type: 'ARRAY', items: BLUEPRINT_MINDMAP_LEAF },
      },
    },
  },
};

function buildBlueprintSystemInstruction(context?: CopilotContextPayload): string {
  const ctxSummary = context ? JSON.stringify(context, null, 2) : 'None';
  return [
    'You are an Elite Life Systems Architect configuring a full "Not Another Planner — Life OS 2.0" workspace.',
    'Convert the user\'s plain-text yearly/weekly/daily brain dump into a complete, realistic LIFEOS_BLUEPRINT_V1 JSON object.',
    'Rules:',
    '- Reality-check the entire week: avoid cramming 16 hours into single days, insert meal & transition buffers, and ensure >= 6.5h sleep.',
    '- Populate `summary.overloadWarnings` if the user\'s goals or commitments conflict or risk burnout.',
    '- Populate `year2027` (anchorWord, northStar, lifeWheel 1-10, yearlyGoals with Q1-Q4 milestones & monthlyTargets).',
    '- Populate `weeklyTemplate.days` (`mon` through `sun`) with realistic 24h "HH:MM" time blocks.',
    '- Populate `tasksAndProjects`, `topThreeToday`, `habits`, `avoidanceStreaks`, `targets`, and a nested `mindMap` tree.',
    '- Categories MUST be one of: "deep", "health", "personal", "admin".',
    '',
    'Existing Context:',
    ctxSummary,
  ].join('\n');
}

function buildSystemInstruction(context?: CopilotContextPayload): string {
  const ctxSummary = context
    ? JSON.stringify(context, null, 2)
    : 'No existing Life OS context provided.';

  return [
    'You are the AI Life Co-Pilot inside "Not Another Planner — Life OS 2.0".',
    'Your job is two-fold:',
    '1) AUTO-SORT: Parse the user\'s messy text or voice dump into structured timeBlocks, tasks (with concrete subtasks when helpful), optional topThree updates, and optional habitsOrTargets updates.',
    '2) SMART COACH: Reality-check the user\'s plan against their current localTime, existingPlan, existingTasks, and targets. Avoid duplicating existing tasks/blocks and detect time conflicts.',
    '',
    'Rules:',
    '- Always calculate `totalPlannedMinutes`, `estimatedBedtime` ("HH:MM" 24h), and `estimatedSleepHours` (assume 07:00 wake-up if not specified).',
    '- Set `overloadWarning` to a clear, direct warning string if work + commute + buffers exceed realistic awake hours or leave < 6.5 hours of sleep; otherwise null.',
    '- Provide 2 to 4 concrete, actionable `suggestions` (type: "warning" | "optimization" | "energy").',
    '- Include `optimizedAlternative` whenever the plan is overbooked, lacks meal/transition buffers, stacks too many heavy projects in one day, or cuts sleep < 6.5h. Explain why in `reason`.',
    '- Keep `reply` concise, grounded, and encouraging.',
    '- Categories MUST be one of: "deep", "health", "personal", "admin".',
    '- Start times MUST be 24-hour "HH:MM" strings.',
    '',
    'Current User Life OS Context:',
    ctxSummary,
  ].join('\n');
}

function sanitizeTimeBlocks(raw: unknown): CopilotTimeBlock[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((b): b is Record<string, unknown> => typeof b === 'object' && b !== null)
    .map((b) => ({
      title: typeof b.title === 'string' && b.title.trim() ? b.title.trim() : 'Untitled Block',
      startTime:
        typeof b.startTime === 'string' && /^\d{1,2}:\d{2}$/.test(b.startTime.trim())
          ? b.startTime.trim().padStart(5, '0')
          : '09:00',
      durationMin:
        typeof b.durationMin === 'number' && Number.isFinite(b.durationMin)
          ? Math.max(10, Math.min(480, Math.round(b.durationMin)))
          : 45,
      category:
        b.category === 'deep' ||
        b.category === 'health' ||
        b.category === 'personal' ||
        b.category === 'admin'
          ? b.category
          : 'deep',
      notes: typeof b.notes === 'string' && b.notes.trim() ? b.notes.trim() : undefined,
    }));
}

function sanitizeTasks(raw: unknown): CopilotTask[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t): t is Record<string, unknown> => typeof t === 'object' && t !== null)
    .map((t) => ({
      title: typeof t.title === 'string' && t.title.trim() ? t.title.trim() : 'Untitled Task',
      project: typeof t.project === 'string' && t.project.trim() ? t.project.trim() : undefined,
      category:
        t.category === 'deep' ||
        t.category === 'health' ||
        t.category === 'personal' ||
        t.category === 'admin'
          ? t.category
          : 'personal',
      priority:
        t.priority === 'urgent-important' ||
        t.priority === 'important' ||
        t.priority === 'urgent' ||
        t.priority === 'normal'
          ? t.priority
          : 'normal',
      estimateMin:
        typeof t.estimateMin === 'number' && Number.isFinite(t.estimateMin)
          ? Math.max(5, Math.min(480, Math.round(t.estimateMin)))
          : undefined,
      subtasks: Array.isArray(t.subtasks)
        ? t.subtasks.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        : [],
    }));
}

function normalizeCopilotResponse(raw: unknown): CopilotResponse {
  const obj = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const analysisRaw = (
    typeof obj.analysis === 'object' && obj.analysis !== null ? obj.analysis : {}
  ) as Record<string, unknown>;
  const proposedRaw = (
    typeof obj.proposedChanges === 'object' && obj.proposedChanges !== null
      ? obj.proposedChanges
      : {}
  ) as Record<string, unknown>;

  const targetsRaw =
    typeof proposedRaw.habitsOrTargets === 'object' && proposedRaw.habitsOrTargets !== null
      ? (proposedRaw.habitsOrTargets as Record<string, unknown>)
      : undefined;

  const altRaw =
    typeof obj.optimizedAlternative === 'object' && obj.optimizedAlternative !== null
      ? (obj.optimizedAlternative as Record<string, unknown>)
      : undefined;

  return {
    reply:
      typeof obj.reply === 'string' && obj.reply.trim()
        ? obj.reply.trim()
        : 'Here is your structured Life OS plan.',
    analysis: {
      totalPlannedMinutes:
        typeof analysisRaw.totalPlannedMinutes === 'number'
          ? Math.max(0, Math.round(analysisRaw.totalPlannedMinutes))
          : 0,
      estimatedBedtime:
        typeof analysisRaw.estimatedBedtime === 'string' && analysisRaw.estimatedBedtime.trim()
          ? analysisRaw.estimatedBedtime.trim()
          : '23:00',
      estimatedSleepHours:
        typeof analysisRaw.estimatedSleepHours === 'number'
          ? Number(Math.max(0, Math.min(16, analysisRaw.estimatedSleepHours)).toFixed(1))
          : 7.5,
      overloadWarning:
        typeof analysisRaw.overloadWarning === 'string' && analysisRaw.overloadWarning.trim()
          ? analysisRaw.overloadWarning.trim()
          : null,
    },
    proposedChanges: {
      timeBlocks: sanitizeTimeBlocks(proposedRaw.timeBlocks),
      tasks: sanitizeTasks(proposedRaw.tasks),
      topThree: Array.isArray(proposedRaw.topThree)
        ? proposedRaw.topThree
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .slice(0, 3)
        : undefined,
      habitsOrTargets: targetsRaw
        ? {
            moveTargetMin:
              typeof targetsRaw.moveTargetMin === 'number' ? targetsRaw.moveTargetMin : undefined,
            sleepTargetHrs:
              typeof targetsRaw.sleepTargetHrs === 'number' ? targetsRaw.sleepTargetHrs : undefined,
            waterTargetMl:
              typeof targetsRaw.waterTargetMl === 'number' ? targetsRaw.waterTargetMl : undefined,
          }
        : undefined,
    },
    suggestions: Array.isArray(obj.suggestions)
      ? obj.suggestions
          .filter((s): s is Record<string, unknown> => typeof s === 'object' && s !== null)
          .slice(0, 4)
          .map((s) => ({
            type:
              s.type === 'warning' || s.type === 'optimization' || s.type === 'energy'
                ? s.type
                : 'optimization',
            title: typeof s.title === 'string' ? s.title : 'Suggestion',
            detail: typeof s.detail === 'string' ? s.detail : '',
          }))
      : [],
    optimizedAlternative: altRaw
      ? {
          reason:
            typeof altRaw.reason === 'string' && altRaw.reason.trim()
              ? altRaw.reason.trim()
              : 'Balanced to protect your energy, meal buffers, and sleep.',
          timeBlocks: sanitizeTimeBlocks(altRaw.timeBlocks),
          tasks: sanitizeTasks(altRaw.tasks),
        }
      : undefined,
  };
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Vercel Project Settings -> Environment Variables.',
    });
    return;
  }

  // Enforce Paid-Only Access on AI Co-Pilot
  let admin;
  try {
    admin = getSupabaseAdmin();
  } catch (err) {
    res.status(503).json({
      error: err instanceof Error ? err.message : 'Server auth verification is not configured.',
    });
    return;
  }

  const authUser = await getAuthenticatedUser(admin, req.headers.authorization);
  if (!authUser) {
    res.status(401).json({ error: 'Sign in required to use the AI Co-Pilot.' });
    return;
  }

  const activeLicense = await findActiveLicenseForUser(admin, authUser);
  if (!activeLicense) {
    res.status(403).json({ error: 'Active paid Life OS license required to use the AI Co-Pilot.' });
    return;
  }

  const clientIp = `${authUser.id}_${getClientIp(req)}`;
  const rate = isRateLimited(clientIp);
  if (rate.limited) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    res.status(429).json({
      error: `Too many AI Co-Pilot requests. Please wait ${rate.retryAfterSec}s and try again.`,
    });
    return;
  }

  const quota = checkDailyQuota(authUser.id);
  if (!quota.allowed) {
    res.status(429).json({
      error: `Daily AI limit (${quota.limit} requests/day) reached. Note: External JSON Blueprint imports remain 100% unlimited and free!`,
    });
    return;
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as
    | (Partial<CopilotRequestBody> & { mode?: 'daily' | 'full_blueprint' })
    | undefined;

  if (!body || typeof body.message !== 'string' || !body.message.trim()) {
    res.status(400).json({ error: 'Request body must include a non-empty "message" string.' });
    return;
  }

  const mode = body.mode === 'full_blueprint' ? 'full_blueprint' : 'daily';
  const maxChars = mode === 'full_blueprint' ? 10000 : 4000;
  const message = body.message.trim().slice(0, maxChars);
  const history: CopilotHistoryTurn[] = Array.isArray(body.history)
    ? body.history
        .filter(
          (h): h is CopilotHistoryTurn =>
            typeof h === 'object' &&
            h !== null &&
            (h.role === 'user' || h.role === 'assistant') &&
            typeof h.text === 'string'
        )
        .slice(-8)
    : [];

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const contents = [
    ...history.map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.text.slice(0, 2000) }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  try {
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text:
                mode === 'full_blueprint'
                  ? buildBlueprintSystemInstruction(body.context)
                  : buildSystemInstruction(body.context),
            },
          ],
        },
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
          responseJsonSchema:
            mode === 'full_blueprint' ? BLUEPRINT_JSON_SCHEMA : COPILOT_JSON_SCHEMA,
          temperature: 0.35,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      res.status(geminiRes.status >= 500 ? 502 : geminiRes.status).json({
        error: `Gemini API error (${geminiRes.status}): ${errText.slice(0, 240)}`,
      });
      return;
    }

    const payload = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty response.' });
      return;
    }

    const parsed = JSON.parse(rawText) as unknown;
    if (mode === 'full_blueprint') {
      const normalizedBp = normalizeBlueprintObject(parsed);
      if (!normalizedBp) {
        res.status(502).json({ error: 'AI returned an invalid blueprint format.' });
        return;
      }
      res.status(200).json({ blueprint: normalizedBp });
      return;
    }
    const normalized = normalizeCopilotResponse(parsed);
    res.status(200).json(normalized);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected server error';
    res.status(500).json({ error: `AI Co-Pilot failed: ${msg}` });
  }
}
