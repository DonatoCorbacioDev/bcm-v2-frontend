/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import api from "@/lib/api";
import type { User } from "@/types";

export type UserUpsertPayload = {
  username: string;
  password?: string;
  managerId: string;
  roleId: string;
  verified: boolean;
  canApproveContracts: boolean;
};

export type InviteUserPayload = {
  username: string;
  role: string;
  managerId: string;
};

/** The invitation: its one-time link (valid 24 hours) and whether the email left. */
export interface InviteResult {
  inviteLink: string;
  emailSent: boolean;
}

/** An invitation sent and not accepted yet (never its link). */
export interface PendingInvite {
  id: string;
  email: string;
  managerName: string;
  /** ISO local date-time when the link stops working by itself. */
  expiresAt: string;
}

export const usersService = {
  list: async (): Promise<User[]> => {
    const res = await api.get<User[]>("/users");
    return res.data;
  },

  create: async (payload: UserUpsertPayload): Promise<User> => {
    const res = await api.post<User>("/users", payload);
    return res.data;
  },

  update: async (id: string, payload: UserUpsertPayload): Promise<User> => {
    const res = await api.put<User>(`/users/${id}`, payload);
    return res.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/users/${id}`);
  },

  /** Mails the invitation, and returns its link too: shown to copy in case the email gets lost. */
  pendingInvites: async (): Promise<PendingInvite[]> => {
    const res = await api.get<PendingInvite[]>("/users/invites");
    return res.data;
  },

  /** The link stops working at once. */
  cancelInvite: async (id: string): Promise<void> => {
    await api.delete(`/users/invites/${id}`);
  },

  invite: async (payload: InviteUserPayload): Promise<InviteResult> => {
    const res = await api.post<InviteResult>("/users/invite", payload);
    return res.data;
  },
};