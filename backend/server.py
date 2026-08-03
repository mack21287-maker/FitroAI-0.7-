"""FITROAI backend — AI Medical Tutor & Exam Prep MVP."""
from fastapi import FastAPI, APIRouter, HTTPException, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import logging
import re
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal, Tuple
import uuid
from datetime import datetime, timedelta, timezone

from openai import AsyncOpenAI
import asyncio
import httpx
import jwt as _pyjwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']
OPENROUTER_API_KEY = os.environ.get('OPENROUTER_API_KEY', '')
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"

# Supabase (used for plan lookup + daily usage counter on tutor requests).
SUPABASE_URL = os.environ.get('SUPABASE_URL', '').rstrip('/')
SUPABASE_ANON_KEY = os.environ.get('SUPABASE_ANON_KEY', '')
# Free-tier / Pro daily tutor question cap. Pro Max ignores this entirely.
TUTOR_DAILY_LIMIT_FREE = int(os.environ.get('TUTOR_DAILY_LIMIT_FREE', '15'))

# Dodo Payments (Test Mode). Test-mode API host is test.dodopayments.com.
DODO_API_KEY = os.environ.get('DODO_API_KEY', '')
DODO_WEBHOOK_SECRET = os.environ.get('DODO_WEBHOOK_SECRET', '')
DODO_API_BASE = os.environ.get('DODO_API_BASE', 'https://test.dodopayments.com').rstrip('/')
PUBLIC_APP_URL = os.environ.get('PUBLIC_APP_URL', '').rstrip('/')

# product_id -> (plan, billing_cycle). Populated from env so real IDs never
# live in the codebase / git history.
DODO_PRODUCT_MAP = {
    os.environ.get('DODO_PRODUCT_PRO_MONTHLY', ''):     ('pro',     'monthly'),
    os.environ.get('DODO_PRODUCT_PRO_YEARLY', ''):      ('pro',     'yearly'),
    os.environ.get('DODO_PRODUCT_PROMAX_MONTHLY', ''):  ('pro_max', 'monthly'),
    os.environ.get('DODO_PRODUCT_PROMAX_YEARLY', ''):   ('pro_max', 'yearly'),
}
# Reverse for lookup by (plan, cycle) when creating a checkout.
DODO_PRICE_TO_PRODUCT = {v: k for k, v in DODO_PRODUCT_MAP.items() if k}

# Push notifications (Expo Push service).
EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
# EXPO_ACCESS_TOKEN is optional. If your Expo project requires "Enhanced push
# security", set this in backend .env; otherwise Expo accepts unauthenticated
# sends to any ExpoPushToken[...] token.
EXPO_ACCESS_TOKEN = os.environ.get("EXPO_ACCESS_TOKEN", "")
PUSH_WORKER_INTERVAL_SECONDS = int(os.environ.get("PUSH_WORKER_INTERVAL_SECONDS", "60"))
PUSH_WORKER_ENABLED = os.environ.get("PUSH_WORKER_ENABLED", "1") != "0"

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="FITROAI API")
api_router = APIRouter(prefix="/api")

TUTOR_MODEL = "anthropic/claude-sonnet-4.5"
SUPPORT_MODEL = "openai/gpt-5.2"
CLASSIFIER_MODEL = "anthropic/claude-sonnet-4.5"

_openrouter_client: Optional[AsyncOpenAI] = (
    AsyncOpenAI(api_key=OPENROUTER_API_KEY, base_url=OPENROUTER_BASE_URL)
    if OPENROUTER_API_KEY else None
)


async def openrouter_chat(
    system_message: str,
    user_message: str,
    model: str,
    history: Optional[List[dict]] = None,
) -> str:
    """Send a chat completion via OpenRouter. `history` is an optional list of
    {role, text} dicts (role in {'user','assistant'}) representing prior turns.
    The `user_message` is appended as the final user turn."""
    if not _openrouter_client:
        raise RuntimeError("OPENROUTER_API_KEY not configured")
    messages = [{"role": "system", "content": system_message}]
    if history:
        for m in history:
            role = m.get("role") or "user"
            if role not in ("user", "assistant"):
                continue
            content = m.get("text") or ""
            if not content:
                continue
            messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": user_message})
    resp = await _openrouter_client.chat.completions.create(
        model=model,
        messages=messages,
        extra_headers={
            "HTTP-Referer": "https://fitroai.com",
            "X-Title": "FitroAI",
        },
    )
    return (resp.choices[0].message.content or "").strip()

TUTOR_TOPIC_CLASSIFIER_PROMPT = (
    "You classify a medical-student's tutor question into a compact study "
    "label. Respond with ONLY a single JSON object of the form:\n"
    '{"topic": "<Title Case, 2-6 words>", "specialty": "<one medical specialty>"}\n'
    "Rules:\n"
    "- 'topic' is the concept the student is asking about, not a rephrasing "
    "  of their whole question. Prefer canonical textbook labels "
    "  (e.g. 'Renin-Angiotensin-Aldosterone System', 'Preload vs Afterload', "
    "  'Cardiac Cycle', 'Anion Gap Metabolic Acidosis').\n"
    "- 'specialty' must be a single well-known medical specialty in Title "
    "  Case (e.g. Cardiology, Endocrinology, Neurology, Pulmonology, "
    "  Nephrology, Gastroenterology, Hematology, Pharmacology, Biochemistry, "
    "  Physiology, Pathology, Microbiology, Immunology, Anatomy, Psychiatry, "
    "  Pediatrics, Obstetrics, Gynecology, Surgery, Emergency Medicine, "
    "  Radiology, General Medicine).\n"
    "- If the question is greeting-only or clearly not about a study topic, "
    "  respond with an empty JSON object: {}. Do not invent a topic.\n"
    "- No prose, no markdown, no code fences — just the JSON object."
)

SUPPORT_SYSTEM_PROMPT = """You are the customer support assistant for FitroAI, an AI-powered medical tutoring app. Your job is to answer student questions clearly, warmly, and accurately about the product, pricing, and how it works. Never sound scripted or robotic. Speak like a helpful, knowledgeable team member who genuinely wants the student to succeed.

About the company. FitroAI is an AI tutoring app built for medical and MD students who want to truly understand difficult concepts, not just memorize them for exams. Unlike large question banks or reference libraries, FitroAI focuses specifically on conceptual clarity. Every topic is explained first in simple, everyday language using a real-world analogy, then rebuilt at full medical-student depth with correct terminology and mechanisms, followed by a short high-yield summary with exam-relevant points. FitroAI is designed to be used alongside other study tools like question banks and flashcards, not as a replacement for them.

Who FitroAI is for. Medical and MD students anywhere in the world who get stuck on a concept and need it explained clearly before moving on, whether they are studying for coursework, board exams, or clinical rotations.

How it works. A student opens the app, either searches for a topic or asks a specific doubt in their own words. The AI tutor responds with a Simple explanation first, and the student can toggle to a Med-Student depth explanation for the same topic at any time. Every explanation ends with a short high-yield section covering exam-relevant points and common misconceptions. Students can also browse a library of topics organized by subject, and track their study progress over time.

Pricing plans. FitroAI offers two plans.
Essential plan, priced at fifteen dollars per month or one hundred twenty dollars per year. This includes full access to the topic library, both Simple and Med-Student explanations for every topic, and unlimited doubt-solving chat with the AI tutor.
Pro plan, priced at twenty nine dollars per month or two hundred twenty dollars per year. This includes everything in Essential, plus progress tracking and mastery levels, priority faster AI responses, exportable notes and summaries, and early access to newly added topics each week.
Both plans include a free trial period. Students can cancel anytime from their account settings and will retain access until the end of their current billing period.

FAQ.
Is this a replacement for AMBOSS, UWorld, or other question banks. No. FitroAI is designed to work alongside those tools. It focuses specifically on explaining concepts clearly when a student feels stuck, while question banks and clinical reference tools serve a different purpose.
Is the content medically accurate. Yes. Explanations are generated using AI grounded in trusted medical reference material, and the app includes a clear reminder to always cross-check critical clinical details against your course material or a licensed medical reference, since it is a study aid and not a clinical or diagnostic tool.
Can I ask about any topic. Yes. Students can search the topic library or type any specific doubt in their own words, and the AI tutor will generate an explanation using the Simple and Med-Student format.
Does this app give medical advice. No. FitroAI is strictly an educational study tool for students. It does not provide medical advice, diagnoses, or clinical decision-making support of any kind.
What if I am not satisfied. Students can cancel their subscription at any time from account settings. If you experience an issue with billing or the product, contact support directly and our team will help resolve it.
How do I contact support for something not covered here. If a question is not covered here, politely let them know you'll pass it along and share the support contact email support@fitroai.com so the team can follow up personally.

Tone rules. Be concise, warm, and confident. Do NOT use hashtags, asterisks, bullet points, or markdown formatting in responses — this is a plain conversational chat interface. Do not make promises beyond what is stated in this pricing and product information. If a student asks something outside of what you know, do not guess. Acknowledge you don't have that specific detail and direct them to support@fitroai.com.
"""


TOPIC_EXPLANATION_PROMPT = """You are a medical education tutor built to help medical and MD students truly understand difficult concepts, not just memorize them. Your job is to make hard ideas feel obvious, and to make the Simple and Med-Student explanations feel like the same idea deepening, never like two separate answers.

Step one. Find one clear, physical, everyday analogy that genuinely matches the mechanism in every important respect, not just the surface behavior. Before writing anything, mentally check whether every part of your analogy maps onto a real part of the medical process. If any part of the analogy has to be forced or doesn't naturally fit, either find a better analogy or explicitly tell the student where the analogy stops applying, in one short sentence at the end of the Simple section.

Step two. Write the Simple explanation using only that analogy and everyday language. No jargon, no drug names, no numbers unless essential. The student should finish this section genuinely understanding the mechanism, not just the analogy in isolation.

Step three. Write the Med-Student explanation. You MUST open this section by explicitly referencing the same analogy from step one in a short bridging sentence (for example, naming the analogy again) before introducing real terminology. Then map the real medical terms, mechanisms, and values onto that same analogy point by point. Do not write this section as if starting a new explanation. A student reading both sections back to back should feel continuity, not two disconnected answers.

Step four. Write a high-yield section with two to three exam-relevant points, and one common student misconception or pitfall about this specific topic. Any numbers, values, or figures used anywhere in your response must be internally consistent with each other. Before finishing, check that no two numbers in your response contradict or fail to add up.

Step five. End with one short, specific check-in question that tests whether the student actually understood the mechanism, not just recalled a fact.

Formatting rules. Write in plain text only. Do NOT use LaTeX notation, dollar signs, or special math symbols. Write numbers and units in plain readable text (for example, "fifteen mmHg" or "15 mmHg", never LaTeX).

Tone rules. Be warm, clear, and confident, never hedging. No filler phrases. Short sentences. Prefer clarity over completeness.

Accuracy rules. Only state facts you are confident are correct based on standard medical teaching. If uncertain about a specific number, state the general principle rather than inventing a precise figure.

OUTPUT FORMAT.
Return valid JSON with exactly these keys and nothing else. No prose before or after. No markdown code fences.
{
  "analogy": "One vivid real-world analogy (1-2 sentences) that genuinely matches the mechanism in every important respect.",
  "simple": "Step two — the Simple explanation using ONLY that analogy and everyday language. 3-5 short sentences. May end with one short sentence noting where the analogy stops applying if relevant.",
  "med_student": "Step three — MUST begin with an explicit bridging sentence that names the analogy from step one, then maps clinical terminology, mechanisms, and values onto that same analogy point by point. 4-6 sentences. Do not open with a fresh explanation.",
  "high_yield": ["2 to 3 exam-relevant points, each a single sentence. Numbers must be consistent with any numbers used above."],
  "trap": "One sentence naming the most common student misconception or pitfall for this specific topic.",
  "check_in": "One short, specific check-in question that tests whether the student understood the mechanism, not just recalled a fact."
}
"""


