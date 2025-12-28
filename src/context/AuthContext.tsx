import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Language } from '../../types';
import { supabase } from '../services/supabase';

interface AuthContextType {
    currentUser: User | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<{ error?: string }>;
    signup: (email: string, password: string, data: { name: string; avatar: string; bio: string }) => Promise<{ error?: string; session?: any }>;
    verifyOtp: (email: string, token: string) => Promise<{ error?: string }>;
    logout: () => Promise<void>;
    updateUserPass: (password: string) => Promise<{ error?: string }>;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
    // Don't load from localStorage initially - let Supabase handle it
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    // Persistence Effect
    useEffect(() => {
        if (currentUser) {
            localStorage.setItem('hmap_current_user', JSON.stringify(currentUser));
        } else {
            localStorage.removeItem('hmap_current_user');
        }
    }, [currentUser]);

    // Supabase Auth Listener
    useEffect(() => {
        if (!import.meta.env.VITE_SUPABASE_URL) {
            setLoading(false);
            return;
        }

        let isInitializing = true;

        const initAuth = async () => {
            try {
                console.log('initAuth: Getting session...');

                // Reduced timeout to 5s for faster failure detection
                const sessionPromise = supabase.auth.getSession();
                const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Auth timeout')), 5000));

                const { data: { session }, error } = await Promise.race([sessionPromise, timeoutPromise]) as any;

                console.log('initAuth: Session result:', { session: !!session, error });

                if (error) {
                    console.warn('initAuth: Session error (non-critical):', error);
                    // Don't sign out - just skip validation if there's an error
                    // User might still have a valid session in Supabase
                } else if (session?.user) {
                    console.log('initAuth: User found, will be handled by onAuthStateChange');
                    // Don't fetch profile here - let onAuthStateChange handle it
                } else {
                    console.log('initAuth: No session found');
                    setCurrentUser(null);
                }
            } catch (err) {
                console.warn('Auth init timeout/error (non-critical):', err);
                // Don't force logout on timeout - Supabase might just be slow
                // If session is truly invalid, onAuthStateChange will handle it
            } finally {
                console.log('initAuth: Setting loading to false');
                setLoading(false);
                isInitializing = false;
            }
        };

        initAuth();

        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
            console.log('Auth state changed:', event);

            // Skip if still initializing to avoid race condition
            if (isInitializing && event === 'INITIAL_SESSION') {
                console.log('Skipping INITIAL_SESSION during init');
                return;
            }

            if (event === 'SIGNED_IN' && session?.user) {
                console.log('User signed in, fetching profile...');
                await fetchProfile(session.user.id, session);
            } else if (event === 'SIGNED_OUT') {
                console.log('User signed out');
                setCurrentUser(null);
            } else if (event === 'TOKEN_REFRESHED' && session?.user) {
                console.log('Token refreshed, updating profile...');
                await fetchProfile(session.user.id, session);
            }
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    const fetchProfile = async (userId: string, session?: any) => {
        try {
            // Quick profile fetch with timeout (3 seconds for faster UX)
            const result = await Promise.race([
                supabase.from('profiles').select('id, full_name, username, email, avatar_url, bio, role, status, created_at').eq('id', userId).single(),
                new Promise<{ data: null; error: Error }>((resolve) =>
                    setTimeout(() => resolve({ data: null, error: new Error('Profile fetch timeout') }), 3000)
                )
            ]) as any;

            const profile = result?.data;
            const error = result?.error;

            if (error || !profile) {
                // Fallback: Use provided session or get new one
                if (!session) {
                    const { data: { session: newSession } } = await supabase.auth.getSession();
                    session = newSession;
                }

                if (session?.user) {
                    const user: User = {
                        id: session.user.id,
                        name: session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'User',
                        email: session.user.email || '',
                        avatar: session.user.user_metadata?.avatar_url || '/images/avatar-placeholder.png',
                        bio: '',
                        role: session.user.user_metadata?.role || 'user',
                        status: 'approved', // Assume approved for faster access
                        isVerified: true,
                        joinedDate: session.user.created_at,
                        views: 0,
                        favorites: []
                    };
                    setCurrentUser(user);
                }
                return;
            }

            if (profile) {
                // Use session email if available, otherwise fetch
                let emailFromAuth = session?.user?.email;
                if (!emailFromAuth) {
                    const { data: { session: newSession } } = await supabase.auth.getSession();
                    emailFromAuth = newSession?.user?.email || '';
                }

                const user: User = {
                    id: profile.id,
                    name: profile.full_name || profile.username || 'User',
                    email: profile.email || emailFromAuth,
                    avatar: profile.avatar_url || '/images/avatar-placeholder.png',
                    bio: profile.bio || '',
                    role: profile.role || 'user',
                    status: profile.status || 'pending',
                    isVerified: true,
                    joinedDate: profile.created_at,
                    views: 0,
                    favorites: []
                };
                setCurrentUser(user);

                // Update profile with email if it was missing
                // if (!profile.email && emailFromAuth) {
                //    await supabase.from('profiles').update({ email: emailFromAuth }).eq('id', userId);
                // }
            }
        } catch (err) {
            console.error('fetchProfile error:', err);
            // Last resort: try to get session one more time
            try {
                const { data: { session: fallbackSession } } = await supabase.auth.getSession();

                if (fallbackSession?.user) {
                    const user: User = {
                        id: fallbackSession.user.id,
                        name: fallbackSession.user.email?.split('@')[0] || 'User',
                        email: fallbackSession.user.email || '',
                        avatar: '/images/avatar-placeholder.png',
                        bio: '',
                        role: 'user',
                        status: 'approved',
                        isVerified: true,
                        joinedDate: fallbackSession.user.created_at || new Date().toISOString(),
                        views: 0,
                        favorites: []
                    };
                    setCurrentUser(user);
                }
            } catch (fallbackErr) {
                console.error('Fallback fetchProfile also failed:', fallbackErr);
            }
        }
    };

    const login = async (emailOrUsername: string, password: string) => {
        if (!import.meta.env.VITE_SUPABASE_URL) {
            // Demo Mode
            const mockUser: User = {
                id: 'mock-user-1',
                name: 'Demo User',
                email: emailOrUsername,
                isVerified: true,
                avatar: '/images/avatar-placeholder.png',
                bio: 'Demo Mode User',
                role: 'user',
                status: 'approved',
                joinedDate: new Date().toISOString(),
                views: 0,
                favorites: []
            };
            setCurrentUser(mockUser);
            return {};
        }

        try {
            console.log('Attempting login with:', emailOrUsername);

            // Check if input is email or username
            const isEmail = emailOrUsername.includes('@');
            let actualEmail = emailOrUsername;

            // If it's a username, look up the email from profiles
            if (!isEmail) {
                console.log('Input appears to be username, looking up email...');
                const { data: profiles, error: profileError } = await supabase
                    .from('profiles')
                    .select('email')
                    .eq('username', emailOrUsername)
                    .limit(1);

                if (profileError || !profiles || profiles.length === 0) {
                    console.error('Username not found:', profileError);
                    return {
                        error: 'Kullanıcı adı bulunamadı. Email veya geçerli kullanıcı adı girin.'
                    };
                }

                actualEmail = profiles[0].email;
                console.log('Found email for username:', actualEmail);
            }

            // Now login with email
            const { data, error } = await supabase.auth.signInWithPassword({
                email: actualEmail,
                password
            });

            console.log('Supabase response:', { data, error });

            if (error) {
                console.error('Supabase auth error:', error);
                return { error: error.message };
            }

            if (data?.user) {
                console.log('Login successful:', data.user.email);
                return {};
            }

            return { error: 'Unknown error occurred' };
        } catch (err: any) {
            console.error('Login exception:', err);
            return { error: err.message || 'Connection failed' };
        }
    };

    const signup = async (email: string, password: string, data: { name: string; avatar: string; bio: string }) => {
        if (!import.meta.env.VITE_SUPABASE_URL) {
            // Demo Signup
            return { error: "Demo mode doesn't support persisted signup, but logging you in.", session: {} };
        }

        try {
            const { data: authData, error } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        full_name: data.name,
                        avatar_url: data.avatar,
                        bio: data.bio
                    }
                }
            });

