import path from 'path';
import fs from 'fs';
import { supabase, isSupabaseConfigured } from './supabase';
import { getGoogleSessionToken } from './auth';

const DB_PATH = path.join(process.cwd(), 'data', 'learn-eng.db');

let db: any = null;

export function getDb(): any {
  if (!db) {
    const dataDir = path.dirname(DB_PATH);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const Database = require('better-sqlite3');
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initializeSchema();
  }
  return db;
}

function initializeSchema() {
  const database = db;
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL DEFAULT 'Learner',
      level TEXT NOT NULL DEFAULT 'A1',
      xp INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      last_activity_date TEXT,
      placement_completed INTEGER NOT NULL DEFAULT 0,
      session_token TEXT UNIQUE,
      email TEXT UNIQUE,
      google_id TEXT UNIQUE,
      avatar_url TEXT,
      auth_provider TEXT NOT NULL DEFAULT 'guest',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT OR IGNORE INTO users (id, name) VALUES (1, 'متعلم');

    CREATE TABLE IF NOT EXISTS word_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      word_id TEXT NOT NULL,
      word TEXT NOT NULL,
      unit_id TEXT NOT NULL,
      level TEXT NOT NULL,
      stage INTEGER NOT NULL DEFAULT 0,
      total_attempts INTEGER NOT NULL DEFAULT 0,
      correct_attempts INTEGER NOT NULL DEFAULT 0,
      pronunciation_score INTEGER NOT NULL DEFAULT 0,
      ease_factor REAL NOT NULL DEFAULT 2.5,
      interval_days INTEGER NOT NULL DEFAULT 1,
      next_review_date TEXT,
      last_reviewed_date TEXT,
      is_learned INTEGER NOT NULL DEFAULT 0,
      is_mastered INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, word_id)
    );

    CREATE TABLE IF NOT EXISTS daily_activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      date TEXT NOT NULL,
      words_learned INTEGER NOT NULL DEFAULT 0,
      words_reviewed INTEGER NOT NULL DEFAULT 0,
      xp_earned INTEGER NOT NULL DEFAULT 0,
      minutes_studied INTEGER NOT NULL DEFAULT 0,
      UNIQUE(user_id, date)
    );

    CREATE TABLE IF NOT EXISTS placement_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      score INTEGER NOT NULL,
      total_questions INTEGER NOT NULL,
      level TEXT NOT NULL,
      completed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS story_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      unit_id TEXT NOT NULL,
      is_completed INTEGER NOT NULL DEFAULT 0,
      score INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, unit_id)
    );

    CREATE TABLE IF NOT EXISTS dictionary_cache (
      word TEXT PRIMARY KEY,
      meaning_ar TEXT NOT NULL,
      phonetic TEXT,
      part_of_speech_ar TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roleplay_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      scenario_id TEXT NOT NULL,
      unit_id TEXT,
      level TEXT NOT NULL,
      turns_count INTEGER NOT NULL DEFAULT 0,
      target_words_used INTEGER NOT NULL DEFAULT 0,
      xp_earned INTEGER NOT NULL DEFAULT 30,
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, scenario_id)
    );
  `);

  const alterStatements = [
    `ALTER TABLE users ADD COLUMN session_token TEXT`,
    `ALTER TABLE users ADD COLUMN email TEXT`,
    `ALTER TABLE users ADD COLUMN google_id TEXT`,
    `ALTER TABLE users ADD COLUMN avatar_url TEXT`,
    `ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'guest'`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_session_token ON users(session_token)`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id)`,
  ];

  for (const stmt of alterStatements) {
    try {
      database.exec(stmt);
    } catch {}
  }
}

// ============ Roleplay ============
export async function getCompletedRoleplayScenarios(userId = 1): Promise<string[]> {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase
      .from('roleplay_sessions')
      .select('scenario_id')
      .eq('user_id', userId);
    return (data || []).map((r: any) => r.scenario_id);
  }

  const rows = getDb().prepare(
    'SELECT scenario_id FROM roleplay_sessions WHERE user_id = ?'
  ).all(userId) as { scenario_id: string }[];
  return rows.map(r => r.scenario_id);
}

export async function saveRoleplaySession(
  scenarioId: string,
  unitId: string | null,
  level: string,
  turnsCount: number,
  targetWordsUsed: number,
  xp = 30,
  userId = 1
) {
  if (isSupabaseConfigured && supabase) {
    await supabase.from('roleplay_sessions').upsert(
      {
        user_id: userId,
        scenario_id: scenarioId,
        unit_id: unitId || null,
        level,
        turns_count: turnsCount,
        target_words_used: targetWordsUsed,
        xp_earned: xp,
        completed_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,scenario_id' }
    );
    await addXP(xp, userId);
    return;
  }

  getDb().prepare(`
    INSERT INTO roleplay_sessions (user_id, scenario_id, unit_id, level, turns_count, target_words_used, xp_earned, completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id, scenario_id) DO UPDATE SET
      turns_count = MAX(turns_count, excluded.turns_count),
      target_words_used = MAX(target_words_used, excluded.target_words_used),
      completed_at = datetime('now')
  `).run(userId, scenarioId, unitId || null, level, turnsCount, targetWordsUsed, xp);

  await addXP(xp, userId);
}

// ============ Dictionary Cache ============
export async function getDictionaryCache(word: string): Promise<{ meaning_ar: string; phonetic?: string; part_of_speech_ar?: string } | undefined> {
  const clean = word.toLowerCase().trim();
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase
      .from('dictionary_cache')
      .select('meaning_ar, phonetic, part_of_speech_ar')
      .eq('word', clean)
      .maybeSingle();
    return data || undefined;
  }

  return getDb().prepare('SELECT meaning_ar, phonetic, part_of_speech_ar FROM dictionary_cache WHERE word = ?').get(clean) as any;
}

export async function saveDictionaryCache(word: string, meaningAr: string, phonetic?: string, partOfSpeechAr?: string) {
  const clean = word.toLowerCase().trim();
  if (isSupabaseConfigured && supabase) {
    await supabase.from('dictionary_cache').upsert(
      {
        word: clean,
        meaning_ar: meaningAr,
        phonetic: phonetic || null,
        part_of_speech_ar: partOfSpeechAr || null,
      },
      { onConflict: 'word' }
    );
    return;
  }

  getDb().prepare(`
    INSERT INTO dictionary_cache (word, meaning_ar, phonetic, part_of_speech_ar)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(word) DO UPDATE SET
      meaning_ar = excluded.meaning_ar,
      phonetic = COALESCE(excluded.phonetic, dictionary_cache.phonetic),
      part_of_speech_ar = COALESCE(excluded.part_of_speech_ar, dictionary_cache.part_of_speech_ar)
  `).run(clean, meaningAr, phonetic || null, partOfSpeechAr || null);
}

// ============ User ============
export async function getUser(userId = 1): Promise<User | undefined> {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase
      .from('app_users')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    return (data as User) || undefined;
  }

  return getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId) as User;
}

export async function updateUserLevel(level: string, userId = 1) {
  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('app_users')
      .update({ level, placement_completed: 1 })
      .eq('id', userId);
    return;
  }

  return getDb().prepare(
    'UPDATE users SET level = ?, placement_completed = 1 WHERE id = ?'
  ).run(level, userId);
}

export async function addXP(amount: number, userId = 1) {
  const today = new Date().toISOString().split('T')[0];

  if (isSupabaseConfigured && supabase) {
    const { data: user } = await supabase
      .from('app_users')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!user) return;

    const isNewDay = user.last_activity_date !== today;
    let newStreak = user.streak || 0;
    if (isNewDay) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      newStreak = user.last_activity_date === yesterday ? newStreak + 1 : 1;
    }

    await supabase
      .from('app_users')
      .update({
        xp: (user.xp || 0) + amount,
        streak: newStreak,
        last_activity_date: today,
      })
      .eq('id', userId);

    await supabase.from('daily_activity').upsert(
      {
        user_id: userId,
        date: today,
        xp_earned: amount,
      },
      { onConflict: 'user_id,date' }
    );
    return;
  }

  const user = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId) as User;
  if (!user) return;
  const isNewDay = user.last_activity_date !== today;

  let newStreak = user.streak;
  if (isNewDay) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    newStreak = user.last_activity_date === yesterday ? user.streak + 1 : 1;
  }

  getDb().prepare(
    'UPDATE users SET xp = xp + ?, streak = ?, last_activity_date = ? WHERE id = ?'
  ).run(amount, newStreak, today, userId);

  getDb().prepare(`
    INSERT INTO daily_activity (user_id, date, xp_earned)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id, date) DO UPDATE SET xp_earned = xp_earned + ?
  `).run(userId, today, amount, amount);
}

// ============ Placement: bulk-mark lower-level words as known ============
export async function markLowerLevelWordsAsKnown(
  userLevel: string,
  words: { id: string; word: string; unitId: string; level: string }[],
  userId = 1
) {
  const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const userIdx = LEVEL_ORDER.indexOf(userLevel);
  if (userIdx <= 0) return;

  const toInsert = words.filter(w => {
    const wLevelIdx = LEVEL_ORDER.indexOf(w.level.substring(0, 2).toUpperCase());
    return wLevelIdx < userIdx;
  });

  if (isSupabaseConfigured && supabase) {
    const records = toInsert.map(w => ({
      user_id: userId,
      word_id: w.id,
      word: w.word,
      unit_id: w.unitId,
      level: w.level,
      stage: 5,
      is_learned: 1,
      correct_attempts: 1,
      total_attempts: 1,
    }));
    if (records.length > 0) {
      // Chunk into batches of 100 for fast parallel execution
      const CHUNK_SIZE = 100;
      const chunks = [];
      for (let i = 0; i < records.length; i += CHUNK_SIZE) {
        chunks.push(records.slice(i, i + CHUNK_SIZE));
      }
      await Promise.all(
        chunks.map(chunk =>
          supabase!.from('word_progress').upsert(chunk, { onConflict: 'user_id,word_id' })
        )
      );
    }
    return;
  }

  const insert = getDb().prepare(`
    INSERT INTO word_progress (user_id, word_id, word, unit_id, level, stage, is_learned, correct_attempts, total_attempts)
    VALUES (?, ?, ?, ?, ?, 5, 1, 1, 1)
    ON CONFLICT(user_id, word_id) DO NOTHING
  `);

  const run = getDb().transaction(() => {
    for (const w of toInsert) {
      insert.run(userId, w.id, w.word, w.unitId, w.level);
    }
  });
  run();
}

// ============ Word Progress ============
export async function getWordProgress(wordId: string, userId = 1): Promise<WordProgress | undefined> {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase
      .from('word_progress')
      .select('*')
      .eq('user_id', userId)
      .eq('word_id', wordId)
      .maybeSingle();
    return (data as WordProgress) || undefined;
  }

  return getDb()
    .prepare('SELECT * FROM word_progress WHERE user_id = ? AND word_id = ?')
    .get(userId, wordId) as WordProgress | undefined;
}

export async function getAllWordProgress(userId = 1): Promise<WordProgress[]> {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase
      .from('word_progress')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    return (data as WordProgress[]) || [];
  }

  return getDb()
    .prepare('SELECT * FROM word_progress WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId) as WordProgress[];
}

export async function upsertWordProgress(data: {
  word_id: string;
  word: string;
  unit_id: string;
  level: string;
  stage?: number;
  user_id?: number;
}) {
  const userId = data.user_id ?? 1;

  if (isSupabaseConfigured && supabase) {
    const existing = await getWordProgress(data.word_id, userId);
    if (!existing) {
      await supabase.from('word_progress').insert({
        user_id: userId,
        word_id: data.word_id,
        word: data.word,
        unit_id: data.unit_id,
        level: data.level,
        stage: data.stage ?? 1,
      });
    }
    return;
  }

  const existing = getWordProgress(data.word_id, userId);
  if (!existing) {
    getDb().prepare(`
      INSERT INTO word_progress (user_id, word_id, word, unit_id, level, stage)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, data.word_id, data.word, data.unit_id, data.level, data.stage ?? 1);
  }
}

