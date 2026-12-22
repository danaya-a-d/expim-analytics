"use client";

import { useId, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import {
  addPurchaseAction,
  addSaleAction,
  resetDataAction,
  type ActionResult,
} from "@/app/actions";
import { Modal } from "./modal";

interface Option {
  id: number;
  label: string;
}
type Saved = Extract<ActionResult, { ok: true }>;
type Failed = Extract<ActionResult, { ok: false }>;

/**
 * Отправка через onSubmit, а не <form action>: React сбрасывает поля после
 * action, а при ошибке ввод должен остаться.
 */
function useSubmit(action: (form: FormData) => Promise<ActionResult>, onSaved: (r: Saved) => void) {
  const [failure, setFailure] = useState<Failed>();
  const [pending, startTransition] = useTransition();
  // disabled появляется после рендера; ref ловит второй клик и до него.
  const sending = useRef(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    const form = event.currentTarget;

    startTransition(async () => {
      try {
        const result = await action(new FormData(form));
        if (result.ok) {
          onSaved(result);
          form.closest("dialog")?.close();
          return;
        }
        setFailure(result);
        const firstInvalid = Object.keys(result.fieldErrors)
          .map((name) => form.elements.namedItem(name))
          .find((element) => element instanceof HTMLElement);
        firstInvalid?.focus();
      } catch {
        setFailure({
          ok: false,
          fieldErrors: {},
          formError:
            "Нет ответа от сервера. Прежде чем отправлять снова, обновите страницу и проверьте, не сохранилась ли операция.",
        });
      } finally {
        sending.current = false;
      }
    });
  }

  return { failure, pending, onSubmit };
}

function Field({
  name,
  label,
  error,
  children,
}: {
  name: string;
  label: string;
  error?: string;
  children: (props: {
    id: string;
    name: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        name,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? errorId : undefined,
      })}
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

function SelectField(props: { name: string; label: string; options: Option[]; error?: string }) {
  return (
    <Field name={props.name} label={props.label} error={props.error}>
      {(field) => (
        <select {...field} defaultValue="">
          <option value="">Выберите из списка</option>
          {props.options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function InputField(props: {
  name: string;
  label: string;
  error?: string;
  type?: "date";
  inputMode?: "numeric" | "decimal";
  defaultValue?: string;
  max?: string;
}) {
  return (
    <Field name={props.name} label={props.label} error={props.error}>
      {(field) => (
        <input
          {...field}
          type={props.type ?? "text"}
          inputMode={props.inputMode}
          defaultValue={props.defaultValue}
          max={props.max}
          autoComplete="off"
        />
      )}
    </Field>
  );
}

function FormFooter({
  failure,
  pending,
  label,
}: {
  failure?: Failed;
  pending: boolean;
  label: string;
}) {
  return (
    <>
      <div role="alert">
        {failure?.formError && <p className="form-error">{failure.formError}</p>}
      </div>
      <button type="submit" className="button primary" disabled={pending}>
        {pending ? "Сохраняем…" : label}
      </button>
    </>
  );
}

interface FormProps {
  today: string;
  options: Option[];
  onSaved: (result: Saved) => void;
  onClose: () => void;
}

export function PurchaseForm({ today, options, onSaved, onClose }: FormProps) {
  const { failure, pending, onSubmit } = useSubmit(addPurchaseAction, onSaved);
  const errors = failure?.fieldErrors ?? {};
  return (
    <Modal title="Новое поступление" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="form">
        <SelectField name="productId" label="Товар" options={options} error={errors.productId} />
        <InputField
          name="date"
          label="Дата"
          type="date"
          defaultValue={today}
          max={today}
          error={errors.date}
        />
        <div className="field-row">
          <InputField
            name="quantity"
            label="Количество, шт."
            inputMode="numeric"
            error={errors.quantity}
          />
          <InputField
            name="unitCost"
            label="Цена закупки за штуку, ₽"
            inputMode="decimal"
            error={errors.unitCost}
          />
        </div>
        <FormFooter failure={failure} pending={pending} label="Добавить поступление" />
      </form>
    </Modal>
  );
}

export function SaleForm({ today, options, onSaved, onClose }: FormProps) {
  const { failure, pending, onSubmit } = useSubmit(addSaleAction, onSaved);
  const errors = failure?.fieldErrors ?? {};
  const hintId = useId();
  return (
    <Modal title="Новая продажа" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="form">
        <SelectField
          name="listingId"
          label="Товар и площадка"
          options={options}
          error={errors.listingId}
        />
        <InputField
          name="date"
          label="Дата"
          type="date"
          defaultValue={today}
          max={today}
          error={errors.date}
        />
        <div className="field-row">
          <InputField
            name="quantity"
            label="Количество, шт."
            inputMode="numeric"
            error={errors.quantity}
          />
          <InputField
            name="unitPrice"
            label="Цена продажи за штуку, ₽"
            inputMode="decimal"
            error={errors.unitPrice}
          />
        </div>
        <fieldset aria-describedby={hintId}>
          <legend>Расходы, ₽</legend>
          <p id={hintId} className="hint">
            Указывайте сумму на всю продажу, а не за штуку. Если расхода не было, оставьте 0.
          </p>
          <div className="field-row">
            <InputField
              name="commission"
              label="Комиссия"
              inputMode="decimal"
              defaultValue="0"
              error={errors.commission}
            />
            <InputField
              name="logistics"
              label="Логистика"
              inputMode="decimal"
              defaultValue="0"
              error={errors.logistics}
            />
            <InputField
              name="advertising"
              label="Реклама"
              inputMode="decimal"
              defaultValue="0"
              error={errors.advertising}
            />
          </div>
        </fieldset>
        <FormFooter failure={failure} pending={pending} label="Добавить продажу" />
      </form>
    </Modal>
  );
}

export function ResetForm({ onSaved, onClose }: Pick<FormProps, "onSaved" | "onClose">) {
  const { failure, pending, onSubmit } = useSubmit(resetDataAction, onSaved);
  return (
    <Modal title="Вернуть данные из задания?" onClose={onClose}>
      <form onSubmit={onSubmit} className="form">
        <p>
          Все поступления и продажи, которые вы добавили, удалятся без возможности восстановления.
          Останутся только операции из тестового задания.
        </p>
        <div role="alert">
          {failure?.formError && <p className="form-error">{failure.formError}</p>}
        </div>
        <button type="submit" className="button danger" disabled={pending}>
          {pending ? "Восстанавливаем…" : "Удалить добавленное и вернуть данные"}
        </button>
      </form>
    </Modal>
  );
}
