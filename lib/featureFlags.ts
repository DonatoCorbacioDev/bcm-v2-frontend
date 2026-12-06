/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

/**
 * Features kept in the code but hidden from users until their results are
 * reliable: the semantic document search and the document AI actions
 * (field extraction, clause risk). Off unless NEXT_PUBLIC_EXPERIMENTAL_AI=true.
 */
export const SHOW_EXPERIMENTAL_AI = process.env.NEXT_PUBLIC_EXPERIMENTAL_AI === "true";

/**
 * Kept for larger organizations, hidden until one asks: contract templates
 * (a small company receives its suppliers' contracts, it rarely writes them)
 * and the approval workflow (draft, review, approve). A contract already in
 * review still shows its Approve/Reject buttons, so nothing is ever stuck.
 */
export const SHOW_CONTRACT_TEMPLATES = process.env.NEXT_PUBLIC_CONTRACT_TEMPLATES === "true";
export const SHOW_APPROVAL_WORKFLOW = process.env.NEXT_PUBLIC_APPROVAL_WORKFLOW === "true";

/**
 * Reading renewal, notice and dates from a contract's PDF with the local AI
 * (rules and model must agree; the user confirms). Off unless
 * NEXT_PUBLIC_CONTRACT_TERMS_AI=true, and never shown to the public demo
 * account (the backend refuses it there too).
 */
export const SHOW_CONTRACT_TERMS_AI = process.env.NEXT_PUBLIC_CONTRACT_TERMS_AI === "true";

/** The terms reading is offered: the AI reading, or the old experimental switch. */
export const SHOW_TERMS_READING = SHOW_EXPERIMENTAL_AI || SHOW_CONTRACT_TERMS_AI;
