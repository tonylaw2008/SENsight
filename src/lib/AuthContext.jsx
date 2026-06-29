import React, { useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/api/supabaseClient';
import { normalizeAppRole } from '@/lib/constants';
import { AuthContext } from '@/lib/auth-context-instance';

function resolveRole(authUser, profileRole) {
  const appRoles = [
    authUser?.app_metadata?.role,
    authUser?.app_metadata?.user_role,
    authUser?.raw_app_meta_data?.role,
    authUser?.raw_app_meta_data?.user_role,
  ];
  const claimRoles = [
    authUser?.app_metadata?.roles,
    authUser?.raw_app_meta_data?.roles,
  ].find(Array.isArray);
  const claimRole = claimRoles?.find((r) => typeof r === 'string');

  return normalizeAppRole(
    profileRole ||
      authUser?.user_metadata?.role ||
      authUser?.raw_user_meta_data?.role ||
      appRoles.find((r) => typeof r === 'string' && r.trim()) ||
      claimRole ||
      'authenticated',
  );
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [appPublicSettings, setAppPublicSettings] = useState({
    id: 'supabase',
    public_settings: {
      auth_required: true,
    },
  });

  useEffect(() => {
    checkAppState();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void hydrateUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const checkAppState = async () => {
    try {
      setAuthError(null);
      setIsLoadingAuth(true);

      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (error) {
        throw error;
      }

      await hydrateUser(session?.user ?? null);
    } catch (error) {
      console.error('Auth bootstrap failed:', error);
      setAuthError({
        type: 'unknown',
        message: error.message || 'An unexpected error occurred'
      });
      setIsLoadingAuth(false);
    }
  };

  const hydrateUser = async (authUser) => {
    if (!authUser) {
      setUser(null);
      setIsAuthenticated(false);
      setAuthError({
        type: 'auth_required',
        message: 'Authentication required',
      });
      setIsLoadingAuth(false);
      return;
    }

    try {
      let { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('auth_user_id', authUser.id)
        .maybeSingle();

      // Auto-heal missing profile via server-side RPC
      if (!profile) {
        const { data: healedProfile } = await supabase.rpc('ensure_my_profile');
        if (healedProfile) {
          profile = healedProfile;
        }
      }

      const mergedUser = {
        id: authUser.id,
        email: authUser.email,
        full_name:
          profile?.full_name ||
          authUser.user_metadata?.full_name ||
          authUser.email,
        role: resolveRole(authUser, profile?.role),
        profile,
      };

      setUser(mergedUser);
      setIsAuthenticated(true);
      setAuthError(null);
    } catch (error) {
      console.error('Failed to load user profile:', error);
      setUser({
        id: authUser.id,
        email: authUser.email,
        full_name: authUser.user_metadata?.full_name || authUser.email,
        role: resolveRole(authUser, null),
        profile: null,
      });
      setIsAuthenticated(true);
      setAuthError(null);
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const logout = async (shouldRedirect = true) => {
    await supabase.auth.signOut();
    setUser(null);
    setIsAuthenticated(false);

    if (shouldRedirect) {
      window.location.href = '/auth/sign-in';
    }
  };

  const navigateToLogin = () => {
    window.location.href = '/auth/sign-in';
  };

  const value = useMemo(() => ({
    user,
    isAuthenticated,
    isLoadingAuth,
    isLoadingPublicSettings,
    authError,
    appPublicSettings,
    logout,
    navigateToLogin,
    checkAppState,
  }), [
    user,
    isAuthenticated,
    isLoadingAuth,
    isLoadingPublicSettings,
    authError,
    appPublicSettings,
  ]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
