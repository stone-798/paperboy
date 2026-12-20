import { createAuthClient } from "better-auth/react";

// 同源部署，baseURL 留空自动取当前 origin
export const authClient = createAuthClient({});

export const { signIn, signUp, signOut, useSession } = authClient;
