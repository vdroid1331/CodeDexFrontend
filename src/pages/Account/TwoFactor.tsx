import type { CurrentUser } from "codedex-shared/contracts";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";

import { confirmTwoFactor, disableTwoFactor, prepareTwoFactor } from "../../api/auth";
import useForm from "../../hooks/useForm";
import { CodeField, FormError, SubmitButton } from "./parts";

/** Turns codes from an authenticator app on and off. */
function TwoFactor({ user }: { user: CurrentUser }) {
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const start = useForm(async () => setSetup(await prepareTwoFactor()));
  const confirm = useForm(async ({ code }) => {
    setRecoveryCodes(await confirmTwoFactor(code));
    setSetup(null);
  });
  const disable = useForm(async ({ code }) => {
    await disableTwoFactor(code);
    setRecoveryCodes([]);
  });

  if (recoveryCodes.length > 0) {
    return (
      <>
        <p>
          Two-factor login is on. <strong>Save these recovery codes now:</strong> they are only shown once. Each one works once, if you
          lose your phone.
        </p>
        <pre className="rounded-box bg-base-200 p-4 text-sm">{recoveryCodes.join("\n")}</pre>
        <button className="btn btn-sm self-start" onClick={() => setRecoveryCodes([])}>
          I saved them
        </button>
      </>
    );
  }
  if (user.twoFactor) {
    return (
      <form className="flex flex-col gap-4" onSubmit={disable.submit}>
        <p>It is on: logging in takes your password and a code.</p>
        <CodeField label="To turn it off, enter a code from your app or a recovery code" />
        <FormError>{disable.error}</FormError>
        <SubmitButton isSending={disable.isSending}>Turn off</SubmitButton>
      </form>
    );
  }
  if (setup) {
    return (
      <form className="flex flex-col gap-4" onSubmit={confirm.submit}>
        <p>Scan this with an authenticator app, then enter the code it shows.</p>
        <QRCodeSVG value={setup.uri} size={180} marginSize={2} title="QR code for your authenticator app" />
        <p className="break-all text-sm">
          Or type in this key: <code>{setup.secret}</code>
        </p>
        <CodeField label="Code" />
        <FormError>{confirm.error}</FormError>
        <SubmitButton isSending={confirm.isSending}>Turn on</SubmitButton>
      </form>
    );
  }
  return (
    <form className="flex flex-col gap-4" onSubmit={start.submit}>
      <p>Protect your account with a code from an app on your phone.</p>
      {user.needsTwoFactor && (
        <p role="note" className="text-warning">
          Your role ({user.roles.join(", ")}) needs this. Until it is on, you can only do what every user can.
        </p>
      )}
      <FormError>{start.error}</FormError>
      <SubmitButton isSending={start.isSending}>Set up</SubmitButton>
    </form>
  );
}

export default TwoFactor;
