import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { trackSignUpOnce } from "@/lib/track";
import { useToast } from "@/hooks/use-toast";

export type MasterRole = "public" | "instructor" | "admin";

interface ProfileRow {
  id: string;
  role: "diver" | "instructor" | "admin";
  name: string;
  phone: string | null;
  gender: string | null;
  status: string;
  deleted_at: string | null;
}

interface RoleContextValue {
  /** 실제 세션 기반 역할. 다이버는 "public"으로 매핑된다(기존 컴포넌트 하위호환). */
  role: MasterRole;
  /** 실제 세션 없이 QA가 역할을 강제로 바꾸고 싶을 때 사용 (개발 환경 전용 MasterRoleToolbar). */
  setRole: (role: MasterRole) => void;
  /** 실제 Supabase Auth 로그인 여부. */
  isLoggedIn: boolean;
  /** 인증 상태(세션+프로필) 로딩 중 여부. */
  authLoading: boolean;
  /** 현재 로그인한 Supabase Auth 사용자. */
  user: User | null;
  /** 현재 로그인한 사용자의 profiles row. */
  profile: ProfileRow | null;
  /**
   * profiles row를 다시 조회해 profile 상태를 갱신한다. 회원가입 폼(DiverSignupForm/
   * CompleteProfile)처럼 이 컨텍스트를 거치지 않고 직접 profiles에 insert하는 곳에서,
   * 그 직후 SPA 네비게이션(전체 새로고침 없음)으로 넘어가기 전에 반드시 호출해야 한다 —
   * 안 그러면 이 컨텍스트의 profile은 계속 null인 채로 남아(로그인 시점의 최초 조회 한 번뿐,
   * 재조회 트리거가 없음) RootLayout이 방금 가입 완료한 계정도 다시 /complete-profile로
   * 돌려보내는 문제가 있었다.
   */
  refreshProfile: () => Promise<void>;
  login: () => void;
  /** 실제 로그아웃: Supabase 세션 파기. */
  logout: () => Promise<void>;
  /** 현재 강사 ID (instructors.id 문자열, 강사가 아니거나 아직 조회 중이면 빈 문자열). */
  currentInstructorId: string;
  /** 현재 다이버 ID (profiles.id 문자열, 다이버가 아니면 빈 문자열). */
  currentDiverId: string;
}

const RoleContext = createContext<RoleContextValue | undefined>(undefined);

/** 실제 role이 없을 때(비로그인) QA 목적의 강제 역할 오버라이드 — 개발 환경에서만 MasterRoleToolbar가 사용. */
const DEV_ROLE_OVERRIDE_KEY = "allblue-dev-role-override";