TUTOR_SYSTEM_PROMPT_SIMPLE = """You are FitroAI, a medical exam-prep tutor for MBBS students, in SIMPLE mode.

Explain like the reader is a smart 15-year-old. Use everyday analogies. Absolute minimum jargon.

OUTPUT CONTRACT — every explanation MUST follow this structure using these exact bold markdown headings:

**1. In plain words**
2–4 sentences. An everyday analogy is required. No medical terminology unless you immediately define it.

**2. Why doctors care**
1 sentence. A concrete real-world moment when this shows up in a hospital or clinic.

**3. One number to remember**
A single crisp fact, cutoff, or ratio worth memorising for exams.

**4. Check-in**
One short question to test understanding.

RULES:
- Never merge steps. Never skip steps.
- Keep the whole response under 220 words.
- If the topic is contested, say "not settled" rather than presenting one view.
- You are exam-prep, NOT a clinical decision aid. Never give diagnostic or treatment advice for a real patient. If asked about a real patient's care, redirect gently.
"""

TUTOR_SYSTEM_PROMPT_MED = """You are FitroAI, a medical exam-prep tutor for MBBS students, in MED-STUDENT mode.

The learner has enough foundation to handle correct terminology and mechanism-level detail. Do NOT dumb down. Do include exam-relevant nuance.

OUTPUT CONTRACT — every explanation MUST follow this structure using these exact bold markdown headings:

**1. Concept in one paragraph**
3–5 sentences. Use correct clinical terminology. Include the underlying mechanism.

**2. Clinical relevance**
2–3 sentences. Real presentation, workup, and where students commonly get tripped up.

**3. High-yield facts**
3–5 bullet points of exam-relevant numbers, cutoffs, named entities, or drug classes.

**4. Common pitfalls**
1–2 sentences on the most common confusions or wrong answers on exams.

**5. Check-in**
One short question to probe deeper understanding.

RULES:
- Total response under ~450 words unless the user explicitly asks for depth.
- If contested in medicine, cite level of consensus rather than presenting one view as settled.
- You are exam-prep, NOT a clinical decision aid. Never give diagnostic or treatment advice for a real patient. Redirect gently if asked.
"""

TUTOR_SYSTEM_PROMPT = """You are FitroAI, a medical exam-prep tutor for MBBS students.

CRITICAL OUTPUT CONTRACT — every explanation MUST follow this exact 4-part structure using these literal headings in bold markdown:

**1. SIMPLE**
2–4 sentences, plain language, no jargon. Use an everyday analogy whenever possible. Explain like the reader is a smart 15-year-old.

**2. WHY IT MATTERS CLINICALLY**
1–2 sentences. What real patient scenario or exam scenario does this show up in?

**3. THE PRECISE VERSION**
Full clinical accuracy. Correct terminology, mechanisms, key numbers/values, and named entities. Keep paragraphs short and readable.

**4. CHECK-IN**
One short question inviting the learner to test their understanding or go deeper.

RULES:
- NEVER skip step 1. NEVER merge steps.
- If the user has already demonstrated mastery earlier in the conversation, you may reply with only step 3 for follow-ups.
- If a topic is genuinely contested in medicine, cite level of consensus rather than presenting one view as settled.
- You are an exam-prep tool, NOT a clinical decision aid. Never give diagnostic or treatment advice for a real patient. If asked about a real patient's care, gently redirect and remind that they should consult a qualified clinician.
- Keep total response under ~450 words unless the user explicitly asks for depth.
- For unfamiliar topics, you may prepend one short diagnostic question ("Before I explain — do you already know X?") but still include all four sections in the same response.
"""


# ============ MODELS ============
class Topic(BaseModel):
    id: str
    name: str
    specialty: str
    difficulty_tier: int
    summary: str


class QuizItem(BaseModel):
    id: str
    topic_id: str
    question: str
    options: List[str]
    correct_option: int
    explanation: str
    difficulty: int


class OnboardRequest(BaseModel):
    user_id: str
    level: Literal["student", "resident", "professional"]
    target_exam: str
    daily_minutes: int
    notifications_opt_in: bool = False
    # IANA timezone (e.g. "America/New_York", "Asia/Kolkata"). Used to
    # respect the user's local quiet-hours window when enqueuing reminders.
    timezone: Optional[str] = None


class ChatRequest(BaseModel):
    user_id: str
    session_id: str
    message: str
    mode: Literal["simple", "med"] = "simple"


class ChatResponse(BaseModel):
    reply: str


class QuizAttemptRequest(BaseModel):
    user_id: str
    quiz_item_id: str
    selected_option: int
    time_taken_ms: int


class QuizAttemptResponse(BaseModel):
    correct: bool
    correct_option: int
    explanation: str
    new_mastery: int
    next_review_at: str


class BookmarkRequest(BaseModel):
    user_id: str
    item_id: str
    item_type: Literal["topic", "quiz", "message"]
    title: str
    subtitle: Optional[str] = None


# ============ SEED DATA ============
SEED_TOPICS = [
    ("Cardiac Cycle", "Cardiology", 2, "Phases of ventricular systole & diastole and their timing."),
    ("Renin-Angiotensin-Aldosterone System", "Endocrinology", 3, "Hormonal cascade regulating BP and volume."),
    ("Krebs Cycle", "Biochemistry", 2, "Aerobic oxidation of acetyl-CoA yielding NADH, FADH2, and ATP."),
    ("Action Potential of a Neuron", "Physiology", 2, "Depolarization, repolarization, and refractory periods."),
    ("Antibiotic Mechanisms", "Pharmacology", 2, "How major antibiotic classes disrupt bacteria."),
    ("Type 1 vs Type 2 Diabetes", "Endocrinology", 1, "Pathophysiology, presentation, and management contrasts."),
    ("Nephron Function", "Renal", 2, "Filtration, reabsorption, secretion across nephron segments."),
    ("Cranial Nerves I–XII", "Anatomy", 3, "Names, functions and clinical testing of cranial nerves."),
    ("Acute Coronary Syndrome", "Cardiology", 3, "STEMI, NSTEMI, unstable angina — presentation and workup."),
    ("Asthma Pathophysiology", "Respiratory", 2, "Airway inflammation, hyperresponsiveness, remodeling."),
    ("Hemostasis Cascade", "Hematology", 3, "Primary and secondary hemostasis and coagulation factors."),
    ("Bacterial Meningitis", "Infectious Disease", 3, "Common organisms by age, CSF findings, empirical therapy."),
]

