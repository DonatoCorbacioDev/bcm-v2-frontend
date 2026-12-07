/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/api";
import type { LoginRequest } from "@/types";
import { AxiosError } from "axios";

interface BackendAuthResponse {
  token: string | null;
  mfaRequired: boolean;
  mfaToken: string | null;
  mfaSetupRequired?: boolean;
  setupToken?: string | null;
}

export type LoginResult =
  | { success: true }
  | { success: false; mfaRequired: true; mfaToken: string }
  | { success: false; mfaRequired: false; mfaSetupRequired: true; setupToken: string }
  | { success: false; mfaRequired: false; mfaSetupRequired?: false };

interface UserProfile {
  id: string;
  username: string;
  managerId: string;
  role: string;
  roleId: string;
  verified: boolean;
  createdAt: string;
  canApproveContracts: boolean;
  organizationName: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

interface ApiError extends AxiosError<{ message?: string }> {
  userMessage?: string;
}

export const useAuth = () => {
  const { setAuth, clearAuth, user, isAuthenticated } = useAuthStore();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const completeLogin = async (token: string) => {
    // setAuth() stores the access token in memory; the request interceptor
    // in lib/api.ts reads it from the store on every call, so there's no
    // need to set a default Authorization header here.
    const profileResponse = await api.get<UserProfile>("/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    // Query keys (dashboard stats, contracts, ...) aren't scoped per-user, so
    // a query cached under a previous session (5min staleTime on the
    // dashboard ones) would otherwise render stale — or another user's —
    // data for a moment after switching accounts in the same tab.
    queryClient.clear();
    setAuth(profileResponse.data, token);
  };

  const login = async (credentials: LoginRequest): Promise<LoginResult> => {
    setIsLoading(true);
    setError(null);
    try {
      const loginResponse = await api.post<BackendAuthResponse>("/auth/login", credentials);
      const { token, mfaRequired, mfaToken, mfaSetupRequired, setupToken } = loginResponse.data;

      if (mfaRequired && mfaToken) {
        return { success: false, mfaRequired: true, mfaToken };
      }
      // An administrator without 2FA: no session until it is set up.
      if (mfaSetupRequired && setupToken) {
        return { success: false, mfaRequired: false, mfaSetupRequired: true, setupToken };
      }

      await completeLogin(token as string);
      return { success: true };
    } catch (err) {
      const apiError = err as ApiError;
      const message =
        apiError.userMessage ||
        apiError.response?.data?.message ||
        "Accesso non riuscito. Riprova.";
      setError(message);
      return { success: false, mfaRequired: false };
    } finally {
      setIsLoading(false);
    }
  };

  const verifyTwoFactor = async (mfaToken: string, code: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.post<BackendAuthResponse>("/auth/2fa/verify", { mfaToken, code });
      await completeLogin(response.data.token as string);
      return true;
    } catch (err) {
      const apiError = err as ApiError;
      const message =
        apiError.userMessage ||
        apiError.response?.data?.message ||
        "Codice non valido. Riprova.";
      setError(message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      // The refresh_token cookie is sent automatically; the backend revokes
      // it and clears the cookie in its response.
      await api.post("/auth/logout");
    } catch {
      // proceed with clearing auth even if server-side revocation fails
    } finally {
      clearAuth();
      // Same reasoning as completeLogin() — don't leave this user's cached
      // data around for whoever logs in next in this tab.
      queryClient.clear();
    }
  };

  /** Starts the session with the access token from a completed 2FA setup. */
  const finishLogin = async (token: string) => {
    setIsLoading(true);
    try {
      await completeLogin(token);
    } finally {
      setIsLoading(false);
    }
  };

  return { login, verifyTwoFactor, finishLogin, logout, isLoading, error, user, isAuthenticated };
};