export async function updateWordStage(wordId: string, stage: number, correct?: boolean, userId = 1) {
  const existing = await getWordProgress(wordId, userId);
  if (!existing) return;

  let totalAttempts = existing.total_attempts;
  let correctAttempts = existing.correct_attempts;
  let isLearned = existing.is_learned;
  let isMastered = existing.is_mastered ?? 0;
  let easeFactor = existing.ease_factor;
  let intervalDays = existing.interval_days;
  let nextReviewDate = existing.next_review_date;
  const lastReviewedDate = new Date().toISOString().split('T')[0];

  if (correct !== undefined) {
    totalAttempts += 1;
    if (correct) correctAttempts += 1;

    if (stage >= 5) {
      isLearned = 1;
      const sm2 = calculateSM2(existing, correct);
      easeFactor = sm2.ease_factor;
      intervalDays = sm2.interval_days;
      nextReviewDate = new Date(
        Date.now() + intervalDays * 86400000
      ).toISOString().split('T')[0];

      // Mastery criteria: long spaced repetition interval (14+ days) OR 4+ successful reviews with >= 80% accuracy
      if (intervalDays >= 14 || (correctAttempts >= 4 && (correctAttempts / totalAttempts) >= 0.8)) {
        isMastered = 1;
      } else if (!correct) {
        isMastered = 0;
      }
    }
  }

  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('word_progress')
      .update({
        stage,
        total_attempts: totalAttempts,
        correct_attempts: correctAttempts,
        is_learned: isLearned,
        is_mastered: isMastered,
        ease_factor: easeFactor,
        interval_days: intervalDays,
        next_review_date: nextReviewDate,
        last_reviewed_date: lastReviewedDate,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('word_id', wordId);
    return;
  }

  getDb().prepare(`
    UPDATE word_progress
    SET stage = ?,
        total_attempts = ?,
        correct_attempts = ?,
        is_learned = ?,
        is_mastered = ?,
        ease_factor = ?,
        interval_days = ?,
        next_review_date = ?,
        last_reviewed_date = ?,
        updated_at = datetime('now')
    WHERE user_id = ? AND word_id = ?
  `).run(
    stage,
    totalAttempts,
    correctAttempts,
    isLearned,
    isMastered,
    easeFactor,
    intervalDays,
    nextReviewDate,
    lastReviewedDate,
    userId,
    wordId
  );
}

function calculateSM2(word: WordProgress, correct: boolean) {
  let { ease_factor, interval_days } = word;
  if (correct) {
    if (interval_days <= 1) interval_days = 3;
    else if (interval_days <= 3) interval_days = 7;
    else interval_days = Math.round(interval_days * ease_factor);
    ease_factor = Math.min(3.0, ease_factor + 0.1);
  } else {
    interval_days = 1;
    ease_factor = Math.max(1.3, ease_factor - 0.2);
  }
  return { ease_factor, interval_days };
}

export async function getWordsForReview(userId = 1): Promise<WordProgress[]> {
  const today = new Date().toISOString().split('T')[0];

  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase
      .from('word_progress')
      .select('*')
      .eq('user_id', userId)
      .eq('is_learned', 1)
      .or(`next_review_date.is.null,next_review_date.lte.${today}`)
      .order('next_review_date', { ascending: true })
      .limit(20);
    return (data as WordProgress[]) || [];
  }

  return getDb().prepare(`
    SELECT * FROM word_progress
    WHERE user_id = ?
      AND is_learned = 1
      AND (next_review_date IS NULL OR next_review_date <= ?)
    ORDER BY next_review_date ASC
    LIMIT 20
  `).all(userId, today) as WordProgress[];
}

