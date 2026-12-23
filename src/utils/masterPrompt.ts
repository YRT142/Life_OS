export type PromptMode = 'guided' | 'quick';

const EMBEDDED_SCHEMA_SPEC = `{
  "schemaVersion": "LIFEOS_BLUEPRINT_V1",
  "summary": {
    "headline": "Short inspiring summary of the user's system",
    "coachingNotes": ["2-4 concrete execution notes"],
    "overloadWarnings": ["Any sleep/commute/overbooking warnings, or empty array"]
  },
  "year2027": {
    "anchorWord": "ONE_UPPERCASE_WORD",
    "northStar": "Single clear 2027 outcome statement",
    "lifeWheel": { "mind": 7, "money": 5, "family": 8, "growth": 8, "body": 7, "work": 8, "love": 7 },
    "yearlyGoals": [
      {
        "title": "Goal title",
        "pillar": "Work | Money | Body | Mind | Growth | Family | Love",
        "targetMetric": "Measurable metric",
        "quarters": [
          { "quarter": "Q1", "milestone": "Q1 milestone", "monthlyTargets": ["Month 1 step", "Month 2 step"] },
          { "quarter": "Q2", "milestone": "Q2 milestone", "monthlyTargets": ["Month 4 step"] }
        ]
      }
    ]
  },
  "weeklyTemplate": {
    "days": {
      "mon": [{ "title": "Block", "startTime": "08:00", "durationMin": 90, "category": "deep", "notes": "" }],
      "tue": [], "wed": [], "thu": [], "fri": [], "sat": [], "sun": []
    }
  },
  "tasksAndProjects": [
    {
      "title": "Task or project",
      "project": "Project tag",
      "category": "deep | health | personal | admin",
      "priority": "urgent-important | important | urgent | normal",
      "deadline": "YYYY-MM-DD (optional)",
      "estimateMin": 60,
      "linkedGoalTitle": "Matching yearly goal title",
      "subtasks": ["Step 1", "Step 2"],
      "recurring": "daily | weekly | none"
    }
  ],
  "topThreeToday": ["Priority 1", "Priority 2", "Priority 3"],
  "habits": [{ "name": "Habit name", "frequency": "daily | weekdays | weekends", "category": "health" }],
  "avoidanceStreaks": [{ "name": "No scrolling in bed", "targetDays": 30 }],
  "targets": {
    "waterTargetMl": 2500,
    "glassSizeMl": 250,
    "sleepTargetHrs": 7.5,
    "moveTargetMin": 45,
    "readingBookTitle": "Book title",
    "readingDailyPages": 20
  },
  "mindMap": {
    "title": "2027 Focus",
    "color": "#3B82F6",
    "children": [
      { "title": "Pillar or Project", "children": [{ "title": "Actionable Milestone", "children": [] }] }
    ]
  }
}`;

export function generateMasterLifePrompt(
  currentCategories: string[],
  currentYear: number,
  mode: PromptMode = 'guided'
): string {
  const categoriesList = currentCategories.join(', ') || 'deep, health, personal, admin';

  const modeBlock =
    mode === 'guided'
      ? [
          'INTERACTION MODE: GUIDED INTERVIEW',
          '1. FIRST, ask me a short, crisp batch of questions covering these 4 areas (wait for my answers before outputting JSON):',
          `   - My main ${currentYear}/2027 goals (career/business, academics/skills, money, physique/fitness, personal life)`,
          '   - Fixed weekly commitments (college/work hours, commute, classes, weekend differences)',
          '   - Ideal wake-up time, sleep hours, gym/workout schedule, water & reading habits',
          '   - Active projects & habits I want to build or quit',
          '2. AFTER I reply, reality-check my entire week and year—prevent sleep deprivation (< 6.5h), insert meal & transition buffers, and spread heavy cognitive work across days instead of cramming 16 hours into one day.',
          '3. THEN finish by outputting the single valid JSON blueprint inside the exact markers below.',
        ].join('\n')
      : [
          'INTERACTION MODE: QUICK BRAIN-DUMP',
          'I am pasting my messy life dump right below this prompt.',
          '1. Do NOT ask follow-up questions unless something critical is impossible to infer.',
          '2. Immediately reality-check my week and year—prevent sleep deprivation (< 6.5h), insert meal & transition buffers, and balance heavy cognitive projects across days instead of cramming everything into today.',
          '3. Output the complete, valid JSON blueprint in ONE reply inside the exact markers below.',
        ].join('\n');

  return [
    'Act as an Elite Life Systems Architect configuring my complete "Not Another Planner — Life OS" operating system.',
    '',
    modeBlock,
    '',
    'CRITICAL REALITY-CHECK RULES:',
    '- Allowed categories ONLY: ' + categoriesList + '.',
    '- All `startTime` values MUST be 24-hour `"HH:MM"` strings (e.g. `"07:30"`, `"18:00"`).',
    '- Flag any aggressive workload or < 6.5h sleep risk inside `summary.overloadWarnings`.',
    '- Wrap your final JSON output inside a single ```json code block AND between these exact markers so Life OS can import it with 1 click:',
    '',
    '<<<LIFEOS_BLUEPRINT_START>>>',
    '```json',
    EMBEDDED_SCHEMA_SPEC,
    '```',
    '<<<LIFEOS_BLUEPRINT_END>>>',
    mode === 'quick' ? '\n--- PASTE YOUR MESSY LIFE DUMP BELOW THIS LINE ---\n' : '',
  ].join('\n');
}
