/**
 * Supabase-backed progress store.
 *
 * All writes and reads that used to hit the FastAPI backend's MongoDB
 * (activity + topic_interactions collections) now happen here, directly
 * against the Supabase Postgres tables:
 *   - activity            (unique on user_id, date)
 *   - topic_interactions  (unique on user_id, topic_id)
 *
 * RLS ensures each write/read is scoped to the currently-signed-in user
 * via auth.uid(); we never send a bare user_id from the caller because
 * the tables enforce it themselves.
 *
 * Timestamps: `last_opened_ts` is written as an ISO string (Supabase
 * timestamptz). Dates use YYYY-MM-DD in UTC to match how the streak
 * boundary was previously computed.
 */

import { supabase } from '@/src/lib/supabase';

type Kind = 'topic' | 'tutor' | 'quiz';

export type LogInput = {
  kind: Kind;
  seconds?: number;
  topic_id?: string;
  topic_name?: string;
  topic_specialty?: string;
};

export type HomeRecentTopic = {
  id: string;
  name: string;
  specialty: string;
  opened_at: string;
  open_count: number;
  source: 'library' | 'tutor';
};

export type HomeReviewTopic = {
  id: string;
  name: string;
  specialty: string;
  last_opened_at: string;
  days_since: number;
  source: 'library' | 'tutor';
};

export type HomeData = {
  streak_days: number;
  total_hours_this_week: number;
  today_active: boolean;
  recent_topics: HomeRecentTopic[];
  due_for_review: HomeReviewTopic[];
};

export type ProgressSummary = {
  streak_days: number;
  weekly_hours: number[];
  total_hours_this_week: number;
  today_active: boolean;
};

const REVIEW_AFTER_DAYS = 3;
const REVIEW_MAX_AGE_DAYS = 30;

function todayUTCDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function utcMondayISO(base: Date): string[] {
  // ISO week: Monday = index 0. Uses UTC to match the previous backend.
  const now = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate()));
  const dow = now.getUTCDay(); // 0=Sun..6=Sat
  const daysSinceMon = (dow + 6) % 7;
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() - daysSinceMon);
  const out: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

/** The caller's effective plan. Returns 'pro_max' only when the user has
 * an ACTIVE subscription for plan='pro_max' whose current_period_end is
 * still in the future; 'pro' for an active 'pro' subscription. Anyone
 * without an active row (or with cancelled/past_due/expired) is 'free'
 * and only gets 1 AI Tutor message per day (enforced by the backend).
 *
 * Mirrors server.py::_user_effective_plan so client and server never
 * disagree about which tier the user is on.
 */
export type EffectivePlan = 'free' | 'pro' | 'pro_max';

export async function getUserPlan(): Promise<EffectivePlan> {
  const uid = await currentUserId();
  if (!uid) return 'free';
  try {
    const { data, error } = await supabase
      .from('subscriptions')
      .select('plan, status, current_period_end')
      .eq('status', 'active')
      .order('current_period_end', { ascending: false })
      .limit(5);
    if (error || !data) return 'free';
    const now = Date.now();
    for (const row of data) {
      const endRaw = row.current_period_end;
      if (!endRaw) continue;
      const endMs = new Date(endRaw).getTime();
      if (!Number.isFinite(endMs) || endMs <= now) continue;
      const p = String(row.plan || '').toLowerCase();
      if (p === 'pro_max') return 'pro_max';
      if (p === 'pro') return 'pro';
    }
    return 'free';
  } catch {
    return 'free';
  }
}

/** Upsert one row per (user_id, date) in `activity`, plus (optionally) one
 * row per (user_id, topic_id) in `topic_interactions`. Silent-fail — never
 * throws, because this shouldn't ever break a user flow. */