export async function savePlacementResult(score: number, total: number, level: string, userId = 1) {
  if (isSupabaseConfigured && supabase) {
    await supabase.from('placement_results').insert({
      user_id: userId,
      score,
      total_questions: total,
      level,
    });
    await updateUserLevel(level, userId);
    return;
  }

  getDb().prepare(
    'INSERT INTO placement_results (user_id, score, total_questions, level) VALUES (?, ?, ?, ?)'
  ).run(userId, score, total, level);
  await updateUserLevel(level, userId);
}

export async function getStats(userId = 1) {
  if (isSupabaseConfigured && supabase) {
    const today = new Date().toISOString().split('T')[0];

    const [totalRes, learnedRes, masteredRes, reviewRes, userRes] = await Promise.all([
      supabase.from('word_progress').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('word_progress').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_learned', 1),
      supabase.from('word_progress').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_mastered', 1),
      supabase.from('word_progress').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_learned', 1).or(`next_review_date.is.null,next_review_date.lte.${today}`),
      supabase.from('app_users').select('*').eq('id', userId).maybeSingle(),
    ]);

    const user = userRes.data as User | undefined;

    return {
      totalWords: totalRes.count || 0,
      learnedWords: learnedRes.count || 0,
      masteredWords: masteredRes.count || 0,
      reviewDue: reviewRes.count || 0,
      xp: user?.xp ?? 0,
      streak: user?.streak ?? 0,
      level: user?.level ?? 'A1',
    };
  }

  const database = getDb();
  const totalWords = (database.prepare(
    'SELECT COUNT(*) as count FROM word_progress WHERE user_id = ?'
  ).get(userId) as { count: number }).count;

  const learnedWords = (database.prepare(
    'SELECT COUNT(*) as count FROM word_progress WHERE user_id = ? AND is_learned = 1'
  ).get(userId) as { count: number }).count;

  const masteredWords = (database.prepare(
    'SELECT COUNT(*) as count FROM word_progress WHERE user_id = ? AND is_mastered = 1'
  ).get(userId) as { count: number }).count;

  const reviewDue = (database.prepare(`
    SELECT COUNT(*) as count FROM word_progress
    WHERE user_id = ?
      AND is_learned = 1
      AND (next_review_date IS NULL OR next_review_date <= date('now'))
  `).get(userId) as { count: number }).count;

  const user = await getUser(userId);

  return {
    totalWords,
    learnedWords,
    masteredWords,
    reviewDue,
    xp: user?.xp ?? 0,
    streak: user?.streak ?? 0,
    level: user?.level ?? 'A1',
  };
}

