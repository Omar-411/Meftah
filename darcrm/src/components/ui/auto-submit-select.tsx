"use client";

import type { SelectHTMLAttributes } from "react";
import { SelectInput } from "./form";

/** A filter dropdown that applies itself: changing it submits its (GET) form. */
export function AutoSubmitSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <SelectInput {...props} onChange={(event) => event.currentTarget.form?.requestSubmit()} />;
}
