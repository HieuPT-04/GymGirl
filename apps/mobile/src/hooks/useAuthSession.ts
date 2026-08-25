import { useEffect, useState } from "react";
import { backend, readSession, saveSession } from "../services/backendApi";
import { backendRoleFor } from "../domain/roles";
import type { AuthSession } from "../types/api";
import type { Role } from "../types/navigation";

export function useAuthSession() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [pendingRole, setPendingRole] = useState<Role | null>(null);
  const [checkingSavedRole, setCheckingSavedRole] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    readSession().then(setSession);
  }, []);

  const validateRole = async (nextRole: Role, activeSession = session) => {
    if (!activeSession) {
      setPendingRole(nextRole);
      return false;
    }
    setCheckingSavedRole(true);
    try {
      const identity = await backend.me(activeSession);
      const expectedRole = backendRoleFor(nextRole);
      if (!identity.roles.includes(expectedRole)) {
        setError(
          `Số điện thoại này không có quyền ${nextRole === "customer" ? "Khách hàng" : "PT"}. Quyền hiện có: ${identity.roles.join(", ") || "chưa được cấp"}.`,
        );
        return false;
      }
      setError(null);
      setRole(nextRole);
      return true;
    } catch (caught) {
      await saveSession(null);
      setSession(null);
      setPendingRole(nextRole);
      setError(caught instanceof Error ? caught.message : "Phiên đăng nhập đã hết hạn");
      return false;
    } finally {
      setCheckingSavedRole(false);
    }
  };

  const saveAuthenticatedSession = async (nextSession: AuthSession) => {
    await saveSession(nextSession);
    setSession(nextSession);
  };

  const clearSession = async () => {
    await saveSession(null);
    setSession(null);
    setRole(null);
    setPendingRole(null);
    setError(null);
  };

  const logoutAll = async () => {
    if (session) await backend.logoutAll(session);
    await clearSession();
  };

  return {
    session,
    setSession,
    role,
    setRole,
    pendingRole,
    setPendingRole,
    checkingSavedRole,
    error,
    validateRole,
    saveAuthenticatedSession,
    clearSession,
    logoutAll,
  };
}