export interface StoryProgress {
  id: number;
  user_id: number;
  unit_id: string;
  is_completed: number;
  score: number;
  completed_at: string;
}

// ============ Story Progress ============
export async function getStoryProgress(unitId: string, userId = 1): Promise<StoryProgress | undefined> {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase
      .from('story_progress')
      .select('*')
      .eq('user_id', userId)
      .eq('unit_id', unitId)
      .maybeSingle();
    return (data as StoryProgress) || undefined;
  }

  return getDb().prepare(
    'SELECT * FROM story_progress WHERE user_id = ? AND unit_id = ?'
  ).get(userId, unitId) as StoryProgress | undefined;
}

export async function saveStoryProgress(unitId: string, score: number, xp = 20, userId = 1) {
  if (isSupabaseConfigured && supabase) {
    await supabase.from('story_progress').upsert(
      {
        user_id: userId,
        unit_id: unitId,
        is_completed: 1,
        score,
        completed_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,unit_id' }
    );
    await addXP(xp, userId);
    return;
  }

  getDb().prepare(`
    INSERT INTO story_progress (user_id, unit_id, is_completed, score, completed_at)
    VALUES (?, ?, 1, ?, datetime('now'))
    ON CONFLICT(user_id, unit_id) DO UPDATE SET
      is_completed = 1,
      score = MAX(score, excluded.score),
      completed_at = datetime('now')
  `).run(userId, unitId, score);

  await addXP(xp, userId);
}

export async function getAllCompletedStoryUnits(userId = 1): Promise<string[]> {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase
      .from('story_progress')
      .select('unit_id')
      .eq('user_id', userId)
      .eq('is_completed', 1);
    return (data || []).map((r: any) => r.unit_id);
  }

  const rows = getDb().prepare(
    'SELECT unit_id FROM story_progress WHERE user_id = ? AND is_completed = 1'
  ).all(userId) as { unit_id: string }[];
  return rows.map(r => r.unit_id);
}

