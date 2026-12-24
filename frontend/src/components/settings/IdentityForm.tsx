import { useState } from "react";
import { EMAIL_RULES, USERNAME_RULES } from "../../config";
import type { Identity, UpdateIdentityRequest } from "../../types/account";
import SettingsCard from "./SettingsCard";
import { inputClass, labelClass } from "../formStyles";

interface IdentityFormProps {
  identity: Identity;
  onSave: (request: UpdateIdentityRequest) => Promise<void>;
}

function IdentityForm({ identity, onSave }: IdentityFormProps) {
  const [username, setUsername] = useState(identity.username);
  const [email, setEmail] = useState(identity.email);

  return (
    <SettingsCard title="Account" onSave={() => onSave({ username, email: email.trim() })}>
      <label className={labelClass}>
        Username
        <input
          name="username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          minLength={USERNAME_RULES.minLength}
          maxLength={USERNAME_RULES.maxLength}
          pattern={USERNAME_RULES.pattern}
          title={USERNAME_RULES.hint}
          className={inputClass}
        />
        <small className="font-normal text-charcoal-brown-600">You can log in with this or your email. {USERNAME_RULES.hint}</small>
      </label>
      <label className={labelClass}>
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          maxLength={EMAIL_RULES.maxLength}
          className={inputClass}
        />
      </label>
    </SettingsCard>
  );
}

export default IdentityForm;
