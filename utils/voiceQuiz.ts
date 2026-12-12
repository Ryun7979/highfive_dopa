// こえモードの読み上げ（ブラウザの音声合成 Web Speech API）。
// 料金のかかる音声 API は使わない。ブラウザが持っている日本語の声から、質の高い順に1つ選ぶ。
// Edge のニューラル音声（Natural）や Chrome の「Google 日本語」はネットワークを使うので、
// オフラインのときはこのモードを選べなくする（CLAUDE.md の例外。2026-12-12 ユーザー決定）。
import { audioManager } from './audioManager';

// 数値はここだけで調整する
export const VOICE_REVEAL_MS = 1000;  // 正解したあと、答えの文字を見せておく時間（そのあと次の問題）
export const VOICE_REPEAT_MS = 4000;  // 読み終わってから次に読みなおすまでの間
export const VOICE_FIRST_DELAY_MS = 500; // 1問目は GO!! の音と重ならないよう少し待つ
export const VOICE_NEXT_DELAY_MS = 250;  // 2問目からは、クリアの音のすぐあと
const VOICE_RATE = 0.9;               // 子ども向けに少しゆっくり

const synth = (): SpeechSynthesis | null =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

// 声の点数。高いほど自然に聞こえる（名前で見分ける）
const voiceScore = (v: SpeechSynthesisVoice): number => {
  const name = v.name;
  if (/Natural/i.test(name)) return /Nanami/i.test(name) ? 100 : 95; // Edge のニューラル音声
  if (/Google/i.test(name)) return 80;                                // Chrome の Google 日本語
  if (/Online/i.test(name)) return 70;
  if (/Kyoko|O-ren/i.test(name)) return 50;                           // macOS / iOS
  if (/Haruka/i.test(name)) return 25;                                // Windows の中の声では いちばん聞きやすい
  return v.localService ? 20 : 30;                                    // Ayumi・Sayaka・Ichiro など
};

let chosen: SpeechSynthesisVoice | null = null;

const pickVoice = (voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null => {
  const ja = voices.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith('ja'));
  if (ja.length === 0) return null;
  return [...ja].sort((a, b) => voiceScore(b) - voiceScore(a))[0];
};

// 声の一覧はあとから届くことがある（Chrome）。届くまで少し待つ
export const loadVoice = (timeoutMs = 2000): Promise<SpeechSynthesisVoice | null> => {
  const s = synth();
  if (!s) return Promise.resolve(null);
  const now = pickVoice(s.getVoices());
  if (now) {
    chosen = now;
    return Promise.resolve(now);
  }
  return new Promise(resolve => {
    const done = () => {
      s.removeEventListener('voiceschanged', onChange);
      clearTimeout(timer);
      chosen = pickVoice(s.getVoices());
      resolve(chosen);
    };
    const onChange = () => { if (pickVoice(s.getVoices())) done(); };
    const timer = window.setTimeout(done, timeoutMs);
    s.addEventListener('voiceschanged', onChange);
  });
};

export const getVoiceName = () => chosen?.name ?? null;

// こえモードを選べるか。ネットワークにつながっていて、日本語の声があること
export const isVoiceModeAvailable = async (): Promise<boolean> => {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  return (await loadVoice()) !== null;
};

// 声の大きさは「おとの大きさ」の設定に合わせる（声は Web Audio を通らないので別に決める）
const VOICE_VOLUME = { HIGH: 1, MEDIUM: 0.7, LOW: 0.4, OFF: 0 } as const;

let current: SpeechSynthesisUtterance | null = null;
let safetyTimer = 0;

// --- 読み上げの遅れを調べるための記録（2026-12-12）---
// 最近 100件を globalThis.__dopaVoiceLog に残し、コンソールにも出す（console.debug。「詳細」レベルで見える）。
// t は ページを開いてからのミリ秒。遅れの原因（ジングル待ち・カットイン待ち・声の立ち上がり）を見分ける
export interface VoiceLogEntry { t: number; ev: string; [k: string]: unknown }
const logHolder = globalThis as { __dopaVoiceLog?: VoiceLogEntry[] };
export const voiceLog = (ev: string, data: Record<string, unknown> = {}) => {
  const entry: VoiceLogEntry = { t: Math.round(performance.now()), ev, ...data };
  const list = (logHolder.__dopaVoiceLog ??= []);
  list.push(entry);
  if (list.length > 100) list.shift();
  console.debug('[こえ]', ev, data);
};

const finish = (u: SpeechSynthesisUtterance, cb?: () => void, why: string = 'end') => {
  if (current !== u) return;
  voiceLog(why, { text: u.text });
  current = null;
  clearTimeout(safetyTimer);
  audioManager.setVoiceDuck(false);
  cb?.();
};

// 1回読む。読み終わり（または失敗）で onEnd。BGM と効果音は、読んでいるあいだだけ下げる
export const speakWord = (text: string, onEnd?: () => void, onStart?: () => void) => {
  const s = synth();
  if (!s) { onEnd?.(); return; }
  // 前の読み上げが残っていたか（cancel 直後の speak は遅れることがある）
  const busy = { speaking: s.speaking, pending: s.pending };
  stopVoice();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP';
  if (chosen) u.voice = chosen;
  u.rate = VOICE_RATE;
  u.volume = VOICE_VOLUME[audioManager.getVolume()];
  current = u;
  const calledAt = performance.now();
  u.onstart = () => {
    if (current !== u) return;
    // speak() を呼んでから声が出はじめるまで（ネットワークの声は、ここが長くなりうる）
    voiceLog('start', { text, latency: Math.round(performance.now() - calledAt) });
    audioManager.setVoiceDuck(true);
    onStart?.();
  };
  u.onend = () => finish(u, onEnd);
  u.onerror = e => finish(u, onEnd, `error:${e.error}`);
  // onend が来ないことがある（ブラウザの不具合）ので、長くても 6秒で終わりとみなす
  safetyTimer = window.setTimeout(() => finish(u, onEnd, 'timeout'), 6000);
  voiceLog('speak', { text, voice: u.voice?.name ?? null, ...busy });
  s.speak(u);
};

// 読んでいる途中でも止める。onEnd は呼ばない
export const stopVoice = () => {
  const s = synth();
  if (current) {
    current = null;
    clearTimeout(safetyTimer);
    audioManager.setVoiceDuck(false);
  }
  s?.cancel();
};