// ============ Unit & Bulk Progress Operations ============
export async function getUnitWordProgress(unitId: string, userId = 1) {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase
      .from('word_progress')
      .select('word_id, stage, is_learned, total_attempts, correct_attempts, next_review_date, updated_at')
      .eq('user_id', userId)
      .eq('unit_id', unitId)
      .order('updated_at', { ascending: false });
    return data || [];
  }
  return getDb()
    .prepare(
      `SELECT word_id, stage, is_learned, total_attempts, correct_attempts,
              next_review_date, updated_at
       FROM word_progress
       WHERE user_id = ? AND unit_id = ?
       ORDER BY updated_at DESC`
    )
    .all(userId, unitId);
}

export async function bulkMarkWordsKnown(
  words: Array<{ wordId: string; word: string; unitId: string; level: string }>,
  userId = 1
) {
  if (isSupabaseConfigured && supabase) {
    if (words.length > 0) {
      const records = words.map(item => ({
        user_id: userId,
        word_id: item.wordId,
        word: item.word,
        unit_id: item.unitId,
        level: item.level || 'A1',
        stage: 5,
        is_learned: 1,
        total_attempts: 1,
        correct_attempts: 1,
        last_reviewed_date: new Date().toISOString().split('T')[0],
        next_review_date: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
        updated_at: new Date().toISOString(),
      }));
      await supabase.from('word_progress').upsert(records, { onConflict: 'user_id,word_id' });
    }
    await addXP(words.length * 10, userId);
    return;
  }

  const db = getDb();
  const insertOrUpdate = db.prepare(`
    INSERT INTO word_progress (
      user_id, word_id, word, unit_id, level, stage,
      is_learned, total_attempts, correct_attempts,
      last_reviewed_date, next_review_date, updated_at
    )
    VALUES (
      ?, ?, ?, ?, ?, 5,
      1, 1, 1,
      date('now'), date('now', '+3 days'), datetime('now')
    )
    ON CONFLICT(user_id, word_id) DO UPDATE SET
      stage = 5,
      is_learned = 1,
      total_attempts = total_attempts + 1,
      correct_attempts = correct_attempts + 1,
      last_reviewed_date = date('now'),
      next_review_date = date('now', '+3 days'),
      updated_at = datetime('now')
  `);

  const run = db.transaction(() => {
    for (const item of words) {
      insertOrUpdate.run(userId, item.wordId, item.word, item.unitId, item.level || 'A1');
    }
  });
  run();
  await addXP(words.length * 10, userId);
}

export async function resetUnitProgress(unitId: string, userId = 1) {
  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('word_progress')
      .update({
        stage: 0,
        is_learned: 0,
        is_mastered: 0,
        next_review_date: null,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('unit_id', unitId);
    return;
  }
  getDb().prepare(`
    UPDATE word_progress
    SET stage = 0,
        is_learned = 0,
        is_mastered = 0,
        next_review_date = NULL,
        updated_at = datetime('now')
    WHERE user_id = ? AND unit_id = ?
  `).run(userId, unitId);
}

export async function resetWordProgress(wordId: string, userId = 1) {
  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('word_progress')
      .update({
        stage: 0,
        is_learned: 0,
        is_mastered: 0,
        next_review_date: null,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('word_id', wordId);
    return;
  }
  getDb().prepare(`
    UPDATE word_progress
    SET stage = 0,
        is_learned = 0,
        is_mastered = 0,
        next_review_date = NULL,
        updated_at = datetime('now')
    WHERE user_id = ? AND word_id = ?
  `).run(userId, wordId);
}

export async function resetPlacement(userId = 1) {
  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('app_users')
      .update({ placement_completed: 0, level: 'A1' })
      .eq('id', userId);
    await supabase.from('placement_results').delete().eq('user_id', userId);
    await supabase.from('word_progress').delete().eq('user_id', userId);
    return;
  }
  const db = getDb();
  db.prepare('UPDATE users SET placement_completed = 0, level = ? WHERE id = ?').run('A1', userId);
  db.prepare('DELETE FROM placement_results WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM word_progress WHERE user_id = ?').run(userId);
}

/** Permanently deletes a user account and all associated data. */
export async function deleteAccount(userId: number): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const childTables = [
      'placement_results',
      'word_progress',
      'daily_activity',
      'story_progress',
      'roleplay_sessions',
    ] as const;

    for (const table of childTables) {
      const { error } = await supabase.from(table).delete().eq('user_id', userId);
      if (error) {
        throw new Error(`Failed deleting user records from ${table}: ${error.message}`);
      }
    }

    const { error: userError } = await supabase.from('app_users').delete().eq('id', userId);
    if (userError) {
      throw new Error(`Failed deleting user account: ${userError.message}`);
    }
    return;
  }

  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM placement_results WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM word_progress WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM daily_activity WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM story_progress WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM roleplay_sessions WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  });
  tx();
}

