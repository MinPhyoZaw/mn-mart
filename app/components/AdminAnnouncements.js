"use client";

import { useRef, useState } from "react";
import { getPushTokenForCurrentDevice } from "../lib/pushRegistration";

const TITLE = "NewYear Promotion Delivery Free";
const MESSAGE = 'December 31 ရက်နဲ့ January 1 ရက်နေ့မှာ Manaw Mart ကနေ တစ်ကြိမ်တည်း ကျပ် 30000 ကျော်ဖိုး၀ယ်ယူတဲ့ customer တိုင်းအတွက် ပိုဆောင်ခ "အခမဲ့" ။';

export default function AdminAnnouncements() {
  const [title, setTitle] = useState(TITLE);
  const [body, setBody] = useState(MESSAGE);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [confirming, setConfirming] = useState(false);
  const sending = useRef(false);
  const broadcastId = useRef(null);
  const valid = Boolean(title.trim() && body.trim());

  function edit(setValue, value) {
    setValue(value);
    setConfirming(false);
    setStatus("");
    broadcastId.current = null;
  }

  async function send(mode) {
    if (sending.current || !valid) return;
    sending.current = true;
    setBusy(true);
    setConfirming(false);
    setStatus("");
    try {
      const test = mode === "test";
      const token = test ? await getPushTokenForCurrentDevice() : null;
      if (test && !token) {
        setStatus("Enable push notifications on this device, then try again.");
        return;
      }

      if (!test) broadcastId.current ??= crypto.randomUUID();
      const response = await fetch("/api/admin/push/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token && { "X-Push-Device-Token": token }) },
        body: JSON.stringify({ mode, title, body, requestId: test ? undefined : broadcastId.current }),
      });
      const result = await response.json();
      if (!response.ok) {
        setStatus(result.message || "Could not confirm the send.");
      } else if (!result.attempted) {
        setStatus("No registered customer devices were found.");
      } else if (result.error === "firebase-configuration-failed") {
        setStatus("Firebase push is unavailable on this deployment.");
      } else {
        setStatus(`Firebase accepted ${result.sent} of ${result.attempted} device sends. ${result.failed} failed.`);
      }
    } catch {
      setStatus("Could not confirm the send. Retry from this screen to check the same request.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-xl font-semibold text-slate-900">Announcements</h2>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Title
            <input value={title} maxLength={120} disabled={busy} onChange={(e) => edit(setTitle, e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-base" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Message
            <textarea value={body} maxLength={240} rows={5} disabled={busy} onChange={(e) => edit(setBody, e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-base leading-loose" />
          </label>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-700">Expanded notification preview</h3>
          <div className="break-words rounded-2xl bg-slate-100 p-4">
            <p className="text-sm text-slate-600">Manaw Mart</p>
            <p className="mt-2 font-semibold text-slate-900">{title}</p>
            <p className="whitespace-pre-wrap text-sm leading-loose text-slate-700">{body}</p>
          </div>
          <p className="mt-2 text-sm text-slate-600">Opens Shopping when tapped. Appearance varies by device.</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !valid} onClick={() => send("test")} className="rounded-lg border border-emerald-700 px-4 py-2 font-semibold text-emerald-800 disabled:opacity-50">Send test to my device</button>
        <button type="button" disabled={busy || !valid} onClick={() => setConfirming(true)} className="rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white disabled:opacity-50">Send to customers</button>
      </div>
      {confirming && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="mb-3 text-sm text-slate-800">Send now to registered customer devices with push notifications enabled?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => send("broadcast")} className="rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white">Confirm send</button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2">Cancel</button>
          </div>
        </div>
      )}
      <p role="status" className="text-sm text-slate-700">{busy ? "Sending…" : status}</p>
    </section>
  );
}