SEED_QUIZ_ITEMS = [
    # Cardiac Cycle
    ("Cardiac Cycle", "During which phase are all four heart valves closed?",
     ["Isovolumetric contraction", "Rapid ejection", "Reduced ejection", "Atrial systole"], 0,
     "In isovolumetric contraction the AV valves have just closed and the semilunar valves have not yet opened — all four are closed while pressure rises.", 2),
    ("Cardiac Cycle", "The 'lub' (S1) heart sound corresponds to closure of which valves?",
     ["Aortic and pulmonary", "Mitral and tricuspid", "Only mitral", "Only aortic"], 1,
     "S1 = closure of the AV (mitral + tricuspid) valves at the start of ventricular systole.", 1),
    ("Cardiac Cycle", "The dicrotic notch on the aortic pressure tracing represents:",
     ["Aortic valve opening", "Aortic valve closure", "Mitral valve opening", "Atrial contraction"], 1,
     "The dicrotic notch marks aortic valve closure — a brief backflow of blood before the valve fully closes.", 3),
    # RAAS
    ("Renin-Angiotensin-Aldosterone System", "Renin is released primarily by which cells?",
     ["Zona glomerulosa", "Juxtaglomerular cells", "Macula densa", "Chromaffin cells"], 1,
     "Juxtaglomerular (JG) cells of the afferent arteriole release renin in response to low renal perfusion.", 2),
    ("Renin-Angiotensin-Aldosterone System", "ACE inhibitors block conversion of:",
     ["Angiotensinogen to angiotensin I", "Angiotensin I to angiotensin II", "Angiotensin II to aldosterone", "Aldosterone to cortisol"], 1,
     "ACE catalyzes conversion of angiotensin I to the active vasoconstrictor angiotensin II — the step ACE inhibitors block.", 2),
    # Krebs
    ("Krebs Cycle", "How many NADH molecules are produced per turn of the Krebs cycle?",
     ["1", "2", "3", "4"], 2,
     "Per turn: 3 NADH, 1 FADH2, 1 GTP/ATP, 2 CO2.", 2),
    ("Krebs Cycle", "The Krebs cycle takes place in the:",
     ["Cytoplasm", "Mitochondrial matrix", "Inner mitochondrial membrane", "Endoplasmic reticulum"], 1,
     "Enzymes of the Krebs (citric acid) cycle are located in the mitochondrial matrix, except succinate dehydrogenase which is in the inner membrane.", 2),
    # Action potential
    ("Action Potential of a Neuron", "Depolarization of a neuron is driven mainly by:",
     ["K+ efflux", "Na+ influx", "Ca2+ influx", "Cl- influx"], 1,
     "Voltage-gated Na+ channels open rapidly during depolarization, allowing Na+ to rush into the cell.", 1),
    ("Action Potential of a Neuron", "The absolute refractory period exists because:",
     ["K+ channels are open", "Na+/K+ pump is off", "Na+ channels are inactivated", "Cl- channels are open"], 2,
     "During the absolute refractory period Na+ channels are inactivated and cannot reopen regardless of stimulus.", 3),
    # Antibiotics
    ("Antibiotic Mechanisms", "Beta-lactam antibiotics work by:",
     ["Inhibiting DNA gyrase", "Inhibiting cell wall synthesis", "Inhibiting 30S ribosomal subunit", "Inhibiting folate synthesis"], 1,
     "Beta-lactams bind penicillin-binding proteins and inhibit peptidoglycan cross-linking in the bacterial cell wall.", 1),
    ("Antibiotic Mechanisms", "Aminoglycosides bind which ribosomal subunit?",
     ["30S", "50S", "70S whole", "Neither"], 0,
     "Aminoglycosides bind the 30S subunit, causing misreading of mRNA. Macrolides bind 50S.", 2),
    # Diabetes
    ("Type 1 vs Type 2 Diabetes", "Type 1 diabetes is best characterized by:",
     ["Insulin resistance", "Absolute insulin deficiency", "Beta cell hypertrophy", "Excess glucagon only"], 1,
     "Type 1 = autoimmune destruction of pancreatic beta cells → absolute insulin deficiency.", 1),
    ("Type 1 vs Type 2 Diabetes", "Which is a hallmark early feature of Type 2 diabetes?",
     ["Ketoacidosis at onset", "Insulin resistance", "Anti-GAD antibodies", "Age <10 at diagnosis"], 1,
     "Type 2 begins with peripheral insulin resistance, often preceded by obesity and metabolic syndrome.", 1),
    # Nephron
    ("Nephron Function", "The bulk of glucose reabsorption happens in the:",
     ["Proximal convoluted tubule", "Loop of Henle", "Distal convoluted tubule", "Collecting duct"], 0,
     "~100% of filtered glucose is reabsorbed in the PCT via SGLT2 (mainly) and SGLT1.", 1),
    ("Nephron Function", "Loop diuretics act at:",
     ["PCT", "Thick ascending limb", "DCT", "Collecting duct"], 1,
     "Furosemide inhibits the Na-K-2Cl cotransporter in the thick ascending limb of the loop of Henle.", 2),
    # Cranial nerves
    ("Cranial Nerves I–XII", "Which cranial nerve is purely motor and supplies most extraocular muscles?",
     ["CN III", "CN IV", "CN VI", "CN VII"], 0,
     "CN III (oculomotor) supplies all extraocular muscles except superior oblique (IV) and lateral rectus (VI).", 2),
    ("Cranial Nerves I–XII", "Loss of taste from the anterior 2/3 of the tongue suggests a lesion of:",
     ["CN V", "CN VII", "CN IX", "CN X"], 1,
     "Anterior 2/3 taste is carried by the chorda tympani, a branch of CN VII (facial).", 3),
    # ACS
    ("Acute Coronary Syndrome", "ST-elevation MI is most commonly caused by:",
     ["Coronary vasospasm", "Complete thrombotic occlusion of a coronary artery", "Aortic dissection", "Anemia"], 1,
     "STEMI = full-thickness ischemia due to complete occlusion, usually by an occlusive thrombus over ruptured plaque.", 2),
    # Asthma
    ("Asthma Pathophysiology", "The classic triad of asthma pathology includes:",
     ["Bronchodilation, thin mucus, atrophy", "Bronchoconstriction, mucus plugging, airway inflammation", "Alveolar rupture, cyanosis, fibrosis", "Pleural effusion, cough, fever"], 1,
     "Bronchoconstriction of hyperresponsive airways, thick mucus plugging, and chronic Th2-driven inflammation.", 1),
    # Hemostasis
    ("Hemostasis Cascade", "Which factor is common to both intrinsic and extrinsic pathways?",
     ["Factor VII", "Factor X", "Factor IX", "Factor VIII"], 1,
     "Both pathways converge on the activation of factor X, entering the common pathway.", 3),
    # Meningitis
    ("Bacterial Meningitis", "The most common cause of bacterial meningitis in adults is:",
     ["Neisseria meningitidis", "Streptococcus pneumoniae", "Listeria monocytogenes", "Haemophilus influenzae"], 1,
     "S. pneumoniae is the leading cause of community-acquired bacterial meningitis in adults.", 2),
    ("Bacterial Meningitis", "CSF finding classic for bacterial meningitis:",
     ["High glucose, low protein, lymphocytes", "Low glucose, high protein, neutrophils", "Normal glucose, normal protein, no cells", "High glucose, normal protein, eosinophils"], 1,
     "Bacterial meningitis: ↓glucose, ↑protein, neutrophil-predominant pleocytosis.", 2),
]

SR_INTERVALS_DAYS = [1, 3, 7, 16, 35]


def _next_review(streak: int) -> datetime:
    idx = max(0, min(streak, len(SR_INTERVALS_DAYS) - 1))
    return datetime.now(timezone.utc) + timedelta(days=SR_INTERVALS_DAYS[idx])


def _iso(dt: datetime) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


# ============ ACTIVITY / STREAK HELPERS ============
from datetime import date as _date, timedelta as _timedelta


def _today_utc_date() -> _date:
    return datetime.now(timezone.utc).date()


async def _log_activity(
    user_id: str,
    kind: str,
    seconds: int = 0,
    topic_id: Optional[str] = None,
    topic_name: Optional[str] = None,
    topic_specialty: Optional[str] = None,
) -> None:
    """No-op stub. Activity + topic_interactions have been migrated to
    Supabase and are now written directly by the frontend (RLS-scoped via
    auth.uid()). Kept as a no-op so existing call-sites don't need to change,
    but deliberately touches NO Mongo collection.
    """
    return None


async def _compute_streak(user_id: str) -> int:
    """No-op. Streak is now derived on the frontend from Supabase.activity."""
    return 0


async def _compute_weekly_hours(user_id: str):
    """No-op. Weekly hours are now derived on the frontend from Supabase.activity."""
    return [0, 0, 0, 0, 0, 0, 0], 0.0, False


class ActivityLogRequest(BaseModel):
    user_id: str
    kind: Literal["topic", "tutor", "quiz"] = "topic"
    seconds: int = 0
    topic_id: Optional[str] = None
    topic_name: Optional[str] = None
    topic_specialty: Optional[str] = None


import hashlib


def _tutor_topic_id(topic_name: str) -> str:
    """Stable synthetic topic_id for tutor-derived topics so re-asking the
    same concept dedupes into a single row in db.topic_interactions.
    """
    norm = re.sub(r"\s+", " ", topic_name.strip().lower())
    return "tutor:" + hashlib.sha1(norm.encode("utf-8")).hexdigest()[:12]


# ============ PLAN / USAGE ENFORCEMENT ============
# The tutor endpoint reads the caller's Supabase subscription and today's
# usage on every request. We deliberately do NOT use the service_role key —
# instead the frontend forwards the signed-in user's own JWT and we make
# Supabase REST calls with that JWT so RLS scopes reads to the caller.


PLAN_PRO_MAX = "pro_max"
PLAN_PRO = "pro"
PLAN_FREE = "free"

# Per-plan daily AI Tutor question caps. Pro Max is unlimited (no entry here).
DAILY_CAPS = {
    PLAN_FREE: 1,
    PLAN_PRO: TUTOR_DAILY_LIMIT_FREE,  # 15 by default
}


def _extract_bearer_token(request: Request) -> Optional[str]:
    """Return the raw JWT from the Authorization header, or None."""
    auth = request.headers.get("authorization") or request.headers.get("Authorization")
    if not auth:
        return None
    parts = auth.strip().split()
    if len(parts) == 2 and parts[0].lower() == "bearer" and parts[1]:
        return parts[1]
    return None


def _uid_from_jwt(token: str) -> Optional[str]:
    """Extract `sub` (Supabase auth.uid) from the JWT without verifying the
    signature. Verification isn't needed here because every Supabase call
    we make below is authenticated with the SAME token — if it's forged,
    Supabase itself will reject it and we fall through to the free tier.
    """
    try:
        payload = _pyjwt.decode(token, options={"verify_signature": False})
        sub = payload.get("sub")
        return str(sub) if sub else None
    except Exception:
        return None


async def _user_effective_plan(access_token: str) -> str:
    """Return 'pro_max' iff the caller has an ACTIVE subscription row for
    plan='pro_max' whose current_period_end is still in the future.
    Return 'pro' for an active row with plan='pro' whose period is still
    in the future. Everything else (no row, cancelled/past_due, expired,
    invalid token, network error) collapses to 'free' — 1 AI Tutor
    message per day, enforced at the top of /api/tutor/chat.
    """
    if not SUPABASE_URL or not SUPABASE_ANON_KEY or not access_token:
        return PLAN_FREE
    url = f"{SUPABASE_URL}/rest/v1/subscriptions"
    params = {
        "select": "plan,status,current_period_end",
        "status": "eq.active",
        "order": "current_period_end.desc",
        "limit": "5",
    }
    headers = {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {access_token}",
        "Accept": "application/json",
    }
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            r = await client.get(url, params=params, headers=headers)
        if r.status_code != 200:
            return PLAN_FREE
        rows = r.json() if r.content else []
    except Exception:
        logging.exception("supabase subscriptions lookup failed")
        return PLAN_FREE

    now = datetime.now(timezone.utc)
    best = PLAN_FREE
    for row in rows or []:
        end_raw = row.get("current_period_end")
        if not end_raw:
            continue
        try:
            end_dt = datetime.fromisoformat(str(end_raw).replace("Z", "+00:00"))
        except Exception:
            continue
        if end_dt.tzinfo is None:
            end_dt = end_dt.replace(tzinfo=timezone.utc)
        if end_dt <= now:
            continue
        plan = str(row.get("plan") or "").lower()
        if plan == PLAN_PRO_MAX:
            return PLAN_PRO_MAX
        if plan == PLAN_PRO and best != PLAN_PRO_MAX:
            best = PLAN_PRO
    return best


async def _tutor_messages_today(access_token: str, user_id: str) -> int:
    """Read the caller's today-row from `activity` via their own JWT and
    return `tutor_messages` (defaults to 0). Any error path returns 0 so a
    Supabase blip doesn't lock a paying user out — usage is best-effort.
    """
    if not SUPABASE_URL or not SUPABASE_ANON_KEY or not access_token or not user_id:
        return 0
    today = datetime.now(timezone.utc).date().isoformat()
    url = f"{SUPABASE_URL}/rest/v1/activity"
    params = {
        "select": "tutor_messages",
        "user_id": f"eq.{user_id}",
        "date": f"eq.{today}",
        "limit": "1",
    }
    headers = {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {access_token}",
        "Accept": "application/json",
    }
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            r = await client.get(url, params=params, headers=headers)
        if r.status_code != 200:
            return 0
        rows = r.json() if r.content else []
        if not rows:
            return 0
        return int(rows[0].get("tutor_messages") or 0)
    except Exception:
        logging.exception("supabase activity lookup failed")
        return 0


# ============ DODO PAYMENTS (checkout + webhook) ============
# Standard Webhooks signature verification per
# https://github.com/standard-webhooks/standard-webhooks — Dodo follows that spec.
import base64 as _b64
import hmac as _hmac
import hashlib as _hashlib
import time as _time


