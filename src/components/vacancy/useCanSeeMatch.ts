import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import type { UserProfile } from '../../types';

// Id of the demo profile App uses for signed-out visitors (seedData INITIAL_USER_PROFILE).
const GUEST_PROFILE_ID = 'usr_default_01';

/**
 * Match % is only meaningful for a signed-in user with a real profile.
 * Guests get the demo profile, so scores for them would be fiction.
 */
export const useCanSeeMatch = (profile?: UserProfile | null) => {
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return !!user && !!profile && profile.id !== GUEST_PROFILE_ID && !!profile.qualificationLevel;
};
