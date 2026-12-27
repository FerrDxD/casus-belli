// Hono context extensions for authentication
// NOTE: this file must stay a module (it imports from "hono") so that
// `declare module "hono"` is a module augmentation instead of an ambient
// module declaration that would shadow Hono's real type definitions.
import type { Env, Input } from "hono";

declare module "hono" {
  interface ContextVariableMap {
    session?: {
      userId: string;
      playerId: string;
    };
    isGuest?: boolean;
    guestSessionId?: string;
    isAuthenticated?: boolean;
  }

  interface Context<E extends Env = any, P extends string = any, I extends Input = {}> {
    session?: {
      userId: string;
      playerId: string;
      exp: number;
    };
  }
}
