import type { Provider } from "./types.ts";
import claude from "./claude.ts";
import kimi from "./kimi.ts";
import freemodel from "./freemodel.ts";
import anymodel from "./anymodel.ts";
import codex from "./codex.ts";
import openrouter from "./openrouter.ts";

export const providers: Provider[] = [codex, claude, kimi, freemodel, anymodel, openrouter];
