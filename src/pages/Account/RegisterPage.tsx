import { MIN_PASSWORD_LENGTH } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import { register } from "../../api/auth";
import useForm from "../../hooks/useForm";
import { Card, Field, FormError, SubmitButton } from "./parts";

function RegisterPage() {
  const [sentTo, setSentTo] = useState("");
  const { submit, isSending, error } = useForm(async ({ email, username, password }) => {
    await register({ email, username, password });
    setSentTo(email);
  });

  if (sentTo) {
    return (
      <Card title="Check your email">
        <p>
          We sent a link to <strong>{sentTo}</strong>. Open it to finish creating your account.
        </p>
        <p className="text-sm opacity-70">Nothing there? Look in your spam folder, or check the address and sign up again.</p>
        <button className="link self-start text-sm" onClick={() => setSentTo("")}>
          Use another address
        </button>
      </Card>
    );
  }

  return (
    <Card title="Create an account">
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <Field label="Email address" name="email" type="email" autoComplete="email" />
        <Field label="Username" name="username" autoComplete="nickname" minLength={3} maxLength={20} hint="Everyone can see it. Letters, digits, - and _" />
        <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} hint={`At least ${MIN_PASSWORD_LENGTH} characters`} />
        <FormError>{error}</FormError>
        <SubmitButton isSending={isSending}>Create account</SubmitButton>
      </form>
      <p className="text-sm">
        Already have one?{" "}
        <Link className="link" to="/login">
          Log in
        </Link>
      </p>
    </Card>
  );
}

export default RegisterPage;