export async function logActivity(input: LogInput): Promise<{ ok: boolean; error?: string }> {
  try {
    const uid = await currentUserId();
    if (!uid) return { ok: false, error: 'not-signed-in' };
    const date = todayUTCDate();
    const nowIso = new Date().toISOString();
    const secondsDelta = Math.max(0, Math.floor(input.seconds ?? 0));
    const incTopics = input.kind === 'topic' ? 1 : 0;
    const incTutor = input.kind === 'tutor' ? 1 : 0;

    // ---- activity: read-modify-write to bump counters without clobbering ----
    const { data: existingAct } = await supabase
      .from('activity')
      .select('id, study_seconds, topics_opened, tutor_messages')
      .eq('user_id', uid)
      .eq('date', date)
      .maybeSingle();

    if (existingAct) {
      await supabase
        .from('activity')
        .update({
          study_seconds: (existingAct.study_seconds ?? 0) + secondsDelta,
          topics_opened: (existingAct.topics_opened ?? 0) + incTopics,
          tutor_messages: (existingAct.tutor_messages ?? 0) + incTutor,
          updated_at: nowIso,
        })
        .eq('id', existingAct.id);
    } else {
      await supabase.from('activity').insert({
        user_id: uid,
        date,
        study_seconds: secondsDelta,
        topics_opened: incTopics,
        tutor_messages: incTutor,
      });
    }

    // ---- topic_interactions: optional (only when a topic is named) ----
    if (input.topic_id) {
      const { data: existingTi } = await supabase
        .from('topic_interactions')
        .select('id, open_count, topic_name, specialty')
        .eq('user_id', uid)
        .eq('topic_id', input.topic_id)
        .maybeSingle();

      if (existingTi) {
        await supabase
          .from('topic_interactions')
          .update({
            last_opened_ts: nowIso,
            open_count: (existingTi.open_count ?? 0) + 1,
            topic_name: input.topic_name || existingTi.topic_name,
            specialty: input.topic_specialty || existingTi.specialty,
          })
          .eq('id', existingTi.id);
      } else {
        await supabase.from('topic_interactions').insert({
          user_id: uid,
          topic_id: input.topic_id,
          topic_name: input.topic_name ?? 'Topic',
          specialty: input.topic_specialty ?? '',
          last_opened_ts: nowIso,
          open_count: 1,
        });
      }
    }
    return { ok: true };
  } catch (e: any) {
    // Never surface — logging must never break the UI.
    // eslint-disable-next-line no-console
    console.warn('[progressStore] logActivity failed', e?.message ?? e);
    return { ok: false, error: e?.message ?? 'unknown' };
  }
}

/** Consecutive-day streak driven by the `activity` table. Streak ends today
 * (if there's activity today) or yesterday (grace period). Missing both
 * days resets to 0. Matches the previous Mongo-side algorithm. */
export async function getStreakDays(): Promise<number> {
  const uid = await currentUserId();
  if (!uid) return 0;
  const { data } = await supabase
    .from('activity')
    .select('date')
    .eq('user_id', uid)
    .order('date', { ascending: false })
    .limit(400);
  if (!data || data.length === 0) return 0;
  const uniqueDates = Array.from(new Set(data.map((d: any) => d.date))).sort().reverse();
  const today = todayUTCDate();
  const latest = uniqueDates[0];
  const dayDiff = (a: string, b: string) => {
    const ta = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
    const tb = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
    return Math.round((ta - tb) / (24 * 3600 * 1000));
  };
  if (dayDiff(today, latest) > 1) return 0;
  let streak = 1;
  let prev = latest;
  for (let i = 1; i < uniqueDates.length; i++) {
    const cur = uniqueDates[i];
    const gap = dayDiff(prev, cur);
    if (gap === 1) {
      streak += 1;
      prev = cur;
    } else if (gap === 0) {
      continue;
    } else {
      break;
    }
  }
  return streak;
}

/** Returns weekly_hours (Mon..Sun, index 0=Monday) for the ISO week
 * containing today (UTC), plus total and whether today has any activity. */
export async function getWeeklyHours(): Promise<{
  weekly_hours: number[];
  total_hours_this_week: number;
  today_active: boolean;
}> {
  const uid = await currentUserId();
  if (!uid) return { weekly_hours: [0, 0, 0, 0, 0, 0, 0], total_hours_this_week: 0, today_active: false };
  const weekDates = utcMondayISO(new Date());
  const { data } = await supabase
    .from('activity')
    .select('date, study_seconds')
    .eq('user_id', uid)
    .in('date', weekDates);
  const byDate: Record<string, number> = {};
  (data ?? []).forEach((row: any) => {
    byDate[row.date] = row.study_seconds ?? 0;
  });
  const hours = weekDates.map((d) => Math.round(((byDate[d] ?? 0) / 3600) * 100) / 100);
  const total = Math.round(hours.reduce((a, b) => a + b, 0) * 100) / 100;
  const today = todayUTCDate();
  return { weekly_hours: hours, total_hours_this_week: total, today_active: !!byDate[today] };
}