export interface User {
  id: number;
  name: string;
  level: string;
  xp: number;
  streak: number;
  last_activity_date: string | null;
  placement_completed: number;
  session_token?: string | null;
  email?: string | null;
  google_id?: string | null;
  avatar_url?: string | null;
  auth_provider?: string | null;
  created_at: string;
}

let supabaseExtColsCache: { supported: boolean; expiresAt: number } | null = null;

/** Checks whether the extended Google auth columns exist on Supabase app_users. */
export async function hasSupabaseExtendedAuthColumns(): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  if (supabaseExtColsCache && Date.now() < supabaseExtColsCache.expiresAt) {
    return supabaseExtColsCache.supported;
  }

  try {
    const { error } = await supabase
      .from('app_users')
      .select('email, google_id, avatar_url, auth_provider')
      .limit(1);
    const supported = !error;
    supabaseExtColsCache = {
      supported,
      expiresAt: Date.now() + 60_000,
    };
    return supported;
  } catch {
    return false;
  }
}

export async function updateUserDisplayName(userId: number, name: string): Promise<User | undefined> {
  const cleanName = name.trim().slice(0, 50);
  if (!cleanName) return getUser(userId);

  if (isSupabaseConfigured && supabase) {
    await supabase.from('app_users').update({ name: cleanName }).eq('id', userId);
    return getUser(userId);
  }

  getDb().prepare('UPDATE users SET name = ? WHERE id = ?').run(cleanName, userId);
  return getUser(userId);
}

