import {
  logActivity as _supaLogActivity,
  getHomeData as _supaGetHome,
  getProgressSummary as _supaGetProgressSummary,
} from '@/src/lib/progressStore';

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL as string;

async function req<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`API ${res.status}: ${t}`);
  }
  return res.json();
}

export const api = {
  onboard: (body: any) => req('/user/onboard', { method: 'POST', body: JSON.stringify(body) }),
  getUser: (uid: string) => req(`/user/${uid}`),
  topics: () => req<any[]>('/topics'),
  topic: (id: string) => req(`/topics/${id}`),
  search: (q: string) => req(`/search?q=${encodeURIComponent(q)}`),
  chat: (body: { user_id: string; session_id: string; message: string; mode?: 'simple' | 'med' }) =>
    req('/tutor/chat', { method: 'POST', body: JSON.stringify(body) }),
  chatHistory: (sessionId: string) => req(`/tutor/history?session_id=${sessionId}`),
  quizNext: (uid: string, topicId?: string) =>
    req(`/quiz/next?user_id=${uid}${topicId ? `&topic_id=${topicId}` : ''}`),
  quizAttempt: (body: any) => req('/quiz/attempt', { method: 'POST', body: JSON.stringify(body) }),
  progress: (uid: string) => req(`/progress/${uid}`),
  addBookmark: (body: any) => req('/bookmarks', { method: 'POST', body: JSON.stringify(body) }),
  bookmarks: (uid: string) => req(`/bookmarks/${uid}`),
  deleteBookmark: (id: string, uid: string) =>
    req(`/bookmarks/${id}?user_id=${uid}`, { method: 'DELETE' }),
  subscribeMock: (uid: string, plan = 'premium') =>
    req(`/subscription/mock?user_id=${uid}&plan=${plan}`, { method: 'POST' }),
  topicExplain: (id: string) => req(`/topics/${id}/explain`),
  supportChat: (body: { session_id: string; message: string }) =>
    req('/support/chat', { method: 'POST', body: JSON.stringify(body) }),
  logActivity: (body: {
    user_id: string;
    kind: 'topic' | 'tutor' | 'quiz';
    seconds?: number;
    topic_id?: string;
    topic_name?: string;
    topic_specialty?: string;
  }) =>
    // Migrated to Supabase (RLS-scoped, direct from the client). user_id is
    // ignored here because auth.uid() drives the write; kept in the signature
    // so existing call-sites don't need to change.
    _supaLogActivity({
      kind: body.kind,
      seconds: body.seconds,
      topic_id: body.topic_id,
      topic_name: body.topic_name,
      topic_specialty: body.topic_specialty,
    }),
  progressSummary: (_uid: string) => _supaGetProgressSummary(),
  home: (_uid: string) => _supaGetHome(),
  scanReminders: (uid: string) =>
    req<{ enqueued: any[]; count: number }>(`/reminders/scan/${uid}`, { method: 'POST' }),
  listReminders: (uid: string) =>
    req<{ reminders: any[] }>(`/reminders/${uid}`),
  registerPushToken: (body: {
    user_id: string;
    expo_push_token: string;
    device_platform?: string;
    device_id?: string;
  }) => req('/push/register', { method: 'POST', body: JSON.stringify(body) }),
  unregisterPushToken: (token: string) =>
    req(`/push/register?token=${encodeURIComponent(token)}`, { method: 'DELETE' }),
  sendTestReminder: (body: { user_id: string; title?: string; body?: string }) =>
    req('/reminders/test', { method: 'POST', body: JSON.stringify(body) }),
  processReminders: () =>
    req('/reminders/process', { method: 'POST' }),
};
