import type { OAuthProvider } from "codedex-shared/contracts";
import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router";

import { fetchProviders, logIn, logInWithCode, providerUrl } from "../../api/auth";
import { refresh, useUser } from "../../api/session";
import useForm from "../../hooks/useForm";
import toNextPath from "../../utils/nextPath";
import { Card, CodeField, Field, FormError, SubmitButton } from "./parts";

const PROVIDER_NAMES: Record<OAuthProvider, string> = { google: "Google", github: "GitHub" };

/** What can go wrong on the way back from Google or GitHub. */
const PROVIDER_ERRORS: Record<string, string> = {
  cancelled: "The login was cancelled.",
  unverified: "Your email address is not verified there, so we can't use it.",
  suspended: "This account is suspended.",
  closed: "New accounts can't be made right now.",
};

function ProviderButtons({ next }: { next: string }) {
  const [providers, setProviders] = useState<OAuthProvider[]>([]);
  useEffect(() => {
    // Without them, there is still the form
    fetchProviders().then(setProviders, () => {});
  }, []);

  if (providers.length === 0) return null;
  return (
    <>
      <div className="divider my-0 text-sm">or</div>
      {providers.map((provider) => (
        <a key={provider} className="btn btn-outline" href={providerUrl(provider, next)}>
          Continue with {PROVIDER_NAMES[provider]}
        </a>
      ))}
    </>
  );
}

function LoginPage() {
  const user = useUser();
  const [searchParams] = useSearchParams();
  // Google and GitHub logins come back here, with what happened after the #
  const [returned] = useState(new URLSearchParams(useLocation().hash.slice(1)));
  const [challenge, setChallenge] = useState(returned.get("challenge"));
  const next = toNextPath(returned.get("next") ?? searchParams.get("next"));
  const providerError = returned.get("error");

  useEffect(() => {
    if (returned.has("done")) refresh().catch(() => {});
    // The challenge should not stay in the address
    if (returned.size > 0) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [returned]);

  const password = useForm(async ({ email, password }) => setChallenge(await logIn(email, password)));
  const code = useForm(({ code }) => logInWithCode(challenge!, code));

  if (user) return <Navigate to={next} replace />;

  if (challenge) {
    return (
      <Card title="Two-factor login">
        <form className="flex flex-col gap-4" onSubmit={code.submit}>
          <CodeField />
          <FormError>{code.error}</FormError>
          <SubmitButton isSending={code.isSending}>Log in</SubmitButton>
        </form>
        <button className="link self-start text-sm" onClick={() => setChallenge(null)}>
          Start again
        </button>
      </Card>
    );
  }

  return (
    <Card title="Log in">
      <form className="flex flex-col gap-4" onSubmit={password.submit}>
        <Field label="Email address" name="email" type="email" autoComplete="username" />
        <Field label="Password" name="password" type="password" autoComplete="current-password" />
        <FormError>
          {password.error || (providerError ? PROVIDER_ERRORS[providerError] ?? "The login did not work. Please try again." : "")}
        </FormError>
        <SubmitButton isSending={password.isSending}>Log in</SubmitButton>
      </form>
      <ProviderButtons next={next} />
      <p className="flex justify-between text-sm">
        <Link className="link" to="/register">
          Create an account
        </Link>
        <Link className="link" to="/forgot-password">
          Forgot your password?
        </Link>
      </p>
    </Card>
  );
}

export default LoginPage;
