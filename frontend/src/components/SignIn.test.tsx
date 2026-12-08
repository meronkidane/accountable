import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MISMATCH_MESSAGE, UNREACHABLE_MESSAGE, useSession } from "../lib/auth";
import { DANA, TEST_AUTH_URL, sessionFor, signInForTests, user } from "../test-utils";
import { SignIn } from "./SignIn";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/** Supabase's sign-in address, answering with the reply given. Returns how often it was asked. */
function passwordSignIn(answer: () => Promise<Response> | Response) {
  const sent = vi.fn();
  vi.stubGlobal("fetch", async (url: string) => {
    if (url !== `${TEST_AUTH_URL}/token?grant_type=password`) throw new Error(`Unexpected ${url}`);
    sent();
    return answer();
  });
  return sent;
}

function SessionShown() {
  return <p data-testid="session">{useSession()}</p>;
}

function showSignIn() {
  signInForTests(null);
  render(
    <>
      <SignIn />
      <SessionShown />
    </>,
  );
}

async function typeIn(email: string, password: string) {
  await user().type(screen.getByLabelText("Email"), email);
  await user().type(screen.getByLabelText("Password"), password);
}

describe("the sign-in screen", () => {
  it("asks for the email with a keyboard that doesn't capitalize or correct it, and lets a password manager fill both", () => {
    showSignIn();
    const email = screen.getByLabelText("Email");
    expect(email.closest("form")).toBeTruthy();
    expect([
      email.getAttribute("type"),
      email.getAttribute("autocomplete"),
      email.getAttribute("autocapitalize"),
      email.getAttribute("spellcheck"),
    ]).toEqual(["email", "username", "off", "false"]);
    expect(screen.getByLabelText("Password").getAttribute("autocomplete")).toBe("current-password");
  });

  it("says how to get an account", () => {
    showSignIn();
    expect(screen.getByRole("heading", { name: "Accountable" })).toBeTruthy();
    expect(screen.getByText("No account? Ask whoever runs Accountable to add you.")).toBeTruthy();
  });

  it("signs in", async () => {
    showSignIn();
    passwordSignIn(() => json(200, sessionFor(DANA)));
    await typeIn("dana@example.com", "secret");
    await user().click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(screen.getByTestId("session").textContent).toBe("signed-in"));
  });

  it("sends once however fast the button is pressed", async () => {
    showSignIn();
    let answer: (reply: Response) => void = () => {};
    const sent = passwordSignIn(() => new Promise<Response>((resolve) => (answer = resolve)));
    await typeIn("dana@example.com", "secret");
    const button = screen.getByRole("button", { name: "Sign in" });
    await user().dblClick(button);
    await user().click(button);
    await user().keyboard("{Enter}");
    answer(json(200, sessionFor(DANA)));
    await waitFor(() => expect(screen.getByTestId("session").textContent).toBe("signed-in"));
    expect(sent).toHaveBeenCalledOnce();
  });

  it("says when the email and password don't match, and lets them try again", async () => {
    showSignIn();
    passwordSignIn(() => json(400, { code: "invalid_credentials", msg: "Invalid login credentials" }));
    await typeIn("dana@example.com", "wrong");
    await user().click(screen.getByRole("button", { name: "Sign in" }));
    expect((await screen.findByRole("alert")).textContent).toBe(MISMATCH_MESSAGE);
    expect((screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("says when Supabase can't be reached, and keeps what was typed", async () => {
    showSignIn();
    passwordSignIn(() => {
      throw new TypeError("Failed to fetch");
    });
    await typeIn("dana@example.com", "secret");
    await user().click(screen.getByRole("button", { name: "Sign in" }));
    expect((await screen.findByRole("alert")).textContent).toBe(UNREACHABLE_MESSAGE);
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("dana@example.com");
    expect((screen.getByLabelText("Password") as HTMLInputElement).value).toBe("secret");
  });
});
