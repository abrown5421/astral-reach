// A form for one dev action, built from its schema (AR-0061): the sim describes each action as
// JSON Schema, and each field becomes a text, number, checkbox or choice input. A new dev action
// gets a form without web changes. Fields named `commanderId` start with the current Commander.
import { actionJsonSchema, type ActionDefinition } from '@astral-reach/sim';
import { useState, type FormEvent } from 'react';
import { asApiError } from '../auth/form-errors';
import { Button, Checkbox, NumberField, Select, TextField } from '../ui';
import { useRunDevActionMutation } from './debug-api';
import styles from './DebugPanel.module.css';

interface FieldSchema {
  readonly type?: string;
  readonly enum?: readonly unknown[];
  readonly const?: unknown;
  readonly description?: string;
  readonly minimum?: number;
  readonly maximum?: number;
}

interface Field {
  readonly name: string;
  readonly kind: 'text' | 'number' | 'boolean' | 'choice';
  readonly required: boolean;
  readonly choices: readonly string[];
  readonly schema: FieldSchema;
}

/** The form fields of an action: every property but `type`. */
export function actionFields(definition: ActionDefinition): Field[] {
  const json = actionJsonSchema(definition) as {
    properties?: Record<string, FieldSchema>;
    required?: readonly string[];
  };
  const required = new Set(json.required ?? []);
  return Object.entries(json.properties ?? {})
    .filter(([name]) => name !== 'type')
    .map(([name, schema]) => ({
      name,
      schema,
      required: required.has(name),
      choices: (schema.enum ?? []).map(String),
      kind:
        schema.enum !== undefined
          ? 'choice'
          : schema.type === 'number' || schema.type === 'integer'
            ? 'number'
            : schema.type === 'boolean'
              ? 'boolean'
              : 'text',
    }));
}

type Values = Record<string, string | number | boolean | null>;

export function ActionForm({
  definition,
  galaxyId,
  commanderId,
}: {
  readonly definition: ActionDefinition;
  readonly galaxyId: string;
  readonly commanderId: string | null;
}) {
  const fields = actionFields(definition);
  const [values, setValues] = useState<Values>(() =>
    Object.fromEntries(
      fields.map((f) => [
        f.name,
        f.name === 'commanderId'
          ? (commanderId ?? '')
          : f.kind === 'boolean'
            ? false
            : f.kind === 'number'
              ? null
              : '',
      ]),
    ),
  );
  const [run, { isLoading, error, data, reset }] = useRunDevActionMutation();
  const set = (name: string, value: Values[string]) => {
    reset();
    setValues((v) => ({ ...v, [name]: value }));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const action: Record<string, unknown> = { type: definition.type };
    for (const f of fields) {
      const value = values[f.name];
      // Empty optional fields are left out, so the action's own defaults apply.
      if (value === '' || value === null) continue;
      action[f.name] = value;
    }
    await run({ galaxyId, action })
      .unwrap()
      .catch(() => undefined);
  }

  const problem = error === undefined ? null : asApiError(error);
  return (
    <form
      className={styles.actionForm}
      onSubmit={(e) => void submit(e)}
      aria-label={definition.type}
    >
      <h4 className={styles.actionName}>{definition.type}</h4>
      {fields.map((f) => {
        const label = f.required ? f.name : `${f.name} (optional)`;
        const value = values[f.name];
        if (f.kind === 'boolean')
          return (
            <Checkbox
              key={f.name}
              label={label}
              checked={value === true}
              onChange={(c) => set(f.name, c)}
            />
          );
        if (f.kind === 'number')
          return (
            <NumberField
              key={f.name}
              label={label}
              value={typeof value === 'number' ? value : null}
              onChange={(n) => set(f.name, n)}
              {...(f.schema.minimum === undefined ? {} : { min: f.schema.minimum })}
              {...(f.schema.maximum === undefined ? {} : { max: f.schema.maximum })}
            />
          );
        if (f.kind === 'choice')
          return (
            <Select
              key={f.name}
              label={label}
              value={typeof value === 'string' ? value : ''}
              onChange={(v) => set(f.name, v)}
              options={[
                ...(f.required ? [] : [{ value: '', label: '(none)' }]),
                ...f.choices.map((c) => ({ value: c, label: c })),
              ]}
            />
          );
        return (
          <TextField
            key={f.name}
            label={label}
            value={typeof value === 'string' ? value : ''}
            onChange={(v) => set(f.name, v)}
          />
        );
      })}
      <Button type="submit" busy={isLoading} busyLabel="Running…">
        Run {definition.type}
      </Button>
      {problem !== null && (
        <p className={styles.error} role="alert">
          {problem.message}
        </p>
      )}
      {data !== undefined && (
        <p className={styles.result} role="status">
          Done. Events: {data.events.map((e) => e.kind).join(', ') || 'none'}.
        </p>
      )}
    </form>
  );
}
