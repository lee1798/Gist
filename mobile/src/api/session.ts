import { API_URL } from '../config';
import { createApiClient } from './client';
import { setSlow } from './slowNotice';

let token: string | null = null;
export const setToken = (t: string | null) => {
  token = t;
};

/** True when an address for the server has been set (see config.ts). */
export const serverConfigured = API_URL.length > 0;

/** The one API client the whole app uses. It sends the token of the signed-in person, if any. */
export const api = createApiClient({ baseUrl: API_URL, getToken: () => token, onSlow: setSlow });