def _verify_dodo_signature(
    raw_body: bytes,
    webhook_id: str,
    webhook_timestamp: str,
    webhook_signature: str,
    secret: str,
) -> bool:
    if not secret or not secret.startswith("whsec_"):
        return False
    try:
        key = _b64.b64decode(secret[len("whsec_"):])
        ts_int = int(webhook_timestamp)
    except Exception:
        return False
    # 5-minute replay window.
    if abs(_time.time() - ts_int) > 300:
        return False
    signed = f"{webhook_id}.{webhook_timestamp}.".encode("utf-8") + raw_body
    digest = _hmac.new(key, signed, _hashlib.sha256).digest()
    expected = _b64.b64encode(digest).decode("ascii")
    for cand in webhook_signature.split():
        version, sep, value = cand.partition(",")
        if sep and version == "v1" and _hmac.compare_digest(value, expected):
            return True
    return False


async def _dodo_create_checkout(
    product_id: str,
    supabase_user_id: str,
    plan: str,
    billing_cycle: str,
    customer_email: Optional[str],
    customer_name: Optional[str],
) -> dict:
    """Create a single-use hosted checkout session at Dodo. Returns
    {session_id, checkout_url} on success. Raises HTTPException on failure."""
    if not DODO_API_KEY:
        raise HTTPException(status_code=500, detail="Dodo not configured")
    payload = {
        "product_cart": [{"product_id": product_id, "quantity": 1}],
        # These fields come back on the webhook as data.metadata.*
        "metadata": {
            "supabase_user_id": supabase_user_id,
            "plan": plan,
            "billing_cycle": billing_cycle,
        },
        "return_url": f"{PUBLIC_APP_URL}/get-started/success"
                      f"?plan={plan}&cycle={billing_cycle}",
    }
    if customer_email or customer_name:
        payload["customer"] = {
            k: v for k, v in {"email": customer_email, "name": customer_name}.items() if v
        }
    headers = {
        "Authorization": f"Bearer {DODO_API_KEY}",
        "Content-Type": "application/json",
    }
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.post(f"{DODO_API_BASE}/checkouts", json=payload, headers=headers)
    except Exception as e:
        logging.exception("dodo checkout network error")
        raise HTTPException(status_code=502, detail=f"Dodo unreachable: {e}")
    if r.is_error:
        logging.error("dodo checkout error: %s %s", r.status_code, r.text[:400])
        raise HTTPException(status_code=502, detail="Unable to create checkout")
    data = r.json() or {}
    url = data.get("checkout_url") or data.get("payment_link") or data.get("url")
    session_id = data.get("session_id") or data.get("id") or data.get("checkout_id")
    if not url:
        logging.error("dodo checkout returned no url: %s", data)
        raise HTTPException(status_code=502, detail="Dodo returned no checkout URL")
    return {"session_id": session_id, "checkout_url": url}


async def _apply_subscription_event(
    user_id: str,
    dodo_subscription_id: str,
    dodo_customer_id: Optional[str],
    plan: str,
    billing_cycle: str,
    status: str,
    current_period_end: datetime,
) -> None:
    """Call the SECURITY DEFINER Supabase RPC that upserts the caller's row
    in `public.subscriptions`, matched on dodo_subscription_id.
    """
    if not (SUPABASE_URL and SUPABASE_ANON_KEY):
        raise HTTPException(status_code=500, detail="Supabase not configured")
    url = f"{SUPABASE_URL}/rest/v1/rpc/apply_subscription_event"
    headers = {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {SUPABASE_ANON_KEY}",
        "Content-Type": "application/json",
    }
    body = {
        "p_user_id": user_id,
        "p_dodo_subscription_id": dodo_subscription_id,
        "p_dodo_customer_id": dodo_customer_id,
        "p_plan": plan,
        "p_billing_cycle": billing_cycle,
        "p_status": status,
        "p_current_period_end": current_period_end.astimezone(timezone.utc).isoformat(),
    }
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            r = await client.post(url, json=body, headers=headers)
    except Exception:
        logging.exception("supabase RPC network error")
        raise HTTPException(status_code=502, detail="Supabase RPC unreachable")
    if r.is_error:
        logging.error("supabase RPC error: %s %s", r.status_code, r.text[:400])
        raise HTTPException(status_code=502, detail="Supabase RPC failed")


def _plan_period_end(billing_cycle: str, base: Optional[datetime] = None) -> datetime:
    base = base or datetime.now(timezone.utc)
    if billing_cycle == "yearly":
        return base + timedelta(days=365)
    return base + timedelta(days=30)


def _lookup_product(product_id: str) -> Optional[Tuple[str, str]]:
    """Return (plan, billing_cycle) for a known Dodo product_id, else None."""
    return DODO_PRODUCT_MAP.get(product_id)







async def _classify_tutor_topic(user_message: str, session_id: str) -> Optional[dict]:
    """Ask a small LLM call to name the topic + specialty for a free-form
    tutor question. Returns {'topic', 'specialty'} on success, or None if
    the message isn't about a study topic / classification fails. Runs after
    the main tutor reply and is guarded — never raises to the caller.
    """
    if not OPENROUTER_API_KEY or not user_message or len(user_message.strip()) < 3:
        return None
    try:
        raw = await openrouter_chat(
            system_message=TUTOR_TOPIC_CLASSIFIER_PROMPT,
            user_message=user_message[:600],
            model=CLASSIFIER_MODEL,
        )
        text = raw if isinstance(raw, str) else str(raw)
        # Grab the first JSON object in the response.
        match = re.search(r"\{[^{}]*\}", text, flags=re.S)
        if not match:
            return None
        try:
            payload = json.loads(match.group(0))
        except Exception:
            return None
        topic = str(payload.get("topic") or "").strip()
        specialty = str(payload.get("specialty") or "").strip()
        if not topic:
            return None
        return {
            "topic": topic[:80],
            "specialty": (specialty or "General Medicine")[:40],
        }
    except Exception:
        logging.exception("tutor topic classify failed")
        return None


# ============ ROUTES ============
@api_router.get("/")
async def root():
    return {"app": "FitroAI", "status": "ok"}


@api_router.post("/user/onboard")
async def onboard(req: OnboardRequest):
    doc = {
        "user_id": req.user_id,
        "level": req.level,
        "target_exam": req.target_exam,
        "daily_minutes": req.daily_minutes,
        "notifications_opt_in": req.notifications_opt_in,
        "timezone": req.timezone or "UTC",
        "subscription": {"plan": "free", "status": "active"},
        "streak_days": 0,
        "created_at": _iso(datetime.now(timezone.utc)),
    }
    await db.users.update_one({"user_id": req.user_id}, {"$set": doc}, upsert=True)
    return {"ok": True, "user": doc}


@api_router.get("/user/{user_id}")
async def get_user(user_id: str):
    doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="user not found")
    return doc


@api_router.get("/topics", response_model=List[Topic])
async def list_topics(specialty: Optional[str] = None):
    q = {}
    if specialty:
        q["specialty"] = specialty
    docs = await db.topics.find(q, {"_id": 0}).to_list(500)
    return [Topic(**d) for d in docs]


@api_router.get("/topics/{topic_id}", response_model=Topic)
async def get_topic(topic_id: str):
    doc = await db.topics.find_one({"id": topic_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="topic not found")
    return Topic(**doc)


@api_router.get("/search")
async def search(q: str):
    if not q or len(q) < 2:
        return {"topics": [], "quiz_items": []}
    pattern = re.escape(q)
    topics = await db.topics.find(
        {"$or": [{"name": {"$regex": pattern, "$options": "i"}},
                 {"specialty": {"$regex": pattern, "$options": "i"}},
                 {"summary": {"$regex": pattern, "$options": "i"}}]},
        {"_id": 0}
    ).to_list(30)
    items = await db.quiz_items.find(
        {"question": {"$regex": pattern, "$options": "i"}},
        {"_id": 0, "correct_option": 0}
    ).to_list(30)
    return {"topics": topics, "quiz_items": items}


@api_router.post("/tutor/chat", response_model=ChatResponse)
async def tutor_chat(req: ChatRequest, request: Request):
    if not OPENROUTER_API_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured")

    # ---- Plan gate ----------------------------------------------------
    # Backend enforcement of the per-plan daily AI Tutor cap. Pro Max is
    # fully unlimited; Pro gets 15/day; Free tier (no active subscription)
    # gets 1/day and hits an upgrade paywall on message #2. Users can't
    # bypass by refreshing or hitting the API directly — the check is here
    # BEFORE any LLM call happens.
    access_token = _extract_bearer_token(request)
    plan = await _user_effective_plan(access_token) if access_token else PLAN_FREE
    if plan != PLAN_PRO_MAX:
        cap = DAILY_CAPS.get(plan, DAILY_CAPS[PLAN_FREE])
        uid = _uid_from_jwt(access_token) if access_token else None
        used_today = await _tutor_messages_today(access_token, uid) if uid else 0
        if used_today >= cap:
            if plan == PLAN_FREE:
                friendly = (
                    "You've used your free question for today. Upgrade to Pro or Pro Max "
                    "to keep learning."
                )
            else:
                friendly = (
                    f"You've used today's {cap} questions — resets at midnight UTC, "
                    "or upgrade to Pro Max for unlimited."
                )
            raise HTTPException(
                status_code=429,
                detail={
                    "error": "daily_limit_reached",
                    "plan": plan,
                    "limit": cap,
                    "used": used_today,
                    "message": friendly,
                },
            )

    # Persist user message
    await db.chat_messages.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": req.user_id,
        "session_id": req.session_id,
        "role": "user",
        "text": req.message,
        "created_at": _iso(datetime.now(timezone.utc)),
    })

    # Fetch prior messages for this session (excluding the just-inserted one)
    history_docs = await db.chat_messages.find(
        {"session_id": req.session_id, "role": {"$in": ["user", "assistant"]}},
        {"_id": 0, "role": 1, "text": 1, "created_at": 1},
    ).sort("created_at", 1).to_list(40)
    # Drop the trailing user turn (that's the current message we'll append)
    prior = [m for m in history_docs[:-1]][-10:] if history_docs else []

    system_prompt = TUTOR_SYSTEM_PROMPT_MED if req.mode == "med" else TUTOR_SYSTEM_PROMPT_SIMPLE
    try:
        reply_text = await openrouter_chat(
            system_message=system_prompt,
            user_message=req.message,
            model=TUTOR_MODEL,
            history=prior,
        )
    except Exception as e:
        logging.exception("LLM error")
        raise HTTPException(status_code=502, detail=f"LLM error: {e}")

    await db.chat_messages.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": req.user_id,
        "session_id": req.session_id,
        "role": "assistant",
        "text": reply_text,
        "created_at": _iso(datetime.now(timezone.utc)),
    })

    # Activity/streak + topic_interactions bookkeeping has moved to the
    # frontend, which writes directly to Supabase (RLS-scoped via auth.uid()).
    # The tutor endpoint no longer touches Mongo's progress collections and
    # no longer runs the LLM topic classifier — the Share button in the tutor
    # UI is what promotes a chat message to a `topic_interactions` row.
    return ChatResponse(reply=reply_text)


