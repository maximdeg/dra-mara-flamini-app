"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { requestPatientAccessAction } from "./actions";
import type { RequestAccessState } from "./types";
import styles from "./page.module.css";

/**
 * The Ver mis turnos form: phone and last name. Once submitted it shows the
 * same message whatever happened (see requestPatientAccessAction).
 */
export function RequestAccessForm() {
  const [state, action, pending] = useActionState<RequestAccessState, FormData>(
    requestPatientAccessAction,
    {},
  );

  if (state.ok) {
    return (
      <p className={styles.message} role="status">
        Si coinciden los datos de tu turno, te vamos a enviar un enlace a tu WhatsApp para que puedas ver tus turnos. El enlace tiene validez por 24 horas.
      </p>
    );
  }

  return (
    <form action={action} className={styles.form}>
      <Field label="Teléfono" required hint="El que usaste al sacar el turno.">
        <input
          type="tel"
          name="phone"
          required
          autoComplete="tel"
          inputMode="tel"
        />
      </Field>
      <Field label="Apellido" required>
        <input type="text" name="lastName" required autoComplete="family-name" />
      </Field>
      {state.error ? <Alert variant="error">{state.error}</Alert> : null}
      <Button type="submit" busy={pending} className={styles.submit}>
        {pending ? "Enviando…" : "Enviarme el enlace"}
      </Button>
    </form>
  );
}
