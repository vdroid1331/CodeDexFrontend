import { MIN_PASSWORD_LENGTH } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import { forgotPassword, resetPassword } from "../../api/auth";
import useForm from "../../hooks/useForm";
import useLinkToken from "../../hooks/useLinkToken";
import { Card, Field, FormError, SubmitButton } from "./parts";

export function ForgotPasswordPage() {
  const [isSent, setIsSent] = useState(false);
  const { submit, isSending, error } = useForm(async ({ email }) => {
    await forgotPassword(email);
    setIsSent(true);
  });

  return (
    <Card title="Forgot your password?">
      {isSent ? (
        <p role="status">If this address has an account, it gets an email with a link. The link works for one hour.</p>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <Field label="Email address" name="email" type="email" autoComplete="username" />
          <FormError>{error}</FormError>
          <SubmitButton isSending={isSending}>Send me a link</SubmitButton>
        </form>
      )}
    </Card>
  );
}

export function ResetPasswordPage() {
  const token = useLinkToken();
  const [isDone, setIsDone] = useState(false);
  const { submit, isSending, error } = useForm(async ({ password }) => {
    await resetPassword(token!, password);
    setIsDone(true);
  });

  if (isDone) {
    return (
      <Card title="Your password was changed">
        <p>All devices were logged out.</p>
        <Link className="btn btn-primary" to="/login">
          Log in
        </Link>
      </Card>
    );
  }
  return (
    <Card title="Choose a new password">
      {token ? (
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} hint={`At least ${MIN_PASSWORD_LENGTH} characters`} />
          <FormError>{error}</FormError>
          <SubmitButton isSending={isSending}>Change password</SubmitButton>
        </form>
      ) : (
        <p>Please open the link in the email we sent you.</p>
      )}
    </Card>
  );
}