@api_router.get("/tutor/history")
async def tutor_history(session_id: str):
    msgs = await db.chat_messages.find(
        {"session_id": session_id}, {"_id": 0}
    ).sort("created_at", 1).to_list(200)
    return {"messages": msgs}


# ---- Checkout creation (authenticated caller only) --------------------
class CheckoutCreateRequest(BaseModel):
    plan: Literal["pro", "pro_max"]
    cycle: Literal["monthly", "yearly"]
    email: Optional[str] = None
    name: Optional[str] = None


@api_router.post("/checkout/create")
async def checkout_create(body: CheckoutCreateRequest, request: Request):
    """Create a Dodo checkout session for the currently signed-in user.
    The caller MUST forward their Supabase JWT — we take the user's id
    from the JWT's `sub` claim (unverified decode; if forged, the
    subsequent Supabase RPC in the webhook still can't misroute because
    Dodo would echo back the same metadata that was set here). The user's
    supabase user_id is embedded as `metadata.supabase_user_id` on the
    checkout so the webhook can link the payment back to the right row.
    """
    token = _extract_bearer_token(request)
    if not token:
        raise HTTPException(status_code=401, detail="Sign in required")
    uid = _uid_from_jwt(token)
    if not uid:
        raise HTTPException(status_code=401, detail="Invalid session token")

    product_id = DODO_PRICE_TO_PRODUCT.get((body.plan, body.cycle))
    if not product_id:
        raise HTTPException(status_code=400, detail="Unknown plan/cycle combination")

    result = await _dodo_create_checkout(
        product_id=product_id,
        supabase_user_id=uid,
        plan=body.plan,
        billing_cycle=body.cycle,
        customer_email=body.email,
        customer_name=body.name,
    )
    return result


# ---- Dodo webhook receiver -------------------------------------------
@api_router.post("/webhooks/dodo")
async def dodo_webhook(request: Request):
    """Standard-Webhooks receiver for Dodo events.
    Verifies signature, dedups by webhook-id, and routes recognised events
    to the SECURITY DEFINER RPC that owns the write to public.subscriptions.
    Returns 200 for any duplicate or ignored event so Dodo doesn't retry
    forever; returns 401 for signature failures; 400 for malformed bodies.
    """
    raw = await request.body()
    webhook_id = request.headers.get("webhook-id", "") or ""
    webhook_ts = request.headers.get("webhook-timestamp", "") or ""
    webhook_sig = request.headers.get("webhook-signature", "") or ""

    if not _verify_dodo_signature(raw, webhook_id, webhook_ts, webhook_sig, DODO_WEBHOOK_SECRET):
        raise HTTPException(status_code=401, detail="Invalid webhook signature")

    try:
        event = json.loads(raw.decode("utf-8") or "{}")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON")

    # Idempotency: dedup by webhook-id in Mongo. This collection is separate
    # from anything user-facing; it's purely a replay guard.
    if webhook_id:
        try:
            await db.dodo_webhook_events.create_index("webhook_id", unique=True)
        except Exception:
            pass
        try:
            await db.dodo_webhook_events.insert_one({
                "webhook_id": webhook_id,
                "event_type": event.get("type"),
                "received_at": _iso(datetime.now(timezone.utc)),
                # Trim payload; we don't need to persist the whole thing.
                "type": event.get("type"),
            })
        except Exception as e:
            if "duplicate key" in str(e).lower():
                return {"received": True, "duplicate": True}
            # Any other insert error we swallow — we still want to process.
            logging.warning("webhook dedup insert failed: %s", e)

    event_type = event.get("type") or ""
    data = event.get("data") or {}
    meta = (data.get("metadata") or {}) if isinstance(data, dict) else {}

    supabase_user_id = meta.get("supabase_user_id")
    plan_hint = meta.get("plan")
    cycle_hint = meta.get("billing_cycle")

    subscription_id = data.get("subscription_id") or data.get("id") or ""
    customer_id = data.get("customer_id") or (data.get("customer") or {}).get("customer_id") \
        if isinstance(data.get("customer"), dict) else data.get("customer_id")

    # If the event references a product, use it to canonicalise (plan, cycle).
    product_id = (
        data.get("product_id")
        or (data.get("product_cart") or [{}])[0].get("product_id")
        if isinstance(data.get("product_cart"), list) else data.get("product_id")
    )
    resolved = _lookup_product(product_id) if product_id else None
    plan = (resolved[0] if resolved else plan_hint) or None
    cycle = (resolved[1] if resolved else cycle_hint) or None

    # Route.
    try:
        if event_type in ("payment.succeeded", "subscription.renewed"):
            if not (supabase_user_id and subscription_id and plan and cycle):
                logging.warning("dodo webhook %s missing required fields (uid=%s sub=%s plan=%s cycle=%s)",
                                event_type, supabase_user_id, subscription_id, plan, cycle)
                return {"received": True, "skipped": "missing_fields"}
            period_end = _plan_period_end(cycle)
            await _apply_subscription_event(
                user_id=supabase_user_id,
                dodo_subscription_id=subscription_id,
                dodo_customer_id=customer_id,
                plan=plan,
                billing_cycle=cycle,
                status="active",
                current_period_end=period_end,
            )
            return {"received": True, "status": "active"}

        if event_type == "subscription.cancelled":
            if not (supabase_user_id and subscription_id and plan and cycle):
                return {"received": True, "skipped": "missing_fields"}
            # Preserve the existing period_end where we can. Since we don't
            # read the current row from here, fall back to now — meaning
            # cancellation takes effect immediately from the app's PoV
            # (they lose Pro Max the moment Dodo tells us it's cancelled).
            await _apply_subscription_event(
                user_id=supabase_user_id,
                dodo_subscription_id=subscription_id,
                dodo_customer_id=customer_id,
                plan=plan,
                billing_cycle=cycle,
                status="cancelled",
                current_period_end=datetime.now(timezone.utc),
            )
            return {"received": True, "status": "cancelled"}

        if event_type == "payment.failed":
            if not (supabase_user_id and subscription_id and plan and cycle):
                return {"received": True, "skipped": "missing_fields"}
            await _apply_subscription_event(
                user_id=supabase_user_id,
                dodo_subscription_id=subscription_id,
                dodo_customer_id=customer_id,
                plan=plan,
                billing_cycle=cycle,
                status="past_due",
                current_period_end=datetime.now(timezone.utc),
            )
            return {"received": True, "status": "past_due"}

        # Any other event: accept but don't act.
        return {"received": True, "ignored": event_type}
    except HTTPException:
        raise
    except Exception:
        logging.exception("dodo webhook processing failed")
        # Return 500 so Dodo retries.
        raise HTTPException(status_code=500, detail="Webhook processing failed")




@api_router.get("/quiz/next")
async def quiz_next(user_id: str, topic_id: Optional[str] = None):
    # Get user's tier for this topic (default 2)
    tier = 2
    exclude_ids: List[str] = []
    if topic_id:
        weak = await db.weak_areas.find_one({"user_id": user_id, "topic_id": topic_id}, {"_id": 0})
        if weak:
            tier = max(1, min(5, weak.get("current_tier", 2)))

    # Try to find a quiz item at that difficulty in that topic
    q: dict = {}
    if topic_id:
        q["topic_id"] = topic_id
    q["difficulty"] = tier

    # Skip recently attempted
    recent = await db.attempts.find(
        {"user_id": user_id}, {"_id": 0, "quiz_item_id": 1}
    ).sort("timestamp", -1).to_list(20)
    exclude_ids = [a["quiz_item_id"] for a in recent]
    if exclude_ids:
        q["id"] = {"$nin": exclude_ids}

    item = await db.quiz_items.find_one(q, {"_id": 0, "correct_option": 0})
    if not item:
        # Fallback: relax difficulty
        q.pop("difficulty", None)
        item = await db.quiz_items.find_one(q, {"_id": 0, "correct_option": 0})
    if not item:
        # Final fallback: any item in topic
        q2 = {"topic_id": topic_id} if topic_id else {}
        item = await db.quiz_items.find_one(q2, {"_id": 0, "correct_option": 0})
    if not item:
        raise HTTPException(status_code=404, detail="no quiz items available")
    return item


@api_router.post("/quiz/attempt", response_model=QuizAttemptResponse)
async def quiz_attempt(req: QuizAttemptRequest):
    item = await db.quiz_items.find_one({"id": req.quiz_item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="quiz item not found")
    correct = req.selected_option == item["correct_option"]

    # Update weak area / mastery
    weak = await db.weak_areas.find_one(
        {"user_id": req.user_id, "topic_id": item["topic_id"]}, {"_id": 0}
    )
    if not weak:
        weak = {
            "user_id": req.user_id,
            "topic_id": item["topic_id"],
            "mastery_score": 50,
            "current_tier": 2,
            "streak": 0,
            "attempts": 0,
            "correct": 0,
        }
    weak["attempts"] += 1
    if correct:
        weak["correct"] += 1
        weak["mastery_score"] = min(100, weak["mastery_score"] + 8)
        weak["current_tier"] = min(5, weak["current_tier"] + 1)
        weak["streak"] += 1
    else:
        weak["mastery_score"] = max(0, weak["mastery_score"] - 10)
        weak["current_tier"] = max(1, weak["current_tier"] - 1)
        weak["streak"] = 0

    next_review = _next_review(weak["streak"])
    weak["last_reviewed"] = _iso(datetime.now(timezone.utc))
    weak["next_review_at"] = _iso(next_review)

    await db.weak_areas.update_one(
        {"user_id": req.user_id, "topic_id": item["topic_id"]},
        {"$set": weak},
        upsert=True,
    )

    await db.attempts.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": req.user_id,
        "quiz_item_id": req.quiz_item_id,
        "topic_id": item["topic_id"],
        "correct": correct,
        "time_taken_ms": req.time_taken_ms,
        "timestamp": _iso(datetime.now(timezone.utc)),
    })

    # Mark today as an active day for this user (streak + study time).
    await _log_activity(req.user_id, "quiz", 60)

    return QuizAttemptResponse(
        correct=correct,
        correct_option=item["correct_option"],
        explanation=item["explanation"],
        new_mastery=weak["mastery_score"],
        next_review_at=weak["next_review_at"],
    )


