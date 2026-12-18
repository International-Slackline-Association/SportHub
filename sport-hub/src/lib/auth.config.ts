import Cognito from 'next-auth/providers/cognito';
import type { NextAuthConfig } from 'next-auth';
import type { Permission, Role, UserSubType } from '../types/rbac';

const cognitoConfigured = !!(
  process.env.COGNITO_CLIENT_ID &&
  process.env.COGNITO_CLIENT_SECRET &&
  process.env.COGNITO_REGION &&
  process.env.COGNITO_USER_POOL_ID
);

/**
 * Edge-safe Auth.js config (middleware). Heavy jwt logic (DynamoDB, isa-users) lives in auth.ts.
 */
export const authConfig = {
  basePath: '/api/auth',
  secret: process.env.AUTH_SECRET,
  providers: cognitoConfigured
    ? [
        Cognito({
          clientId: process.env.COGNITO_CLIENT_ID!,
          clientSecret: process.env.COGNITO_CLIENT_SECRET!,
          issuer: `https://cognito-idp.${process.env.COGNITO_REGION}.amazonaws.com/${process.env.COGNITO_USER_POOL_ID}`,
          authorization: {
            params: {
              scope: 'openid email',
            },
          },
        }),
      ]
    : [],
  callbacks: {
    session({ session, token }) {
      if (token) {
        session.user.id = (token.sportHubUserId as string) || (token.sub as string);
        session.user.cognitoSub = token.sub as string;
        session.user.email = token.email as string;
        session.accessToken = token.accessToken as string;
        session.idToken = token.idToken as string;
        session.user.roles = (token.roles as Role[] | undefined) ?? [];
        session.user.permissions = (token.permissions as Permission[]) || [];
        session.user.userSubTypes = (token.userSubTypes as UserSubType[]) || [];
      }
      return session;
    },
  },
  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60,
  },
  cookies: {
    sessionToken: {
      name: `${process.env.NODE_ENV === 'production' ? '__Secure-' : ''}next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },
  trustHost: true,
} satisfies NextAuthConfig;