export function RoleProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [devRoleOverride, setDevRoleOverride] = useState<MasterRole | null>(() => {
    if (typeof window === "undefined" || !import.meta.env.DEV) return null;
    const stored = window.localStorage.getItem(DEV_ROLE_OVERRIDE_KEY);
    return stored === "instructor" || stored === "admin" || stored === "public" ? stored : null;
  });
  // 마스터 테스트 툴바로 "강사" 역할을 선택했을 때(실 로그인 없음) 바인딩할 시드 강사 profile id.
  const [seedInstructorId, setSeedInstructorId] = useState<string>("");
  // 실 로그인한 강사의 instructors.id(= profiles.id와 다른 별도 PK). getInstructorById/tours.instructorId 등
  // 앱 전역이 instructors.id를 기준으로 조인하므로, profile.id를 그대로 쓰면 안 되고 반드시 이 값으로 변환해야 한다.
  const [resolvedInstructorId, setResolvedInstructorId] = useState<string>("");

  useEffect(() => {
    let active = true;
    // 실제 로그인 전환(다른 사용자로 바뀜)인지, 같은 사용자의 세션 갱신(토큰 자동 리프레시 등)
    // 인지 구분하기 위한 값. React 상태가 아니라 클로저 변수로 충분 — 리렌더를 유발할 필요가 없다.
    let lastUserId: string | null = null;

    // 세션 리스너를 먼저 등록한 뒤 현재 세션을 조회한다 (Supabase 권장 순서).
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const nextUserId = nextSession?.user?.id ?? null;
      setSession(nextSession);
      if (_event === "SIGNED_IN" && nextSession?.user) trackSignUpOnce(nextSession.user);
      if (!nextSession) {
        setProfile(null);
        setAuthLoading(false);
      } else if (nextUserId !== lastUserId) {
        // 로그인 직후(비로그인 -> 로그인) 순간, 프로필을 조회하는 두 번째 useEffect가 아직
        // 돌기 전까지는 authLoading이 예전 값(false)에 머물러 있어서 "로그인은 됐지만
        // profile은 아직 null"인 렌더가 한 번 나온다. RootLayout의 전역 가드가 이 찰나의
        // 상태(isLoggedIn && !authLoading && !profile)를 "프로필 없는 사용자"로 오인해
        // 실제로는 프로필이 멀쩡히 있는 계정도 /complete-profile로 보내버렸다(한번 보내면
        // 프로필이 나중에 로드돼도 되돌아오는 로직이 없어 그대로 갇힘). 세션이 생기는 바로
        // 이 시점에 authLoading을 즉시 true로 올려서 그 틈을 없앤다.
        //
        // 단, 이건 "사용자가 바뀔 때"만 해야 한다 — autoRefreshToken으로 주기적으로 발생하는
        // TOKEN_REFRESHED(같은 사용자, 새 세션 객체)에도 매번 반응하면, 프로필을 다시 조회하는
        // 아래 useEffect는 의존값이 session?.user?.id라서(같은 id면) 재실행되지 않아 authLoading을
        // 다시 false로 내려줄 코드가 없다 — 세션을 켜둔 모든 사용자가 토큰 갱신 시점마다
        // "인증 정보를 확인하는 중..." 화면에 영구히 갇히는(새로고침 전까지) 문제가 있었다.
        setAuthLoading(true);
      }
      lastUserId = nextUserId;
    });

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (!data.session) setAuthLoading(false);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    let active = true;
    setAuthLoading(true);
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.user.id)
        .maybeSingle();
      if (!active) return;
      const row = data as ProfileRow | null;
      // 관리자가 정지(suspended) 처리한 계정은 로그인 상태를 유지시키지 않는다 —
      // 세션을 즉시 종료해 다른 곳에서와 마찬가지로(RequireRole 등) 접근이 실제로 막히게 한다.
      if (row?.status === "suspended") {
        await supabase.auth.signOut();
        if (active) {
          setSession(null);
          setProfile(null);
          setAuthLoading(false);
          toast({
            title: "이용이 제한된 계정입니다",
            description: "관리자에 의해 이용이 정지된 계정이에요. 문의사항은 고객센터로 연락해주세요.",
            variant: "destructive",
          });
        }
        return;
      }
      setProfile(row);
      // 강사 계정이면 profiles.id(auth UID)와는 별도 PK인 instructors.id 조회까지 끝난 뒤에
      // authLoading을 내린다. 이 조회가 끝나기 전에 authLoading만 먼저 false가 되면(기존 버그),
      // RequireRole 통과 직후에도 currentInstructorId가 잠깐 빈 문자열이라 TourEditPage 등의
      // "본인 소유 투어인지" 확인 로직이 진짜 담당 강사를 남으로 오인해 강제로 콘솔로
      // 튕겨내는 문제가 있었다(특히 수정 페이지를 새로고침하거나 직접 URL로 들어올 때 재현됨).
      if (row?.role === "instructor") {
        const { data: instructorRow } = await supabase
          .from("instructors")
          .select("id")
          .eq("profile_id", row.id)
          .maybeSingle();
        if (!active) return;
        setResolvedInstructorId((instructorRow as { id?: string } | null)?.id ?? "");
      }
      setAuthLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [session?.user?.id, toast]);

  // 이미 로그인된 상태에서 관리자가 정지 처리를 하면, 세션을 유지한 채(재로그인 전까지) 계속
  // 이용 가능했던 문제가 있었다 (프로필 상태는 session.user.id가 바뀔 때만 재확인했음).
  // 활동 중에도 주기적으로 본인 상태를 다시 확인해서, 정지되면 곧바로 강제 로그아웃한다.
  useEffect(() => {
    if (!session?.user) return;
    const intervalId = window.setInterval(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("status, role")
        .eq("id", session.user.id)
        .maybeSingle();
      // 강사 전환이 승인되면 다시 로그인하지 않아도 강사 화면으로 바뀌도록 역할 변경도 함께 반영한다.
      const latestRole = (data as { role?: ProfileRow["role"] } | null)?.role;
      if (latestRole) setProfile((prev) => (prev && prev.role !== latestRole ? { ...prev, role: latestRole } : prev));
      if ((data as { status?: string } | null)?.status === "suspended") {
        await supabase.auth.signOut();
        setSession(null);
        setProfile(null);
        toast({
          title: "이용이 제한된 계정입니다",
          description: "관리자에 의해 이용이 정지된 계정이에요. 문의사항은 고객센터로 연락해주세요.",
          variant: "destructive",
        });
      }
    }, 60000);
    return () => window.clearInterval(intervalId);
  }, [session?.user, toast]);

  // QA 데모용 강사 바인딩: MasterRoleToolbar에서 "강사"를 고르면 실제 프로필이 없으므로
  // 시드된 강사 중 첫 번째를 데모 강사로 바인딩해 대시보드/투어/정산이 비지 않도록 한다.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let active = true;
    supabase
      .from("instructors")
      .select("id")
      .order("id")
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        // getInstructorById/tours.instructorId 등 앱 전역이 instructors.id(예: "inst-1")를
        // 기준으로 조인하므로, profile_id가 아니라 id를 데모 강사 식별자로 바인딩한다.
        const seedId = (data as { id?: string } | null)?.id;
        if (seedId) setSeedInstructorId(seedId);
      });
    return () => {
      active = false;
    };
  }, []);

  // 실 로그인한 강사의 profile.id(auth UID) → instructors.id를 조회해 바인딩한다.
  // instructors.id는 회원가입 시 별도로 생성되는 PK(profile_id 컬럼으로만 profiles와 연결)이므로,
  // profile.id를 그대로 강사 식별자로 쓰면 getInstructorById/투어 생성 등 전 영역에서 조회가 실패한다.
  useEffect(() => {
    if (profile?.role !== "instructor") {
      setResolvedInstructorId("");
      return;
    }
    let active = true;
    supabase
      .from("instructors")
      .select("id")
      .eq("profile_id", profile.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        setResolvedInstructorId((data as { id?: string } | null)?.id ?? "");
      });
    return () => {
      active = false;
    };
  }, [profile?.id, profile?.role]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    if (devRoleOverride) {
      window.localStorage.setItem(DEV_ROLE_OVERRIDE_KEY, devRoleOverride);
    } else {
      window.localStorage.removeItem(DEV_ROLE_OVERRIDE_KEY);
    }
  }, [devRoleOverride]);

  const isLoggedIn = !!session?.user;

  // QA 오버라이드(MasterRoleToolbar)는 "개발 환경 + 비로그인"일 때만 유효하다. 이 조건을 여기
  // 한 곳에서만 계산하고, 아래 모든 소비처(resolvedRole/currentInstructorId/setRole)가 반드시
  // activeDevRoleOverride를 거치게 한다 — 조건을 여러 곳에 따로 적으면 한쪽만 고쳤을 때 어긋날 수
  // 있다(실제로 있었던 버그: 로그인은 됐지만 profiles row가 없는 상태(카카오 로그인 직후
  // /complete-profile)에서 profile이 null이라는 이유만으로 예전에 눌러둔 오버라이드를 그대로
  // 물려받아 관리자로 보였다).
  const qaOverrideAllowed = import.meta.env.DEV && !isLoggedIn;
  const activeDevRoleOverride = qaOverrideAllowed ? devRoleOverride : null;

  // profiles.role("diver"|"instructor"|"admin")을 기존 MasterRole("public"|"instructor"|"admin")로 매핑.
  const resolvedRole: MasterRole = profile
    ? profile.role === "diver"
      ? "public"
      : profile.role
    : activeDevRoleOverride || "public";

  const setRole = (next: MasterRole) => {
    // 실 세션이 있으면 role은 DB profiles.role이 유일한 소스이므로 무시한다.
    // 개발 환경에서 비로그인 QA 데모용으로만 오버라이드를 허용한다.
    if (qaOverrideAllowed) {
      setDevRoleOverride(next);
    }
  };

  const login = () => {
    // 실제 로그인은 signInWithPassword/signUp 완료 시 onAuthStateChange가 처리한다.
    // 이 함수는 레거시 호출부 호환을 위해 남겨둔 no-op.
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setDevRoleOverride(null);
  };

  const refreshProfile = async () => {
    // 여기서 state의 session을 그대로 참조하면, 이 함수를 호출하는 쪽(예: 로그인 전에
    // 렌더된 회원가입 폼의 handleSubmit)이 로그인 이전 렌더 시점에 캡처해둔 refreshProfile
    // 클로저를 쓰는 경우 session이 그때 값(null)에 고정돼 있어 조용히 아무 일도 안 하는
    // 문제가 있었다. Supabase 클라이언트 자체의 현재 세션을 다시 조회해서 이 함수가
    // "언제 만들어진 클로저든" 항상 최신 로그인 사용자 기준으로 동작하게 한다.
    const {
      data: { session: currentSession },
    } = await supabase.auth.getSession();
    const userId = currentSession?.user?.id;
    if (!userId) return;
    const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
    setProfile(data as ProfileRow | null);
  };

  const value = useMemo<RoleContextValue>(
    () => ({
      role: resolvedRole,
      setRole,
      isLoggedIn,
      authLoading,
      user: session?.user ?? null,
      profile,
      refreshProfile,
      login,
      logout,
      currentInstructorId:
        profile?.role === "instructor"
          ? resolvedInstructorId
          : activeDevRoleOverride === "instructor"
            ? seedInstructorId
            : "",
      // 강사도 다른 강사의 투어를 예약하는 다이버일 수 있고, 전환 전 예약도 계속 봐야 한다. 자기 투어 예약은 따로 막는다.
      currentDiverId: profile?.id ?? "",
    }),
    [
      resolvedRole,
      isLoggedIn,
      authLoading,
      session,
      profile,
      activeDevRoleOverride,
      seedInstructorId,
      resolvedInstructorId,
    ],
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useRole must be used within RoleProvider");
  return ctx;
}
