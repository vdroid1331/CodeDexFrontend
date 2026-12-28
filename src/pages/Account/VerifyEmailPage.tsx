import { useState } from "react";
import { Link } from "react-router";

import { verifyEmail } from "../../api/auth";
import { ApiError } from "../../api/http";
import useForm from "../../hooks/useForm";
import useLinkToken from "../../hooks/useLinkToken";
import { Card, Field, FormError, SubmitButton } from "./parts";

function VerifyEmailPage() {
  const token = useLinkToken();
  const [isDone, setIsDone] = useState(false);
  const [needsUsername, setNeedsUsername] = useState(false);
  // Only when asked to: some mail programs open links to check them
  const { submit, isSending, error } = useForm(async ({ username }) => {
    try {
      await verifyEmail(token!, username);
      setIsDone(true);
    } catch (error) {
      if (error instanceof ApiError && error.details.field === "username") setNeedsUsername(true);
      throw error;
    }
  });

  if (isDone) {
    return (
      <Card title="Your account is ready">
        <Link className="btn btn-primary" to="/login">
          Log in
        </Link>
      </Card>
    );
  }
  if (!token) {
    return (
      <Card title="Confirm your email address">
        <p>Please open the link in the email we sent you.</p>
      </Card>
    );
  }
  return (
    <Card title="Confirm your email address">
      <form className="flex flex-col gap-4" onSubmit={submit}>
        {needsUsername && <Field label="Another username" name="username" autoComplete="nickname" minLength={3} maxLength={20} />}
        <FormError>{error}</FormError>
        <SubmitButton isSending={isSending}>Create my account</SubmitButton>
      </form>
    </Card>
  );
}

export default VerifyEmailPage;