/** Merges progress from a guest account into a target authenticated user account. */
export async function mergeUserProgress(fromUserId: number, toUserId: number): Promise<void> {
  if (!fromUserId || !toUserId || fromUserId === toUserId) return;

  const fromUser = await getUser(fromUserId);
  const toUser = await getUser(toUserId);
  if (!fromUser || !toUser) return;

  const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const fromIdx = LEVEL_ORDER.indexOf((fromUser.level || 'A1').toUpperCase());
  const toIdx = LEVEL_ORDER.indexOf((toUser.level || 'A1').toUpperCase());
  const bestLevel =
    fromUser.placement_completed && fromIdx > toIdx
      ? fromUser.level
      : toUser.placement_completed
        ? toUser.level
        : fromUser.placement_completed
          ? fromUser.level
          : toUser.level;

  const mergedPlacement = Math.max(
    fromUser.placement_completed || 0,
    toUser.placement_completed || 0
  );
  const mergedXp = (toUser.xp || 0) + (fromUser.xp || 0);
  const mergedStreak = Math.max(toUser.streak || 0, fromUser.streak || 0);
  const lastActivity =
    [toUser.last_activity_date, fromUser.last_activity_date]
      .filter(Boolean)
      .sort()
      .pop() || null;

  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('app_users')
      .update({
        level: bestLevel,
        placement_completed: mergedPlacement,
        xp: mergedXp,
        streak: mergedStreak,
        last_activity_date: lastActivity,
      })
      .eq('id', toUserId);

    const [fromWords, toWords] = await Promise.all([
      getAllWordProgress(fromUserId),
      getAllWordProgress(toUserId),
    ]);

    const existingMap = new Map(toWords.map((w) => [w.word_id, w]));
    const wordsToUpsert = fromWords
      .filter((fw) => {
        const tw = existingMap.get(fw.word_id);
        return !tw || fw.stage > tw.stage || fw.is_mastered > tw.is_mastered;
      })
      .map((fw) => ({
        user_id: toUserId,
        word_id: fw.word_id,
        word: fw.word,
        unit_id: fw.unit_id,
        level: fw.level,
        stage: fw.stage,
        total_attempts: fw.total_attempts,
        correct_attempts: fw.correct_attempts,
        pronunciation_score: fw.pronunciation_score,
        ease_factor: fw.ease_factor,
        interval_days: fw.interval_days,
        next_review_date: fw.next_review_date,
        last_reviewed_date: fw.last_reviewed_date,
        is_learned: fw.is_learned,
        is_mastered: fw.is_mastered,
        updated_at: new Date().toISOString(),
      }));

    if (wordsToUpsert.length > 0) {
      const CHUNK = 100;
      for (let i = 0; i < wordsToUpsert.length; i += CHUNK) {
        await supabase
          .from('word_progress')
          .upsert(wordsToUpsert.slice(i, i + CHUNK), { onConflict: 'user_id,word_id' });
      }
    }

    const { data: fromStories } = await supabase
      .from('story_progress')
      .select('unit_id, is_completed, score, completed_at')
      .eq('user_id', fromUserId);
    if (fromStories && fromStories.length > 0) {
      await supabase.from('story_progress').upsert(
        fromStories.map((s: any) => ({ ...s, user_id: toUserId })),
        { onConflict: 'user_id,unit_id', ignoreDuplicates: true }
      );
    }

    const { data: fromRoleplays } = await supabase
      .from('roleplay_sessions')
      .select('scenario_id, unit_id, level, turns_count, target_words_used, xp_earned, completed_at')
      .eq('user_id', fromUserId);
    if (fromRoleplays && fromRoleplays.length > 0) {
      await supabase.from('roleplay_sessions').upsert(
        fromRoleplays.map((r: any) => ({ ...r, user_id: toUserId })),
        { onConflict: 'user_id,scenario_id', ignoreDuplicates: true }
      );
    }
    return;
  }

  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE users SET level = ?, placement_completed = ?, xp = ?, streak = ?, last_activity_date = ? WHERE id = ?`
    ).run(bestLevel, mergedPlacement, mergedXp, mergedStreak, lastActivity, toUserId);

    const fromWords = db
      .prepare('SELECT * FROM word_progress WHERE user_id = ?')
      .all(fromUserId) as WordProgress[];

    const upsertWord = db.prepare(`
      INSERT INTO word_progress (
        user_id, word_id, word, unit_id, level, stage,
        total_attempts, correct_attempts, pronunciation_score,
        ease_factor, interval_days, next_review_date, last_reviewed_date,
        is_learned, is_mastered, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(user_id, word_id) DO UPDATE SET
        stage = MAX(word_progress.stage, excluded.stage),
        is_learned = MAX(word_progress.is_learned, excluded.is_learned),
        is_mastered = MAX(word_progress.is_mastered, excluded.is_mastered),
        updated_at = datetime('now')
    `);

    for (const fw of fromWords) {
      upsertWord.run(
        toUserId,
        fw.word_id,
        fw.word,
        fw.unit_id,
        fw.level,
        fw.stage,
        fw.total_attempts,
        fw.correct_attempts,
        fw.pronunciation_score,
        fw.ease_factor,
        fw.interval_days,
        fw.next_review_date,
        fw.last_reviewed_date,
        fw.is_learned,
        fw.is_mastered
      );
    }

    db.prepare(`
      INSERT OR IGNORE INTO story_progress (user_id, unit_id, is_completed, score, completed_at)
      SELECT ?, unit_id, is_completed, score, completed_at FROM story_progress WHERE user_id = ?
    `).run(toUserId, fromUserId);

    db.prepare(`
      INSERT OR IGNORE INTO roleplay_sessions (user_id, scenario_id, unit_id, level, turns_count, target_words_used, xp_earned, completed_at)
      SELECT ?, scenario_id, unit_id, level, turns_count, target_words_used, xp_earned, completed_at FROM roleplay_sessions WHERE user_id = ?
    `).run(toUserId, fromUserId);
  });
  tx();
}

/** Finds or creates a Google-authenticated user, supporting guest-to-Google upgrades and merges. */
export async function findOrCreateGoogleUser(params: {
  email: string;
  name: string;
  avatarUrl?: string | null;
  googleId: string;
  currentGuestUserId?: number | null;
  mode?: 'login' | 'link' | 'fresh';
}): Promise<User> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const googleToken = getGoogleSessionToken(normalizedEmail);
  const cleanName = params.name?.trim() || normalizedEmail.split('@')[0] || 'متعلم';
  const mode = params.mode || 'login';

  if (isSupabaseConfigured && supabase) {
    const extCols = await hasSupabaseExtendedAuthColumns();

    let existing: User | null = null;
    if (extCols && params.googleId) {
      const { data } = await supabase
        .from('app_users')
        .select('*')
        .eq('google_id', params.googleId)
        .maybeSingle();
      if (data) existing = data as User;
    }
    if (!existing && extCols) {
      const { data } = await supabase
        .from('app_users')
        .select('*')
        .eq('email', normalizedEmail)
        .maybeSingle();
      if (data) existing = data as User;
    }
    if (!existing) {
      const { data } = await supabase
        .from('app_users')
        .select('*')
        .eq('session_token', googleToken)
        .maybeSingle();
      if (data) existing = data as User;
    }

    if (existing) {
      const updatePatch: Record<string, any> = {
        session_token: googleToken,
      };
      if (!existing.name || existing.name === 'متعلم') {
        updatePatch.name = cleanName;
      }
      if (extCols) {
        updatePatch.email = normalizedEmail;
        updatePatch.google_id = params.googleId;
        updatePatch.avatar_url = params.avatarUrl || existing.avatar_url || null;
        updatePatch.auth_provider = 'google';
      }

      const { data: updated } = await supabase
        .from('app_users')
        .update(updatePatch)
        .eq('id', existing.id)
        .select()
        .single();

      if (
        mode === 'link' &&
        params.currentGuestUserId &&
        params.currentGuestUserId !== existing.id
      ) {
        await mergeUserProgress(params.currentGuestUserId, existing.id);
        const refreshed = await getUser(existing.id);
        if (refreshed) return refreshed;
      }

      return (updated as User) || existing;
    }

    // Upgrade current unlinked guest row in place when linking or when empty
    if (params.currentGuestUserId && mode !== 'fresh') {
      const guestUser = await getUser(params.currentGuestUserId);
      const isUnlinkedGuest =
        guestUser &&
        !guestUser.session_token?.startsWith('google:') &&
        guestUser.auth_provider !== 'google';
      const shouldUpgradeGuest =
        isUnlinkedGuest &&
        (mode === 'link' ||
          (guestUser.xp === 0 && guestUser.placement_completed === 0));

      if (shouldUpgradeGuest && guestUser) {
        const upgradePatch: Record<string, any> = {
          session_token: googleToken,
          name: !guestUser.name || guestUser.name === 'متعلم' ? cleanName : guestUser.name,
        };
        if (extCols) {
          upgradePatch.email = normalizedEmail;
          upgradePatch.google_id = params.googleId;
          upgradePatch.avatar_url = params.avatarUrl || null;
          upgradePatch.auth_provider = 'google';
        }
        const { data: upgraded } = await supabase
          .from('app_users')
          .update(upgradePatch)
          .eq('id', guestUser.id)
          .select()
          .single();
        if (upgraded) return upgraded as User;
      }
    }

    // Create new Google user row in Supabase
    const insertPayload: Record<string, any> = {
      name: cleanName,
      level: 'A1',
      xp: 0,
      streak: 0,
      placement_completed: 0,
      session_token: googleToken,
    };
    if (extCols) {
      insertPayload.email = normalizedEmail;
      insertPayload.google_id = params.googleId;
      insertPayload.avatar_url = params.avatarUrl || null;
      insertPayload.auth_provider = 'google';
    }

    const { data: created, error } = await supabase
      .from('app_users')
      .insert(insertPayload)
      .select()
      .single();

    if (error || !created) {
      throw new Error(error?.message || 'Failed to create Google user in Supabase');
    }
    return created as User;
  }

  // Local SQLite mode
  const db = getDb();
  const existingSqlite = db
    .prepare(
      `SELECT * FROM users WHERE google_id = ? OR LOWER(email) = ? OR session_token = ? LIMIT 1`
    )
    .get(params.googleId, normalizedEmail, googleToken) as User | undefined;

  if (existingSqlite) {
    const nextName =
      !existingSqlite.name || existingSqlite.name === 'متعلم'
        ? cleanName
        : existingSqlite.name;
    db.prepare(
      `UPDATE users SET name = ?, session_token = ?, email = ?, google_id = ?, avatar_url = ?, auth_provider = 'google' WHERE id = ?`
    ).run(
      nextName,
      googleToken,
      normalizedEmail,
      params.googleId,
      params.avatarUrl || existingSqlite.avatar_url || null,
      existingSqlite.id
    );

    if (
      mode === 'link' &&
      params.currentGuestUserId &&
      params.currentGuestUserId !== existingSqlite.id
    ) {
      await mergeUserProgress(params.currentGuestUserId, existingSqlite.id);
    }

    return db.prepare('SELECT * FROM users WHERE id = ?').get(existingSqlite.id) as User;
  }

  if (params.currentGuestUserId && mode !== 'fresh') {
    const guestUser = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(params.currentGuestUserId) as User | undefined;
    const isUnlinkedGuest =
      guestUser &&
      !guestUser.session_token?.startsWith('google:') &&
      guestUser.auth_provider !== 'google';
    const shouldUpgradeGuest =
      isUnlinkedGuest &&
      (mode === 'link' ||
        (guestUser.xp === 0 && guestUser.placement_completed === 0));

    if (shouldUpgradeGuest && guestUser) {
      const nextName =
        !guestUser.name || guestUser.name === 'متعلم' ? cleanName : guestUser.name;
      db.prepare(
        `UPDATE users SET name = ?, session_token = ?, email = ?, google_id = ?, avatar_url = ?, auth_provider = 'google' WHERE id = ?`
      ).run(
        nextName,
        googleToken,
        normalizedEmail,
        params.googleId,
        params.avatarUrl || null,
        guestUser.id
      );
      return db.prepare('SELECT * FROM users WHERE id = ?').get(guestUser.id) as User;
    }
  }

  const res = db
    .prepare(
      `INSERT INTO users (name, level, xp, streak, placement_completed, session_token, email, google_id, avatar_url, auth_provider)
       VALUES (?, 'A1', 0, 0, 0, ?, ?, ?, ?, 'google')`
    )
    .run(
      cleanName,
      googleToken,
      normalizedEmail,
      params.googleId,
      params.avatarUrl || null
    );
  return db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(Number(res.lastInsertRowid)) as User;
}

/** Collects complete user profile and learning history for account backup export. */
export async function getAccountExportData(userId: number) {
  const [user, stats, words, stories, roleplays] = await Promise.all([
    getUser(userId),
    getStats(userId),
    getAllWordProgress(userId),
    getAllCompletedStoryUnits(userId),
    getCompletedRoleplayScenarios(userId),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    user,
    stats,
    wordProgressCount: words.length,
    completedStories: stories,
    completedRoleplays: roleplays,
    words,
  };
}

export interface WordProgress {
  id: number;
  user_id: number;
  word_id: string;
  word: string;
  unit_id: string;
  level: string;
  stage: number;
  total_attempts: number;
  correct_attempts: number;
  pronunciation_score: number;
  ease_factor: number;
  interval_days: number;
  next_review_date: string | null;
  last_reviewed_date: string | null;
  is_learned: number;
  is_mastered: number;
  created_at: string;
  updated_at: string;
}
