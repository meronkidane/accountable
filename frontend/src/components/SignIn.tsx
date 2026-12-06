import { useRef, useState, type FormEvent } from "react";

import { signIn } from "../lib/auth";
import { Field } from "./Field";

export function SignIn() {
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // State updates wait for the next render, so a fast double click needs a flag that changes at once.
  const sendingNow = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingNow.current) return;
    sendingNow.current = true;
    setSending(true);
    setProblem(null);
    const form = new FormData(event.currentTarget);
    const message = await signIn(String(form.get("email")), String(form.get("password")));
    // On success the app replaces this screen, so only a failure needs the form back.
    if (message) {
      setProblem(message);
      setSending(false);
      sendingNow.current = false;
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-5">
      <title>Sign in | Accountable</title>
      <form
        aria-label="Sign in"
        className="panel flex w-[400px] max-w-full flex-col gap-4 px-7 py-7"
        noValidate
        onSubmit={submit}
      >
        <h1 className="text-center text-[22px] leading-7 font-semibold">Accountable</h1>
        <Field label="Email" htmlFor="sign-in-email">
          <input id="sign-in-email" name="email" type="email" autoComplete="username" className="input" />
        </Field>
        <Field label="Password" htmlFor="sign-in-password">
          <input
            id="sign-in-password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="input"
          />
        </Field>
        <div className="flex flex-col gap-2">
          <button type="submit" className="btn btn-primary w-full" disabled={sending}>
            Sign in
          </button>
          {problem && (
            <p role="alert" className="text-[13px] leading-[18px] text-chip-alert">
              {problem}
            </p>
          )}
        </div>
        <p className="text-[13px] leading-[18px] text-muted">No account? Ask whoever runs Accountable to add you.</p>
      </form>
    </main>
  );
}