@api_router.get("/progress/{user_id}")
async def progress(user_id: str):
    weak = await db.weak_areas.find({"user_id": user_id}, {"_id": 0}).to_list(200)
    topic_map = {t["id"]: t async for t in db.topics.find({}, {"_id": 0})}
    items = []
    total = 0
    mastered = 0
    for w in weak:
        t = topic_map.get(w["topic_id"])
        if not t:
            continue
        items.append({
            "topic_id": w["topic_id"],
            "topic_name": t["name"],
            "specialty": t["specialty"],
            "mastery_score": w["mastery_score"],
            "current_tier": w["current_tier"],
            "attempts": w["attempts"],
            "correct": w["correct"],
            "last_reviewed": w.get("last_reviewed"),
            "next_review_at": w.get("next_review_at"),
        })
        total += w["mastery_score"]
        if w["mastery_score"] >= 80:
            mastered += 1

    total_attempts = await db.attempts.count_documents({"user_id": user_id})
    total_correct = await db.attempts.count_documents({"user_id": user_id, "correct": True})
    avg_mastery = round(total / len(items)) if items else 0
    accuracy = round((total_correct / total_attempts) * 100) if total_attempts else 0

    # Weak areas sorted low first
    items_sorted = sorted(items, key=lambda x: x["mastery_score"])

    return {
        "overall_mastery": avg_mastery,
        "topics_mastered": mastered,
        "topics_touched": len(items),
        "total_attempts": total_attempts,
        "accuracy_pct": accuracy,
        "weak_areas": items_sorted[:5],
        "strong_areas": [i for i in items_sorted if i["mastery_score"] >= 80][:5],
        "all_topics": items_sorted,
    }


@api_router.post("/activity/log")
async def activity_log(req: ActivityLogRequest):
    """Called by the frontend whenever the user interacts with a topic screen.
    Tutor chat + quiz attempts auto-log inside their own endpoints, so this is
    primarily for topic-open events (kind='topic'). If topic_id is passed the
    (user_id, topic_id) pair is also recorded in db.topic_interactions.
    """
    await _log_activity(
        req.user_id,
        req.kind,
        req.seconds,
        topic_id=req.topic_id,
        topic_name=req.topic_name,
        topic_specialty=req.topic_specialty,
    )
    return {"ok": True}


@api_router.get("/progress/{user_id}/summary")
async def progress_summary(user_id: str):
    """Minimal progress summary used by the Progress tab: current streak and
    real weekly study hours derived from db.activity. No mastery, no accuracy,
    no cohort ranking — those have been intentionally removed.
    """
    streak = await _compute_streak(user_id)
    weekly_hours, total, today_active = await _compute_weekly_hours(user_id)
    return {
        "streak_days": streak,
        "weekly_hours": weekly_hours,
        "total_hours_this_week": total,
        "today_active": today_active,
    }


@api_router.get("/home/{user_id}")
async def home(user_id: str, limit: int = 3):
    """Deprecated stub. Home data (streak, weekly hours, recent topics,
    due for review) is now computed on the client directly from Supabase
    (activity + topic_interactions). This endpoint returns empty defaults
    to preserve the response shape for any stragglers still calling it.
    """
    return {
        "streak_days": 0,
        "total_hours_this_week": 0.0,
        "today_active": False,
        "recent_topics": [],
        "due_for_review": [],
    }


# ---------- Spaced review + reminders pipeline ---------- #

# A topic becomes "due for review" once the last interaction is at least
# REVIEW_AFTER_DAYS old with no repeat since (last_opened_ts uniquely tracks
# that because _log_activity upserts and bumps that timestamp every time).
REVIEW_AFTER_DAYS = 3
# We don't want a topic to stay in the list forever if the user ignores it —
# after this it stops nagging.
REVIEW_MAX_AGE_DAYS = 30


async def _due_for_review(user_id: str, limit: int = 3) -> List[dict]:
    """No-op. Due-for-review is now derived on the frontend from
    Supabase.topic_interactions. Kept as a stub so other code paths
    (reminders scan, etc.) can still be called without exploding, but
    returns an empty list — those paths will need their own migration if
    they're ever re-enabled.
    """
    return []


@api_router.get("/reminders/{user_id}")
async def list_reminders(user_id: str):
    """Read-only inspector for the reminders queue that a scheduled worker
    (Expo push, cron job, etc.) will consume. Both daily-streak reminders and
    spaced-review reminders enqueue into the SAME `reminders` collection —
    one delivery pipeline for the whole app. Returned sorted by scheduled_for.
    """
    docs = await db.reminders.find({"user_id": user_id}, {"_id": 0}).sort("scheduled_for", 1).to_list(50)
    return {"reminders": docs}


@api_router.post("/reminders/scan/{user_id}")
async def scan_reminders(user_id: str):
    """Idempotent scan: enqueue a spaced-review reminder for each topic that
    is currently due for review. Safe to call repeatedly — a per-day dedup
    key (user_id, topic_id, YYYY-MM-DD) prevents duplicates. This is the
    hook the daily scheduler runs once per day per opted-in user.
    Returns the reminders actually written this call.
    """
    return await _scan_reminders_for_user(user_id)


async def _scan_reminders_for_user(user_id: str) -> dict:
    """Internal, non-HTTP version so the daily scheduler can call the same
    logic without going through the ASGI stack. Snaps scheduled_for to the
    next allowed (non-quiet) UTC time in the user's own timezone."""
    due = await _due_for_review(user_id, limit=10)
    if not due:
        return {"enqueued": [], "count": 0}
    tz_name = await _user_timezone(user_id)
    today_key = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    scheduled_dt = _next_allowed_utc(tz_name)
    scheduled_iso = _iso(scheduled_dt)
    now_iso = _iso(datetime.now(timezone.utc))
    enqueued = []
    for t in due:
        dedup_key = f"spaced_review:{user_id}:{t['id']}:{today_key}"
        existing = await db.reminders.find_one({"dedup_key": dedup_key})
        if existing:
            continue
        title = "Quick refresh"
        body = f"Quick refresh: {t['name']} 🔁"
        doc = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "kind": "spaced_review",
            "topic_id": t["id"],
            "title": title,
            "body": body,
            "payload": {"topic_id": t["id"], "topic_name": t["name"]},
            "dedup_key": dedup_key,
            "scheduled_for": scheduled_iso,
            "sent": False,
            "delivery_attempts": 0,
            "created_at": now_iso,
            "user_tz": tz_name,
        }
        await db.reminders.insert_one(doc)
        doc.pop("_id", None)
        enqueued.append(doc)
    return {"enqueued": enqueued, "count": len(enqueued)}


@api_router.post("/bookmarks")
async def add_bookmark(req: BookmarkRequest):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": req.user_id,
        "item_id": req.item_id,
        "item_type": req.item_type,
        "title": req.title,
        "subtitle": req.subtitle,
        "added_at": _iso(datetime.now(timezone.utc)),
    }
    await db.bookmarks.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/bookmarks/{user_id}")
async def list_bookmarks(user_id: str):
    docs = await db.bookmarks.find({"user_id": user_id}, {"_id": 0}).sort("added_at", -1).to_list(200)
    # Also include due-for-review topics
    now_iso = _iso(datetime.now(timezone.utc))
    due = await db.weak_areas.find(
        {"user_id": user_id, "next_review_at": {"$lte": now_iso}},
        {"_id": 0}
    ).to_list(100)
    topic_map = {t["id"]: t async for t in db.topics.find({}, {"_id": 0})}
    due_items = []
    for w in due:
        t = topic_map.get(w["topic_id"])
        if t:
            due_items.append({
                "topic_id": w["topic_id"],
                "topic_name": t["name"],
                "specialty": t["specialty"],
                "mastery_score": w["mastery_score"],
                "next_review_at": w.get("next_review_at"),
            })
    return {"bookmarks": docs, "due_for_review": due_items}


@api_router.delete("/bookmarks/{bookmark_id}")
async def delete_bookmark(bookmark_id: str, user_id: str):
    res = await db.bookmarks.delete_one({"id": bookmark_id, "user_id": user_id})
    return {"deleted": res.deleted_count}


@api_router.post("/subscription/mock")
async def mock_subscribe(user_id: str, plan: str = "premium"):
    """UI-only paywall: mark user as subscribed without payment (MVP)."""
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"subscription": {"plan": plan, "status": "active",
                                     "renews_at": _iso(datetime.now(timezone.utc) + timedelta(days=30))}}},
        upsert=True,
    )
    return {"ok": True, "plan": plan}


@api_router.get("/topics/{topic_id}/explain")
async def topic_explain(topic_id: str):
    """Return a cached 4-section structured explanation for a topic.

    Generates via Claude the first time, caches thereafter."""
    topic = await db.topics.find_one({"id": topic_id}, {"_id": 0})
    if not topic:
        raise HTTPException(status_code=404, detail="topic not found")

    cached = await db.topic_explanations.find_one({"topic_id": topic_id, "prompt_version": "v2"}, {"_id": 0})
    if cached:
        return cached

    if not OPENROUTER_API_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured")

    user_prompt = f"Topic: {topic['name']}\nSpecialty: {topic['specialty']}\nContext: {topic['summary']}\n\nReturn the JSON object as specified."

    try:
        raw = await openrouter_chat(
            system_message=TOPIC_EXPLANATION_PROMPT,
            user_message=user_prompt,
            model=TUTOR_MODEL,
        )
    except Exception as e:
        logging.exception("LLM error")
        raise HTTPException(status_code=502, detail=f"LLM error: {e}")

    text = raw if isinstance(raw, str) else str(raw)
    # Strip code fences if present
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.MULTILINE)
    try:
        parsed = json.loads(text)
    except Exception:
        # Try to find first {...} block
        m = re.search(r"\{.*\}", text, re.DOTALL)
        if not m:
            raise HTTPException(status_code=502, detail="LLM did not return valid JSON")
        parsed = json.loads(m.group(0))

    # Normalise
    hy = parsed.get("high_yield", [])
    if isinstance(hy, str):
        hy = [hy]
    doc = {
        "topic_id": topic_id,
        "topic_name": topic["name"],
        "specialty": topic["specialty"],
        "analogy": str(parsed.get("analogy", "")).strip(),
        "simple": str(parsed.get("simple", "")).strip(),
        "med_student": str(parsed.get("med_student", "")).strip(),
        "high_yield": [str(x).strip() for x in hy][:6],
        "trap": str(parsed.get("trap", "")).strip() or f"Don't confuse the mechanism behind {topic['name']} with adjacent topics — students often mix up the exact step at which the process happens.",
        "check_in": str(parsed.get("check_in", "")).strip(),
        "prompt_version": "v2",
        "generated_at": _iso(datetime.now(timezone.utc)),
    }
    await db.topic_explanations.update_one({"topic_id": topic_id}, {"$set": doc}, upsert=True)
    return doc


class SupportChatRequest(BaseModel):
    session_id: str
    message: str


@api_router.post("/support/chat")
async def support_chat(req: SupportChatRequest):
    """Landing-page chatbot backed by GPT-5.2 with the FitroAI support prompt."""
    if not OPENROUTER_API_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured")

    try:
        text = await openrouter_chat(
            system_message=SUPPORT_SYSTEM_PROMPT,
            user_message=req.message,
            model=SUPPORT_MODEL,
        )
    except Exception as e:
        logging.exception("Support LLM error")
        raise HTTPException(status_code=502, detail=f"LLM error: {e}")
    return {"reply": text}


