"use client";

// Profil choisi dans le questionnaire d'accueil (components/OnboardingQuestionnaire.tsx),
// relu pour adapter automatiquement la lecture d'une analyse (components/ProfileInsights.tsx).
import { useEffect, useState } from "react";
import { supabase } from "./supabase/client";

export type OnboardingProfile = { profile: string | null; goal: string | null; stage: string | null };

export type ReadingLevel = "beginner" | "expert";

/** Débutant (explications en clair) ou expérimenté (chiffres clés), selon le profil choisi. */
export function readingLevel(profile: string | null): ReadingLevel | null {
  if (!profile) return null;
  if (profile === "Primo-investisseur" || profile === "Achat de ma résidence principale") return "beginner";
  return "expert";
}

export function isHomeBuyer(profile: string | null) {
  return profile === "Achat de ma résidence principale";
}

export function useOnboardingProfile(): OnboardingProfile | null {
  const [value, setValue] = useState<OnboardingProfile | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (!userId) return;
      const { data } = await supabase
        .from("user_onboarding_responses")
        .select("profile_type, main_goal, project_stage")
        .eq("user_id", userId)
        .maybeSingle();
      if (cancelled || !data) return;
      setValue({ profile: data.profile_type ?? null, goal: data.main_goal ?? null, stage: data.project_stage ?? null });
    })();
    return () => { cancelled = true; };
  }, []);
  return value;
}
