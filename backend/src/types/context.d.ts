// Hono context extensions for authentication
declare module "hono" {
  interface ContextDict {
    session?: {
      userId: string;
      playerId: string;
    };
    isGuest?: boolean;
    guestSessionId?: string;
  }
}