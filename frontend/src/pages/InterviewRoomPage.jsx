import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { api } from '../lib/api';

function formatTime(totalSeconds) {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function InterviewRoomPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [transcript, setTranscript] = useState([]);
  const [answerText, setAnswerText] = useState('');
  const [rawNotesTranscript, setRawNotesTranscript] = useState('');
  const [sending, setSending] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [wrapUpHint, setWrapUpHint] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    api
      .getInterview(id)
      .then((data) => {
        if (data.status === 'completed') {
          navigate(`/results/${id}`, { replace: true });
          return;
        }
        setSession(data);
        setTranscript(data.transcript || []);
      })
      .catch((err) => setError(err.message || 'Could not load interview session.'))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  // Countdown / elapsed timer
  useEffect(() => {
    if (!session || completing) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [session, completing]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, sending]);

  // Optional Browser Speech Synthesis for AI replies in Practice Mode
  const speakText = (text) => {
    if (!voiceEnabled || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis errors
    }
  };

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const toggleMic = () => {
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRecognition) {
      setError('Speech recognition is not supported in this browser. Type your answer or try Chrome.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    setError('');
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = true;

    let finalChunk = answerText ? `${answerText.trim()} ` : '';
    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += `${chunk} `;
        } else {
          interim += chunk;
        }
      }
      setAnswerText((finalChunk + interim).trimStart());
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const handleSendAnswer = async (e) => {
    e?.preventDefault();
    const msg = answerText.trim();
    if (!msg || sending) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
    }

    setError('');
    setSending(true);
    const optimistic = [...transcript, { role: 'user', content: msg }];
    setTranscript(optimistic);
    setAnswerText('');

    try {
      const res = await api.sendChatTurn(id, msg);
      setTranscript(res.transcript || optimistic);
      setQuestionIndex(res.question_index);
      if (res.suggested_wrap_up) setWrapUpHint(true);
      if (res.reply) speakText(res.reply);
    } catch (err) {
      setError(err.message || 'Could not send your response.');
    } finally {
      setSending(false);
    }
  };

  const handleComplete = async () => {
    if (completing) return;
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setCompleting(true);
    setError('');
    try {
      await api.completeInterview(id, {
        duration_seconds: elapsedSeconds,
        transcript: session.mode === 'simulation' ? transcript : undefined,
        raw_transcript_text:
          session.mode === 'beyond_presence' && rawNotesTranscript.trim()
            ? rawNotesTranscript.trim()
            : undefined,
      });
      navigate(`/results/${id}`);
    } catch (err) {
      setError(err.message || 'Could not generate evaluation report.');
      setCompleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Entering interview room...
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">Interview not available</h1>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <button type="button" onClick={() => navigate('/setup')} className="btn-primary mt-6">
          Start New Interview
        </button>
      </div>
    );
  }

  const remaining = Math.max(0, (session.max_duration_seconds || 900) - elapsedSeconds);
  const lowTime = remaining <= 30;
  const focusAreas = session.interview_plan?.focus_areas || [];
  const plannedQuestions = session.interview_plan?.questions || [];
  const candidateTurns = transcript.filter((t) => t.role === 'user').length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Evaluating overlay */}
      {completing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-slate-900">Scoring your interview...</h2>
            <p className="mt-2 text-sm text-slate-500">
              Evaluating technical depth, communication, transcript evidence, and missing role
              skills.
            </p>
          </div>
        </div>
      )}

      {/* Room Top Bar */}
      <div className="surface-card animate-enter mb-5 flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
          <h1 className="text-base font-bold text-slate-900">{session.role_title}</h1>
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100">
            {session.experience_label}
          </span>
          {session.is_demo && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
              Demo Session
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-sm font-semibold ${
              lowTime
                ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatTime(remaining)}
          </div>

          <button
            type="button"
            onClick={handleComplete}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-red-700 hover:shadow-md active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <PhoneOff className="h-4 w-4" />
            End &amp; Score Interview
          </button>
        </div>
      </div>

      {session.mode_notice && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900 sm:text-sm">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <span>{session.mode_notice}</span>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="animate-enter-delayed grid gap-5 lg:grid-cols-12">
        {/* Main Stage */}
        <div className="lg:col-span-8">
          {session.mode === 'beyond_presence' && session.bey_embed_url ? (
            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <span className="h-2 w-2 rounded-full bg-blue-600" />
                  Beyond Presence Live AI Avatar
                </div>
                <a
                  href={session.bey_embed_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                >
                  Open in new tab
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
              <div className="relative aspect-[16/10] w-full bg-slate-900">
                <iframe
                  src={session.bey_embed_url}
                  title="Beyond Presence Live AI Interview Avatar"
                  allow="camera; microphone; fullscreen; display-capture; autoplay"
                  className="h-full w-full border-0"
                />
              </div>
              <div className="border-t border-slate-100 bg-slate-50 p-4">
                <label
                  htmlFor="raw-notes"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Optional transcript backup (if your Beyond Presence plan doesn&apos;t auto-sync messages)
                </label>
                <textarea
                  id="raw-notes"
                  rows={3}
                  value={rawNotesTranscript}
                  onChange={(e) => setRawNotesTranscript(e.target.value)}
                  placeholder="Interviewer: Tell me about RAG...&#10;Candidate: RAG retrieves relevant context before calling the LLM..."
                  className="input-field text-xs"
                />
              </div>
            </div>
          ) : (
            <div className="surface-card flex h-[640px] flex-col overflow-hidden">
              {/* Simulated Avatar Header Stage */}
              <div className="flex items-center justify-between border-b border-indigo-100 bg-gradient-to-r from-indigo-50 via-white to-cyan-50 px-5 py-4">
                <div className="flex items-center gap-4">
                  <div className="relative flex h-14 w-14 items-center justify-center">
                    {sending && (
                      <span className="avatar-pulse absolute inset-0 rounded-full bg-indigo-300" />
                    )}
                    <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-blue-500 text-lg font-bold text-white shadow-lg shadow-indigo-200">
                      A
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Alex · AI Interviewer</p>
                    <p className="text-xs text-slate-500">
                      {sending
                        ? 'Thinking of follow-up...'
                        : listening
                          ? 'Listening to your answer...'
                          : `Question ${Math.min(questionIndex + 1, Math.max(1, plannedQuestions.length))} of ${Math.max(1, plannedQuestions.length)}`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setVoiceEnabled((v) => !v)}
                  aria-pressed={voiceEnabled}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    voiceEnabled
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50'
                  }`}
                >
                  {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  {voiceEnabled ? 'Voice On' : 'Voice Off'}
                </button>
              </div>

              {/* Conversation Transcript */}
              <div className="flex-1 space-y-4 overflow-y-auto bg-gradient-to-b from-[#f8faff] to-white p-5">
                {transcript.map((turn, idx) => {
                  const isAI = turn.role === 'assistant';
                  return (
                    <div
                      key={idx}
                      className={`chat-message flex ${isAI ? 'justify-start' : 'justify-end'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                          isAI
                            ? 'rounded-tl-sm border border-indigo-100 bg-white text-slate-800'
                            : 'rounded-tr-sm bg-gradient-to-br from-indigo-600 to-blue-600 text-white'
                        }`}
                      >
                        <p
                          className={`mb-1 text-[10px] font-semibold uppercase tracking-wider ${
                            isAI ? 'text-indigo-600' : 'text-blue-100'
                          }`}
                        >
                          {isAI ? 'Alex (Interviewer)' : session.candidate_name}
                        </p>
                        <p className="whitespace-pre-wrap">{turn.content}</p>
                      </div>
                    </div>
                  );
                })}
                {sending && (
                  <div className="flex justify-start">
                    <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                      <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                      Formulating next question...
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {wrapUpHint && (
                <div className="flex items-center justify-between border-t border-emerald-200 bg-emerald-50 px-5 py-2.5 text-xs text-emerald-800">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Great job—all planned questions are covered!
                  </span>
                  <button
                    type="button"
                    onClick={handleComplete}
                    className="font-bold text-emerald-700 underline underline-offset-2"
                  >
                    Generate Score Report →
                  </button>
                </div>
              )}

              {/* Answer Input Bar */}
              <form
                onSubmit={handleSendAnswer}
                className="flex items-end gap-2.5 border-t border-slate-200 bg-white p-4"
              >
                <button
                  type="button"
                  onClick={toggleMic}
                  title={listening ? 'Stop dictation' : 'Speak your answer'}
                  aria-pressed={listening}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    listening
                      ? 'border-red-300 bg-red-50 text-red-600 ring-2 ring-red-100'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600'
                  }`}
                >
                  {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </button>

                <textarea
                  rows={2}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendAnswer();
                    }
                  }}
                  placeholder={
                    listening
                      ? 'Listening... speak naturally and click Send when done.'
                      : 'Type your answer (or click the mic to speak). Press Enter to send.'
                  }
                  className="input-field max-h-32 resize-none"
                />

                <button
                  type="submit"
                  disabled={!answerText.trim() || sending}
                  className="btn-primary h-11 px-4"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Side Guide Panel */}
        <aside className="space-y-5 lg:col-span-4">
          <div className="surface-card p-5">
            <h2 className="text-sm font-bold text-slate-900">Interview Focus Areas</h2>
            <p className="mt-1 text-xs text-slate-500">
              Skills we are evaluating during this session.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {focusAreas.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 ring-1 ring-indigo-100"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          <div className="surface-card p-5">
            <h2 className="text-sm font-bold text-slate-900">Session Snapshot</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Candidate</dt>
                <dd className="font-semibold text-slate-900">{session.candidate_name}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Mode</dt>
                <dd className="font-semibold text-slate-900">
                  {session.mode === 'beyond_presence' ? 'Live Avatar' : 'Voice / Text'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Answers Given</dt>
                <dd className="font-semibold text-blue-700">{candidateTurns}</dd>
              </div>
              {session.resume_filename && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Resume</dt>
                  <dd className="truncate font-medium text-slate-800">{session.resume_filename}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-cyan-50 p-5">
            <h2 className="text-sm font-bold text-indigo-900">Quick Tips for Higher Scores</h2>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-indigo-900/80">
              <li>• Lead with a clear 1-sentence answer before diving into details.</li>
              <li>• Mention concrete tools, metrics, and tradeoffs from your projects.</li>
              <li>• If unsure, talk through how you would debug or verify it.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
