"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

export type Role = "COMMANDER" | "ANALYST" | "RESPONDER" | "AGRONOMIST" | null;

interface AuthContextType {
  user: User | null;
  role: Role;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  role: null,
  loading: true,
});

async function resolveUserRole(uid: string): Promise<Exclude<Role, null>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const userDoc = await getDoc(doc(db, "users", uid));
      if (userDoc.exists()) {
        return (userDoc.data().role as Exclude<Role, null>) || "ANALYST";
      }
    } catch (error) {
      console.error("Error fetching user role:", error);
    }
    if (attempt === 0) {
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  return "ANALYST";
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!active) return;
      if (currentUser) {
        setUser(currentUser);
        const resolvedRole = await resolveUserRole(currentUser.uid);
        if (active) setRole(resolvedRole);
      } else {
        setUser(null);
        setRole(null);
      }
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, role, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