function sourceOf(topicId: string): 'library' | 'tutor' {
  return topicId.startsWith('tutor:') ? 'tutor' : 'library';
}

/** Recent (within REVIEW_AFTER_DAYS) topic interactions, newest first. */
export async function getRecentTopics(limit = 3): Promise<HomeRecentTopic[]> {
  const uid = await currentUserId();
  if (!uid) return [];
  const cutoff = new Date(Date.now() - REVIEW_AFTER_DAYS * 24 * 3600 * 1000).toISOString();
  const { data } = await supabase
    .from('topic_interactions')
    .select('topic_id, topic_name, specialty, last_opened_ts, open_count')
    .eq('user_id', uid)
    .gt('last_opened_ts', cutoff)
    .order('last_opened_ts', { ascending: false })
    .limit(Math.max(1, Math.min(10, limit)));
  return (data ?? []).map((r: any) => ({
    id: r.topic_id,
    name: r.topic_name || 'Topic',
    specialty: r.specialty || '',
    opened_at: r.last_opened_ts,
    open_count: r.open_count ?? 1,
    source: sourceOf(r.topic_id),
  }));
}

/** Topics last touched between REVIEW_AFTER_DAYS and REVIEW_MAX_AGE_DAYS ago. */
export async function getDueForReview(limit = 3): Promise<HomeReviewTopic[]> {
  const uid = await currentUserId();
  if (!uid) return [];
  const now = Date.now();
  const upper = new Date(now - REVIEW_AFTER_DAYS * 24 * 3600 * 1000).toISOString();
  const lower = new Date(now - REVIEW_MAX_AGE_DAYS * 24 * 3600 * 1000).toISOString();
  const { data } = await supabase
    .from('topic_interactions')
    .select('topic_id, topic_name, specialty, last_opened_ts')
    .eq('user_id', uid)
    .lte('last_opened_ts', upper)
    .gte('last_opened_ts', lower)
    .order('last_opened_ts', { ascending: true })
    .limit(Math.max(1, Math.min(10, limit)));
  return (data ?? []).map((r: any) => {
    const ts = r.last_opened_ts ? new Date(r.last_opened_ts).getTime() : now;
    const days = Math.max(REVIEW_AFTER_DAYS, Math.floor((now - ts) / (24 * 3600 * 1000)));
    return {
      id: r.topic_id,
      name: r.topic_name || 'Topic',
      specialty: r.specialty || '',
      last_opened_at: r.last_opened_ts,
      days_since: days,
      source: sourceOf(r.topic_id),
    };
  });
}

/** Full paginated history of tutor + library interactions, most recent
 * first. Powers the History tab. Unlike getRecentTopics/getDueForReview
 * this does NOT time-window the results — the user sees everything they've
 * ever opened or shared, until the limit.
 */
export async function getFullHistory(limit = 200): Promise<HomeRecentTopic[]> {
  const uid = await currentUserId();
  if (!uid) return [];
  const { data } = await supabase
    .from('topic_interactions')
    .select('topic_id, topic_name, specialty, last_opened_ts, open_count')
    .eq('user_id', uid)
    .order('last_opened_ts', { ascending: false })
    .limit(Math.max(1, Math.min(500, limit)));
  return (data ?? []).map((r: any) => ({
    id: r.topic_id,
    name: r.topic_name || 'Topic',
    specialty: r.specialty || '',
    opened_at: r.last_opened_ts,
    open_count: r.open_count ?? 1,
    source: sourceOf(r.topic_id),
  }));
}

export async function getHomeData(limit = 3): Promise<HomeData> {
  const [streak, weekly, recent, due] = await Promise.all([
    getStreakDays(),
    getWeeklyHours(),
    getRecentTopics(limit),
    getDueForReview(3),
  ]);
  return {
    streak_days: streak,
    total_hours_this_week: weekly.total_hours_this_week,
    today_active: weekly.today_active,
    recent_topics: recent,
    due_for_review: due,
  };
}

export async function getProgressSummary(): Promise<ProgressSummary> {
  const [streak, weekly] = await Promise.all([getStreakDays(), getWeeklyHours()]);
  return {
    streak_days: streak,
    weekly_hours: weekly.weekly_hours,
    total_hours_this_week: weekly.total_hours_this_week,
    today_active: weekly.today_active,
  };
}