            if (error) {
                return { error: error.message, session: null };
            }

            // Manually create profile if trigger doesn't work
            if (authData.user) {
                try {
                    const { error: profileError } = await supabase
                        .from('profiles')
                        .insert({
                            id: authData.user.id,
                            email: email,
                            full_name: data.name,
                            username: email.split('@')[0],
                            avatar_url: data.avatar || '/images/avatar-placeholder.png',
                            bio: data.bio || '',
                            role: 'user',
                            status: 'pending',
                            created_at: new Date().toISOString(),
                            updated_at: new Date().toISOString()
                        });

                    if (profileError && profileError.code !== '23505') { // Ignore duplicate key error
                        console.error('Profile creation error:', profileError);
                        // Don't fail signup if profile creation fails - trigger might have worked
                    }
                } catch (profileErr) {
                    console.error('Profile creation exception:', profileErr);
                    // Continue anyway - trigger might have worked
                }
            }

            return { error: null, session: authData.session };
        } catch (err: any) {
            console.error('Signup error:', err);
            return { error: err.message || 'Signup failed', session: null };
        }
    };

    const verifyOtp = async (email: string, token: string) => {
        const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'signup' });
        if (!error && data.session) {
            // verification successful
        }
        return { error: error?.message };
    }

    const logout = async () => {
        if (import.meta.env.VITE_SUPABASE_URL) {
            await supabase.auth.signOut();
        }
        setCurrentUser(null);
    };

    const updateUserPass = async (password: string) => {
        if (import.meta.env.VITE_SUPABASE_URL) {
            const { error } = await supabase.auth.updateUser({ password });
            return { error: error?.message };
        }
        return {};
    }

    const refreshUser = async () => {
        if (currentUser && import.meta.env.VITE_SUPABASE_URL) {
            await fetchProfile(currentUser.id);
        }
    }

    return (
        <AuthContext.Provider value={{ currentUser, loading, login, signup, verifyOtp, logout, updateUserPass, refreshUser }}>
            {children}
        </AuthContext.Provider>
    );
};