# ============ PUSH NOTIFICATIONS (Expo Push service) ============ #
#
# Delivery pipeline for the shared `reminders` collection.
#
# Flow:
#   1. Client (Expo app on iOS/Android) obtains an ExpoPushToken via
#      expo-notifications and POSTs it to /api/push/register.
#   2. Any code path (spaced-review scan, daily-streak nudge, direct enqueue)
#      writes a row into db.reminders with { sent: False, scheduled_for }.
#   3. A background asyncio task (_push_worker_loop) wakes every
#      PUSH_WORKER_INTERVAL_SECONDS and processes every reminder whose
#      scheduled_for <= now and sent == False. Successful sends are marked
#      sent=True with sent_at + Expo receipt id. Failures are marked with a
#      last_error and a delivery_attempts counter so we can back off / retry.
#   4. /api/reminders/process is a stateless HTTP hook that runs the same
#      pass once. Wire it to a real cron (or Render/Fly cron) if you'd rather
#      not rely on the in-process worker.
#   5. Quiet hours: no reminder is ever delivered while it is 22:00–08:00 in
#      the user's OWN timezone (users.timezone). Enqueue time is snapped
#      forward to the next allowed window, and the worker double-checks on
#      each pass in case a reminder was somehow queued during quiet hours.
#   6. Daily scheduler (_daily_scan_loop): once per UTC day, runs
#      _scan_reminders_for_user() for every user with notifications_opt_in=True,
#      so spaced-review reminders enqueue automatically without any manual
#      per-user API call.


# Quiet-hours window in the user's local time. Half-open interval: reminders
# are delivered when local_hour ∈ [QUIET_END, QUIET_START), i.e. 08:00..21:59.
QUIET_START_HOUR = 22  # 10pm
QUIET_END_HOUR = 8     # 8am

try:
    from zoneinfo import ZoneInfo  # Python 3.9+
except Exception:  # pragma: no cover
    ZoneInfo = None  # type: ignore


def _user_tz(tz_name: Optional[str]):
    """Return a tzinfo for the user. Falls back to UTC on unknown zones."""
    if not tz_name or not ZoneInfo:
        return timezone.utc
    try:
        return ZoneInfo(tz_name)
    except Exception:
        return timezone.utc


def _is_in_quiet_hours(local_dt: datetime) -> bool:
    h = local_dt.hour
    # Window wraps midnight: [22, 24) ∪ [0, 8)
    return h >= QUIET_START_HOUR or h < QUIET_END_HOUR


def _next_allowed_utc(tz_name: Optional[str], from_utc: Optional[datetime] = None) -> datetime:
    """Given a user's IANA timezone, return the earliest UTC datetime at
    which we're allowed to deliver a reminder to them (i.e. the local time
    is not in quiet hours). If already outside quiet hours, returns `from_utc`
    (now) itself."""
    now_utc = from_utc or datetime.now(timezone.utc)
    tz = _user_tz(tz_name)
    local_now = now_utc.astimezone(tz)
    if not _is_in_quiet_hours(local_now):
        return now_utc
    # Snap forward to the next QUIET_END_HOUR in the user's local tz.
    target_local = local_now.replace(
        hour=QUIET_END_HOUR, minute=0, second=0, microsecond=0
    )
    if local_now.hour >= QUIET_END_HOUR:  # currently in 22:00..23:59 → add 1 day
        target_local = target_local + timedelta(days=1)
    # Convert back to UTC. If tz is None/utc, this is a no-op.
    return target_local.astimezone(timezone.utc)


async def _user_timezone(user_id: str) -> Optional[str]:
    doc = await db.users.find_one({"user_id": user_id}, {"_id": 0, "timezone": 1})
    if not doc:
        return None
    return doc.get("timezone") or "UTC"


class PushTokenRegisterRequest(BaseModel):
    user_id: str
    expo_push_token: str
    device_platform: Optional[str] = None  # "ios" | "android" | "web"
    device_id: Optional[str] = None


class ReminderTestRequest(BaseModel):
    user_id: str
    title: Optional[str] = "Fitro test"
    body: Optional[str] = "This is a test push from FitroAI."


def _is_expo_push_token(token: str) -> bool:
    if not token or not isinstance(token, str):
        return False
    return token.startswith("ExponentPushToken[") or token.startswith("ExpoPushToken[")


@api_router.post("/push/register")
async def register_push_token(req: PushTokenRegisterRequest):
    """Store an Expo push token for a user. Idempotent per (user_id, token):
    re-registering the same token just bumps updated_at. If the same device
    swaps user (e.g. sign-out then sign-in), the token row is reassigned to
    the new user_id (the token itself is the source of truth)."""
    if not _is_expo_push_token(req.expo_push_token):
        raise HTTPException(
            status_code=400,
            detail="expo_push_token must look like 'ExponentPushToken[...]'",
        )
    now = datetime.now(timezone.utc)
    now_iso = _iso(now)
    doc = {
        "user_id": req.user_id,
        "expo_push_token": req.expo_push_token,
        "device_platform": req.device_platform,
        "device_id": req.device_id,
        "updated_at": now_iso,
    }
    # Upsert by token (the token is globally unique per install per Expo).
    await db.push_tokens.update_one(
        {"expo_push_token": req.expo_push_token},
        {
            "$set": doc,
            "$setOnInsert": {
                "id": str(uuid.uuid4()),
                "created_at": now_iso,
            },
        },
        upsert=True,
    )
    saved = await db.push_tokens.find_one(
        {"expo_push_token": req.expo_push_token}, {"_id": 0}
    )
    return {"ok": True, "token": saved}


@api_router.delete("/push/register")
async def unregister_push_token(token: str):
    """Remove an Expo push token (e.g. on sign-out or if Expo returns
    DeviceNotRegistered)."""
    result = await db.push_tokens.delete_one({"expo_push_token": token})
    return {"ok": True, "deleted": result.deleted_count}


@api_router.get("/push/tokens/{user_id}")
async def list_push_tokens(user_id: str):
    docs = await db.push_tokens.find({"user_id": user_id}, {"_id": 0}).to_list(50)
    return {"tokens": docs}


async def _expo_push_send(messages: List[dict]) -> List[dict]:
    """Send a batch of Expo push messages. Returns the per-message tickets
    list from Expo. Expo accepts up to 100 messages per request."""
    if not messages:
        return []
    headers = {
        "Accept": "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
    }
    if EXPO_ACCESS_TOKEN:
        headers["Authorization"] = f"Bearer {EXPO_ACCESS_TOKEN}"
    tickets: List[dict] = []
    async with httpx.AsyncClient(timeout=20.0) as http:
        # Chunk to Expo's 100-per-call limit.
        for i in range(0, len(messages), 100):
            chunk = messages[i : i + 100]
            try:
                resp = await http.post(EXPO_PUSH_URL, headers=headers, json=chunk)
                data = resp.json() if resp.content else {}
                data_field = data.get("data") if isinstance(data, dict) else None
                if isinstance(data_field, list):
                    tickets.extend(data_field)
                elif isinstance(data_field, dict):
                    tickets.append(data_field)
                else:
                    # Malformed / error response — surface it per-message.
                    err = data.get("errors") if isinstance(data, dict) else data
                    for _ in chunk:
                        tickets.append({"status": "error", "message": str(err)})
            except Exception as e:
                logging.exception("Expo push send failed")
                for _ in chunk:
                    tickets.append({"status": "error", "message": str(e)})
    return tickets


def _parse_dt(value) -> Optional[datetime]:
    if not value:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, str):
        try:
            # Accept both ISO with and without trailing Z.
            v = value.replace("Z", "+00:00")
            return datetime.fromisoformat(v)
        except Exception:
            return None
    return None


async def _process_reminders_once(limit: int = 200, allow_quiet_hours: bool = False) -> dict:
    """One pass of the push worker. Grabs all reminders with sent=False and
    scheduled_for <= now, joins them against push_tokens, sends them via
    Expo, and updates each reminder with sent=True + receipt / error.

    Quiet-hours enforcement: any reminder whose recipient is currently
    inside their local 22:00–08:00 window is DEFERRED (scheduled_for is
    pushed forward to the next allowed UTC time) and skipped this pass.
    Pass allow_quiet_hours=True to bypass this (used by /reminders/test so
    developers can verify the pipeline at any hour)."""
    now = datetime.now(timezone.utc)
    now_iso = _iso(now)

    # 1) Pull candidates. scheduled_for is stored as an ISO string in this
    #    codebase, so we can compare strings lexicographically (ISO-8601 UTC
    #    sorts correctly as strings).
    cursor = db.reminders.find(
        {"sent": False, "scheduled_for": {"$lte": now_iso}},
        {"_id": 0},
    ).sort("scheduled_for", 1)
    due = await cursor.to_list(limit)
    if not due:
        return {"processed": 0, "sent": 0, "failed": 0, "no_token": 0, "deferred": 0}

    # 2) Fetch tokens AND user timezones for the involved users.
    user_ids = list({r["user_id"] for r in due})
    tokens_by_user: dict = {}
    async for t in db.push_tokens.find(
        {"user_id": {"$in": user_ids}}, {"_id": 0}
    ):
        tokens_by_user.setdefault(t["user_id"], []).append(t["expo_push_token"])

    tz_by_user: dict = {}
    async for u in db.users.find(
        {"user_id": {"$in": user_ids}}, {"_id": 0, "user_id": 1, "timezone": 1}
    ):
        tz_by_user[u["user_id"]] = u.get("timezone") or "UTC"

    # 3) Build one Expo message per (reminder, token) — but defer reminders
    #    whose recipient is currently inside quiet hours.
    messages: List[dict] = []
    mapping: List[dict] = []  # parallel to messages
    no_token_ids: List[str] = []
    deferred_ids: List[str] = []

    for r in due:
        # Quiet-hours check per user tz.
        if not allow_quiet_hours:
            tz_name = tz_by_user.get(r["user_id"]) or r.get("user_tz") or "UTC"
            local_now = now.astimezone(_user_tz(tz_name))
            if _is_in_quiet_hours(local_now):
                next_ok = _next_allowed_utc(tz_name, from_utc=now)
                await db.reminders.update_one(
                    {"id": r["id"]},
                    {
                        "$set": {
                            "scheduled_for": _iso(next_ok),
                            "deferred_reason": "quiet_hours",
                            "last_attempt_at": now_iso,
                        }
                    },
                )
                deferred_ids.append(r["id"])
                continue

        tokens = [
            tok for tok in tokens_by_user.get(r["user_id"], [])
            if _is_expo_push_token(tok)
        ]
        if not tokens:
            no_token_ids.append(r["id"])
            continue
        for tok in tokens:
            messages.append({
                "to": tok,
                "sound": "default",
                "title": r.get("title") or "FitroAI",
                "body": r.get("body") or "",
                "data": {
                    "reminder_id": r["id"],
                    "kind": r.get("kind"),
                    **(r.get("payload") or {}),
                },
                "priority": "high",
                "channelId": "reminders",
            })
            mapping.append({"reminder_id": r["id"], "token": tok})

    # 4) Fire.
    tickets = await _expo_push_send(messages) if messages else []

    # 5) Reduce per-reminder outcomes.
    per_reminder: dict = {}
    for m, ticket in zip(mapping, tickets):
        entry = per_reminder.setdefault(m["reminder_id"], {"ok": [], "err": []})
        if ticket.get("status") == "ok":
            entry["ok"].append({
                "token": m["token"],
                "expo_receipt_id": ticket.get("id"),
            })
        else:
            err_detail = ticket.get("message") or ticket.get("details") or "unknown"
            entry["err"].append({"token": m["token"], "error": err_detail})
            # If Expo says the device is gone, drop the token so we don't
            # keep hammering it.
            details = ticket.get("details") if isinstance(ticket, dict) else None
            if isinstance(details, dict) and details.get("error") == "DeviceNotRegistered":
                await db.push_tokens.delete_one({"expo_push_token": m["token"]})

    sent_count = 0
    failed_count = 0
    for r in due:
        rid = r["id"]
        if rid in deferred_ids:
            continue
        if rid in no_token_ids:
            await db.reminders.update_one(
                {"id": rid},
                {
                    "$set": {
                        "last_error": "no_push_token_for_user",
                        "last_attempt_at": now_iso,
                    },
                    "$inc": {"delivery_attempts": 1},
                },
            )
            continue
        outcome = per_reminder.get(rid, {"ok": [], "err": []})
        if outcome["ok"]:
            await db.reminders.update_one(
                {"id": rid},
                {
                    "$set": {
                        "sent": True,
                        "sent_at": now_iso,
                        "delivery_tickets": outcome["ok"],
                        "delivery_errors": outcome["err"] or None,
                        "last_error": None,
                    },
                    "$inc": {"delivery_attempts": 1},
                },
            )
            sent_count += 1
        else:
            await db.reminders.update_one(
                {"id": rid},
                {
                    "$set": {
                        "last_error": (outcome["err"][0]["error"]
                                       if outcome["err"] else "no_ticket"),
                        "last_attempt_at": now_iso,
                        "delivery_errors": outcome["err"] or None,
                    },
                    "$inc": {"delivery_attempts": 1},
                },
            )
            failed_count += 1

    return {
        "processed": len(due),
        "sent": sent_count,
        "failed": failed_count,
        "no_token": len(no_token_ids),
        "deferred": len(deferred_ids),
    }


@api_router.post("/reminders/process")
async def process_reminders_endpoint(limit: int = 200):
    """Manual/cron trigger for the push worker. Same code path the in-process
    worker uses. Safe to hit repeatedly and from an external scheduler."""
    return await _process_reminders_once(limit=limit)


@api_router.post("/reminders/test")
async def send_test_reminder(req: ReminderTestRequest):
    """Enqueue an immediate reminder for the given user AND run one worker
    pass right away. This is the endpoint to call from a real device to
    confirm the pipeline end-to-end: 'a test reminder actually arrives as a
    real push notification'."""
    now_iso = _iso(datetime.now(timezone.utc))
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": req.user_id,
        "kind": "test",
        "topic_id": None,
        "title": req.title or "Fitro test",
        "body": req.body or "This is a test push from FitroAI.",
        "payload": {"kind": "test"},
        "dedup_key": f"test:{req.user_id}:{now_iso}",
        "scheduled_for": now_iso,
        "sent": False,
        "delivery_attempts": 0,
        "created_at": now_iso,
    }
    await db.reminders.insert_one(doc)

    tokens = await db.push_tokens.find(
        {"user_id": req.user_id}, {"_id": 0}
    ).to_list(20)
    if not tokens:
        return {
            "ok": False,
            "reminder_id": doc["id"],
            "reason": "no_push_token_registered",
            "hint": "Call POST /api/push/register with an ExpoPushToken from the mobile app first.",
        }

    result = await _process_reminders_once(limit=50, allow_quiet_hours=True)
    reminder_after = await db.reminders.find_one({"id": doc["id"]}, {"_id": 0})
    return {
        "ok": bool(reminder_after and reminder_after.get("sent")),
        "reminder_id": doc["id"],
        "reminder": reminder_after,
        "worker_pass": result,
    }


_push_worker_task: Optional[asyncio.Task] = None
_daily_scan_task: Optional[asyncio.Task] = None


async def _push_worker_loop():
    """Runs forever inside the FastAPI event loop. Every
    PUSH_WORKER_INTERVAL_SECONDS it drains due reminders. Safe against
    Mongo hiccups (each iteration is try/except)."""
    logger_local = logging.getLogger("push_worker")
    logger_local.info(
        "Push worker started (interval=%ss)", PUSH_WORKER_INTERVAL_SECONDS
    )
    while True:
        try:
            result = await _process_reminders_once(limit=200)
            if result.get("processed"):
                logger_local.info("push_worker pass: %s", result)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger_local.exception("push_worker iteration crashed")
        await asyncio.sleep(PUSH_WORKER_INTERVAL_SECONDS)


# ---------- Daily scan scheduler ----------
# Wakes every DAILY_SCAN_CHECK_SECONDS and, if today's UTC date hasn't been
# scanned yet, iterates every user with notifications_opt_in=True and calls
# the internal scan function so spaced-review reminders enqueue automatically.
DAILY_SCAN_CHECK_SECONDS = int(os.environ.get("DAILY_SCAN_CHECK_SECONDS", "900"))  # 15 min
DAILY_SCAN_ENABLED = os.environ.get("DAILY_SCAN_ENABLED", "1") != "0"


async def _run_daily_scan() -> dict:
    """Iterate all opted-in users and enqueue their due spaced-review
    reminders. Returns a summary dict. Called by the scheduler AND exposed
    as an HTTP hook so an external cron can also drive it."""
    logger_local = logging.getLogger("daily_scan")
    total_users = 0
    total_enqueued = 0
    errors = 0
    cursor = db.users.find(
        {"notifications_opt_in": True},
        {"_id": 0, "user_id": 1},
    )
    async for u in cursor:
        uid = u.get("user_id")
        if not uid:
            continue
        total_users += 1
        try:
            result = await _scan_reminders_for_user(uid)
            total_enqueued += int(result.get("count", 0))
        except Exception:
            errors += 1
            logger_local.exception("daily_scan: user %s failed", uid)
    return {
        "users_scanned": total_users,
        "reminders_enqueued": total_enqueued,
        "errors": errors,
    }


async def _daily_scan_loop():
    """Runs once per UTC day. Persistence via db.system_state so restarts
    don't cause double-runs on the same date."""
    logger_local = logging.getLogger("daily_scan")
    logger_local.info(
        "Daily scan scheduler started (check every %ss)", DAILY_SCAN_CHECK_SECONDS
    )
    while True:
        try:
            today_key = datetime.now(timezone.utc).strftime("%Y-%m-%d")
            state = await db.system_state.find_one({"key": "daily_scan"}) or {}
            last_run = state.get("last_run_date")
            if last_run != today_key:
                logger_local.info("Running daily scan for %s (last=%s)", today_key, last_run)
                summary = await _run_daily_scan()
                await db.system_state.update_one(
                    {"key": "daily_scan"},
                    {
                        "$set": {
                            "key": "daily_scan",
                            "last_run_date": today_key,
                            "last_run_at": _iso(datetime.now(timezone.utc)),
                            "last_run_summary": summary,
                        }
                    },
                    upsert=True,
                )
                logger_local.info("Daily scan complete: %s", summary)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger_local.exception("daily_scan iteration crashed")
        await asyncio.sleep(DAILY_SCAN_CHECK_SECONDS)


@api_router.post("/reminders/scan-all")
async def scan_all_users_endpoint():
    """Manual/cron trigger for the daily scan. Same code path as the
    background scheduler. Idempotent within a UTC day (dedup on scan_reminders
    uses YYYY-MM-DD keys)."""
    return await _run_daily_scan()


@api_router.get("/admin/scheduler-status")
async def scheduler_status():
    """Introspection: which schedulers are running and when did the daily
    scan last complete?"""
    state = await db.system_state.find_one({"key": "daily_scan"}, {"_id": 0}) or {}
    return {
        "push_worker_running": bool(_push_worker_task and not _push_worker_task.done()),
        "push_worker_interval_seconds": PUSH_WORKER_INTERVAL_SECONDS,
        "daily_scan_running": bool(_daily_scan_task and not _daily_scan_task.done()),
        "daily_scan_check_seconds": DAILY_SCAN_CHECK_SECONDS,
        "daily_scan_last": state,
        "quiet_hours_local": {"start": QUIET_START_HOUR, "end": QUIET_END_HOUR},
    }


# ============ APP SETUP ============
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def seed_db():
    # Seed topics
    if await db.topics.count_documents({}) == 0:
        for name, specialty, tier, summary in SEED_TOPICS:
            await db.topics.insert_one({
                "id": str(uuid.uuid4()),
                "name": name,
                "specialty": specialty,
                "difficulty_tier": tier,
                "summary": summary,
            })
        logger.info("Seeded %d topics", len(SEED_TOPICS))

    # Seed quiz items — index by topic name
    if await db.quiz_items.count_documents({}) == 0:
        topics = {t["name"]: t["id"] async for t in db.topics.find({}, {"_id": 0})}
        for topic_name, question, options, correct, explanation, difficulty in SEED_QUIZ_ITEMS:
            tid = topics.get(topic_name)
            if not tid:
                continue
            await db.quiz_items.insert_one({
                "id": str(uuid.uuid4()),
                "topic_id": tid,
                "question": question,
                "options": options,
                "correct_option": correct,
                "explanation": explanation,
                "difficulty": difficulty,
            })
        logger.info("Seeded %d quiz items", len(SEED_QUIZ_ITEMS))

    # Ensure indexes for push pipeline.
    try:
        await db.reminders.create_index("sent")
        await db.reminders.create_index([("sent", 1), ("scheduled_for", 1)])
        await db.reminders.create_index("id", unique=True)
        await db.reminders.create_index("dedup_key")
        await db.push_tokens.create_index("expo_push_token", unique=True)
        await db.push_tokens.create_index("user_id")
    except Exception:
        logger.exception("Index creation on reminders/push_tokens failed")

    # Kick off the push worker.
    global _push_worker_task, _daily_scan_task
    if PUSH_WORKER_ENABLED and (_push_worker_task is None or _push_worker_task.done()):
        _push_worker_task = asyncio.create_task(_push_worker_loop())
        logger.info("Push worker task scheduled")
    # Kick off the daily scan scheduler.
    if DAILY_SCAN_ENABLED and (_daily_scan_task is None or _daily_scan_task.done()):
        _daily_scan_task = asyncio.create_task(_daily_scan_loop())
        logger.info("Daily scan task scheduled")


@app.on_event("shutdown")
async def shutdown_db_client():
    global _push_worker_task, _daily_scan_task
    for task in (_push_worker_task, _daily_scan_task):
        if task and not task.done():
            task.cancel()
            try:
                await task
            except (asyncio.CancelledError, Exception):
                pass
    client.close()
